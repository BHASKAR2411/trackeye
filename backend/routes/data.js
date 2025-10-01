const { ipcMain } = require('electron');
const drivelist = require('drivelist');
const fs = require('fs');
const fsPromises = require('fs').promises;
const path = require('path');
const os = require('os');
const ffmpeg = require('fluent-ffmpeg');
const ffmpegStatic = require('ffmpeg-static');
const { query } = require('../utils/db');
const { spawn, exec } = require('child_process');
const { Worker } = require('worker_threads');
const util = require('util');
const csv = require('csv-parser');
const moment = require('moment-timezone');

const execPromise = util.promisify(exec);

ffmpeg.setFfmpegPath(ffmpegStatic);

let store;
let analysisWorker = null;
(async () => {
  const { default: Store } = await import('electron-store');
  store = new Store();
})();

async function getVolumeLabel(drivePath) {
  try {
    const driveLetter = drivePath.replace(/\\/g, '').slice(0, 2);
    console.log(`Executing vol command for ${driveLetter}`);
    const { stdout, stderr } = await execPromise(`vol ${driveLetter}`);
    console.log(`vol output for ${driveLetter}: ${stdout}`);
    if (stderr) console.warn(`vol stderr for ${driveLetter}: ${stderr}`);
    const match = stdout.match(/Volume in drive [A-Z] is (.+)/);
    const label = match ? match[1].trim() : null;
    console.log(`Volume label for ${drivePath}: ${label || 'None'}`);
    return label;
  } catch (err) {
    console.error(`Failed to get volume label for ${drivePath}: ${err.message}`);
    return null;
  }
}

async function calculateFolderSize(folderPath) {
  try {
    await fsPromises.access(folderPath);
    const files = await fsPromises.readdir(folderPath, { withFileTypes: true });
    let totalSize = 0;
    for (const file of files) {
      const filePath = path.join(folderPath, file.name);
      try {
        if (file.isDirectory()) {
          totalSize += await calculateFolderSize(filePath);
        } else {
          const stats = await fsPromises.stat(filePath);
          totalSize += stats.size || 0;
        }
      } catch (err) {
        console.warn(`Error processing file ${filePath}: ${err.message}`);
        continue;
      }
    }
    console.log(`Calculated size for ${folderPath}: ${totalSize} bytes`);
    return totalSize;
  } catch (err) {
    console.error(`Error calculating folder size for ${folderPath}: ${err.message}`);
    return 0;
  }
}

const registerDataHandlers = () => {
  ipcMain.handle('data:getDevices', async () => {
    try {
      const drives = await drivelist.list();
      console.log('All drives:', JSON.stringify(drives, null, 2));

      const storageDevices = await Promise.all(
        drives
          .filter(drive => {
            const isUSB = drive.isUSB || drive.busType === 'USB';
            const hasMountpoint = drive.mountpoints.length > 0;
            const label = drive.mountpoints[0]?.label;
            const description = drive.description;
            console.log(`Drive: Label=${label || 'None'}, Description=${description || 'None'}, isUSB=${isUSB}, Mountpoints=${drive.mountpoints.length}, Path=${drive.mountpoints[0]?.path || 'None'}`);
            return isUSB && hasMountpoint;
          })
          .map(async drive => {
            let name = await getVolumeLabel(drive.mountpoints[0].path);
            if (!name || name === '') {
              name = drive.mountpoints[0].label?.trim() || 'Unknown';
            }
            if (!name || name === '') {
              name = drive.description?.trim() || 'Unknown';
            }
            console.log(`Final device name for ${drive.mountpoints[0].path}: ${name}`);
            return {
              name,
              path: drive.mountpoints[0].path,
              filesystem: drive.mountpoints[0].filesystem || 'Unknown'
            };
          })
      );

      console.log('Filtered storage devices:', JSON.stringify(storageDevices, null, 2));
      return { success: true, devices: storageDevices };
    } catch (err) {
      console.error('Get devices error:', err);
      return { success: false, error: `Failed to list devices: ${err.message}` };
    }
  });

  ipcMain.handle('data:assignDevice', async (event, employeeId) => {
    try {
      const drives = await drivelist.list();
      const usbDevices = drives.filter(drive =>
        (drive.isUSB || drive.busType === 'USB') &&
        drive.mountpoints.length > 0
      );

      if (usbDevices.length === 0) {
        throw new Error('No USB storage devices found');
      }
      if (usbDevices.length > 1) {
        throw new Error('Multiple USB devices detected; please connect only one');
      }

      const driveLetter = usbDevices[0].mountpoints[0].path.replace(/\\/g, '').slice(0, 2);
      const newLabel = employeeId.trim().toUpperCase();
      if (newLabel.length > 11) {
        throw new Error('Employee ID is too long for volume label (max 11 characters)');
      }

      console.log(`Renaming volume label of ${driveLetter} to ${newLabel}`);
      await execPromise(`label ${driveLetter} ${newLabel}`);
      console.log(`Successfully renamed ${driveLetter} to ${newLabel}`);

      return { success: true, message: `Device ${driveLetter} assigned to ${newLabel}` };
    } catch (err) {
      console.error('Assign device error:', err);
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('data:clearDeviceVideos', async (event, devicePath) => {
    try {
      console.log(`Clearing videos from device path: ${devicePath}`);
      const files = await fsPromises.readdir(devicePath, { withFileTypes: true });
      const videoFiles = files
        .filter(file => file.isFile() && file.name.toLowerCase().endsWith('.mp4'))
        .map(file => path.join(devicePath, file.name));

      if (videoFiles.length === 0) {
        return { success: true, message: 'No videos found to delete' };
      }

      for (const videoPath of videoFiles) {
        console.log(`Deleting video: ${videoPath}`);
        await fsPromises.unlink(videoPath);
      }

      console.log(`Successfully deleted ${videoFiles.length} videos from ${devicePath}`);
      return { success: true, message: `${videoFiles.length} videos deleted successfully` };
    } catch (err) {
      console.error(`Failed to clear videos from ${devicePath}: ${err.message}`);
      return { success: false, error: `Failed to clear videos: ${err.message}` };
    }
  });

  ipcMain.handle('data:getEmployee', async (event, employee_id) => {
    try {
      if (!store) throw new Error('Store not initialized');
      const session = store.get('session') || {};
      if (!session.email) throw new Error('User not authenticated');

      const userResult = await query('SELECT id FROM users WHERE email = $1', [session.email]);
      if (userResult.rows.length === 0) throw new Error('User not found');
      const userId = userResult.rows[0].id;

      const result = await query(
        'SELECT employee_id, name, age, gender, work_section, doj FROM employees WHERE user_id = $1 AND LOWER(employee_id) = LOWER($2)',
        [userId, employee_id]
      );
      if (result.rows.length === 0) throw new Error(`Employee not found for ID: ${employee_id}`);

      return { success: true, employee: result.rows[0] };
    } catch (err) {
      console.error('Get employee error:', err);
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('data:getVideos', async (event, devicePath) => {
    try {
      const files = await fsPromises.readdir(devicePath);
      const videos = files
        .filter(file => file.toLowerCase().endsWith('.mp4'))
        .map(file => ({ name: file, path: path.join(devicePath, file) }));
      console.log('Found videos:', videos);
      return { success: true, videos };
    } catch (err) {
      console.error('Get videos error:', err);
      return { success: false, error: `Failed to read videos: ${err.message}` };
    }
  });

  ipcMain.handle('data:combineVideos', async (event, { videoPaths }) => {
    try {
      if (videoPaths.length === 0) throw new Error('No videos to combine');

      const tempDir = os.tmpdir();
      const tempOutput = path.join(tempDir, 'blink-detector-combined');
      await fsPromises.mkdir(tempOutput, { recursive: true });

      const listContent = videoPaths.map(p => `file '${p}'`).join('\n');
      const listFile = path.join(tempOutput, 'video_list.txt');
      await fsPromises.writeFile(listFile, listContent);

      const outputPath = path.join(tempOutput, 'combined_temp.mp4');

      await new Promise((resolve, reject) => {
        ffmpeg()
          .input(listFile)
          .inputOptions(['-f concat', '-safe 0'])
          .outputOptions(['-c copy'])
          .output(outputPath)
          .on('end', resolve)
          .on('error', reject)
          .run();
      });

      return { success: true, combinedPath: outputPath };
    } catch (err) {
      console.error('Combine videos error:', err);
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('data:transferVideo', async (event, { combinedPath, employee_id }) => {
    try {
      const basePath = path.join(os.homedir(), 'AppData', 'Roaming', 'blink-detector-app', 'employees', employee_id);
      const date = moment().tz('Asia/Kolkata');
      const dateFolder = date.format('YYYYMMDD');
      const outputPath = path.join(basePath, dateFolder);
      await fsPromises.mkdir(outputPath, { recursive: true });

      const timestamp = date.format('YYYYMMDDHHmmss');
      const outputFile = path.join(outputPath, `${employee_id}_${timestamp}.mp4`);
      console.log(`System date: ${new Date().toISOString()}`);
      console.log(`IST date: ${date.format('YYYY-MM-DD HH:mm:ss')}`);
      console.log(`Saving video to: ${outputFile}`);

      const stat = await fsPromises.stat(combinedPath);
      const totalSize = stat.size;
      let transferred = 0;

      const readStream = fs.createReadStream(combinedPath);
      const writeStream = fs.createWriteStream(outputFile);

      readStream.on('data', (chunk) => {
        transferred += chunk.length;
        const progress = Math.round((transferred / totalSize) * 100);
        event.sender.send('data:transferProgress', progress);
      });

      await new Promise((resolve, reject) => {
        readStream.pipe(writeStream);
        writeStream.on('finish', resolve);
        writeStream.on('error', reject);
      });

      return { success: true, message: 'Video transferred successfully', outputFile };
    } catch (err) {
      console.error('Transfer video error:', err);
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('data:getEmployeesWithStatus', async (event, { date }) => {
    try {
      if (!store) throw new Error('Store not initialized');
      const session = store.get('session') || {};
      if (!session.email) throw new Error('User not authenticated');

      const userResult = await query('SELECT id FROM users WHERE email = $1', [session.email]);
      if (userResult.rows.length === 0) throw new Error('User not found');
      const userId = userResult.rows[0].id;

      const employees = await query(
        'SELECT employee_id, name FROM employees WHERE user_id = $1',
        [userId]
      );

      const employeesWithStatus = await Promise.all(
        employees.rows.map(async (employee) => {
          const hasVideo = await checkVideoForDate(employee.employee_id, date);
          const hasCsv = await checkCsvForDate(employee.employee_id, date);
          console.log(`Employee ${employee.employee_id} status: hasVideo=${hasVideo}, hasCsv=${hasCsv}`);
          return {
            ...employee,
            hasVideo,
            hasCsv
          };
        })
      );

      console.log(`Checked employees for date ${date}:`, employeesWithStatus);
      return { success: true, employees: employeesWithStatus };
    } catch (err) {
      console.error('Get employees with status error:', err);
      return { success: false, error: err.message };
    }
  });

  async function checkVideoForDate(employeeId, date) {
    const dateFolder = path.join(
      os.homedir(),
      'AppData',
      'Roaming',
      'blink-detector-app',
      'employees',
      employeeId,
      date.replace(/-/g, '')
    );
    try {
      const files = await fsPromises.readdir(dateFolder);
      return files.some(file => file.startsWith(employeeId) && file.endsWith('.mp4'));
    } catch (err) {
      console.log(`No video folder for ${employeeId} on ${date}`);
      return false;
    }
  }

  async function checkCsvForDate(employeeId, date) {
    const dateFolder = path.join(
      os.homedir(),
      'AppData',
      'Roaming',
      'blink-detector-app',
      'employees',
      employeeId,
      date.replace(/-/g, '')
    );
    try {
      const files = await fsPromises.readdir(dateFolder);
      return files.some(file => file.startsWith(employeeId) && file.endsWith('_blink_rate.csv'));
    } catch (err) {
      console.log(`No CSV folder for ${employeeId} on ${date}`);
      return false;
    }
  }

  ipcMain.handle('data:getAnalysisStatus', async () => {
    try {
      if (!store) throw new Error('Store not initialized');
      const analysisStatus = store.get('analysisStatus') || { isRunning: false, employeeIds: [], date: null };
      const progress = store.get('analysisProgress') || { percentage: 0, message: '' };
      return { success: true, status: { ...analysisStatus, progress } };
    } catch (err) {
      console.error('Get analysis status error:', err);
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('data:storeAnalysisProgress', async (event, { employeeId, stage, progress }) => {
    try {
      if (!store) throw new Error('Store not initialized');
      let message = '';
      switch (stage) {
        case 'videoProcessing':
          message = `Analyzing ${employeeId}: Processing Video (${progress.toFixed(0)}%)`;
          break;
        case 'csvParsing':
          message = `Analyzing ${employeeId}: Parsing Results (${progress.toFixed(0)}%)`;
          break;
        case 'dbInsert':
          message = `Analyzing ${employeeId}: Saving Results (${progress.toFixed(0)}%)`;
          break;
        case 'completed':
          message = `Completed ${employeeId} (${progress.toFixed(0)}%)`;
          break;
      }
      store.set('analysisProgress', { percentage: progress, message });
      console.log('Stored progress:', { percentage: progress, message });
      return { success: true };
    } catch (err) {
      console.error('Store analysis progress error:', err);
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('data:clearAnalysisProgress', async () => {
    try {
      if (!store) throw new Error('Store not initialized');
      store.set('analysisProgress', { percentage: 0, message: '' });
      console.log('Cleared analysis progress');
      return { success: true };
    } catch (err) {
      console.error('Clear analysis progress error:', err);
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('data:cancelAnalysis', async () => {
    try {
      if (analysisWorker) {
        analysisWorker.terminate();
        analysisWorker = null;
        store.set('analysisStatus', { isRunning: false, employeeIds: [], date: null });
        store.set('analysisProgress', { percentage: 0, message: '' });
        console.log('Analysis cancelled');
        return { success: true, message: 'Analysis cancelled' };
      }
      return { success: true, message: 'No analysis running' };
    } catch (err) {
      console.error('Cancel analysis error:', err);
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('data:runAnalysis', async (event, { employeeIds, date }) => {
    try {
      if (!store) throw new Error('Store not initialized');
      const session = store.get('session') || {};
      if (!session.email) throw new Error('User not authenticated');

      const userResult = await query('SELECT id FROM users WHERE email = $1', [session.email]);
      if (userResult.rows.length === 0) throw new Error('User not found');
      const userId = userResult.rows[0].id;

      const analysisStatus = store.get('analysisStatus') || { isRunning: false };
      if (analysisStatus.isRunning) {
        throw new Error('Analysis is already running');
      }

      store.set('analysisStatus', { isRunning: true, employeeIds, date });
      store.set('analysisProgress', { percentage: 0, message: 'Starting analysis...' });

      const analysisScript = path.join(__dirname, '..', 'analysisWorker.js');
      analysisWorker = new Worker(analysisScript);

      return new Promise((resolve) => {
        analysisWorker.postMessage({ employeeIds, date, userId });

        let completedEmployees = 0;
        const totalEmployees = employeeIds.length;

        analysisWorker.on('message', (msg) => {
          if (msg.type === 'progress') {
            event.sender.send('data:analysisProgress', msg.data);
            let message = '';
            switch (msg.data.stage) {
              case 'videoProcessing':
                message = `Analyzing ${msg.data.employeeId}: Processing Video (${msg.data.progress.toFixed(0)}%)`;
                break;
              case 'csvParsing':
                message = `Analyzing ${msg.data.employeeId}: Parsing Results (${msg.data.progress.toFixed(0)}%)`;
                break;
              case 'dbInsert':
                message = `Analyzing ${msg.data.employeeId}: Saving Results (${msg.data.progress.toFixed(0)}%)`;
                break;
              case 'completed':
                message = `Completed ${msg.data.employeeId} (${msg.data.progress.toFixed(0)}%)`;
                completedEmployees++;
                break;
            }
            store.set('analysisProgress', { percentage: msg.data.progress, message });
            console.log('Progress update:', { employeeId: msg.data.employeeId, stage: msg.data.stage, progress: msg.data.progress });
            if (completedEmployees === totalEmployees) {
              store.set('analysisStatus', { isRunning: false, employeeIds: [], date: null });
              store.set('analysisProgress', { percentage: 100, message: 'Analysis completed' });
              analysisWorker = null;
              console.log('All employees analyzed, resolving:', { success: true, message: 'Analysis completed' });
              resolve({ success: true, message: 'Analysis completed' });
            }
          } else if (msg.type === 'result') {
            store.set('analysisStatus', { isRunning: false, employeeIds: [], date: null });
            store.set('analysisProgress', { percentage: 100, message: 'Analysis completed' });
            analysisWorker = null;
            console.log('Analysis result:', msg.data);
            resolve(msg.data);
          }
        });

        analysisWorker.on('error', (err) => {
          console.error('Analysis worker error:', err);
          store.set('analysisStatus', { isRunning: false, employeeIds: [], date: null });
          store.set('analysisProgress', { percentage: 0, message: '' });
          analysisWorker = null;
          resolve({ success: false, error: err.message });
        });

        analysisWorker.on('exit', (code) => {
          console.log(`Analysis worker exited with code ${code}`);
          if (code !== 0) {
            console.error(`Analysis worker failed with code ${code}`);
            store.set('analysisStatus', { isRunning: false, employeeIds: [], date: null });
            store.set('analysisProgress', { percentage: 0, message: '' });
            analysisWorker = null;
            resolve({ success: false, error: `Analysis worker failed with code ${code}` });
          }
        });
      });
    } catch (err) {
      console.error('Run analysis error:', err);
      store.set('analysisStatus', { isRunning: false, employeeIds: [], date: null });
      store.set('analysisProgress', { percentage: 0, message: '' });
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('data:getEmployeesWithDetails', async () => {
    try {
      if (!store) throw new Error('Store not initialized');
      const session = store.get('session') || {};
      if (!session.email) throw new Error('User not authenticated');

      const userResult = await query('SELECT id FROM users WHERE email = $1', [session.email]);
      if (userResult.rows.length === 0) throw new Error('User not found');
      const userId = userResult.rows[0].id;

      const employees = await query(
        'SELECT e.employee_id, e.name, e.age, e.gender, e.work_section, b.blinks, b.interval, b.date_time ' +
        'FROM employees e ' +
        'LEFT JOIN (' +
          'SELECT employee_id, blinks, interval, date_time ' +
          'FROM blink_analysis ' +
          'WHERE (employee_id, date_time) IN (' +
            'SELECT employee_id, MAX(date_time) ' +
            'FROM blink_analysis ' +
            'GROUP BY employee_id' +
          ')' +
        ') b ON e.employee_id = b.employee_id ' +
        'WHERE e.user_id = $1',
        [userId]
      );

      const employeesWithDetails = await Promise.all(
        employees.rows.map(async (employee) => {
          const employeeFolder = path.join(
            os.homedir(),
            'AppData',
            'Roaming',
            'blink-detector-app',
            'employees',
            employee.employee_id
          );
          const storageSize = await calculateFolderSize(employeeFolder);
          return {
            ...employee,
            storageSize,
            employeeFolder,
            blinkRate: employee.blinks && employee.interval > 0 ? (employee.blinks / employee.interval).toFixed(2) : 0,
            status: employee.blinks && employee.interval > 0
              ? getBlinkStatus(employee.blinks / employee.interval)
              : 'Unknown'
          };
        })
      );

      console.log('Employees with details:', employeesWithDetails);
      return { success: true, employees: employeesWithDetails };
    } catch (err) {
      console.error('Error retrieving employees with details:', err);
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('data:getBlinkHistory', async (event, { employeeId, date }) => {
    try {
      if (!store) throw new Error('Store not initialized');
      const session = store.get('session') || {};
      if (!session.email) throw new Error('User not authenticated');

      const userResult = await query('SELECT id FROM users WHERE email = $1', [session.email]);
      if (userResult.rows.length === 0) throw new Error('User not found');
      const userId = userResult.rows[0].id;

      const csvData = [];
      if (date) {
        const dateFolder = path.join(
          os.homedir(),
          'AppData',
          'Roaming',
          'blink-detector-app',
          'employees',
          employeeId,
          date.replace(/-/g, '')
        );
        const csvPath = path.join(dateFolder, `${employeeId}_${date.replace(/-/g, '')}_blink_rate.csv`);
        try {
          await fsPromises.access(csvPath);
          await new Promise((resolve, reject) => {
            fs.createReadStream(csvPath)
              .pipe(csv())
              .on('data', (row) => {
                csvData.push({ minute: parseInt(row.Minute), blinks: parseInt(row.Blinks) });
              })
              .on('end', resolve)
              .on('error', reject);
          });
        } catch (err) {
          console.log(`No CSV found for ${employeeId} on ${date}`);
        }
      }

      const historyQuery = await query(
        'SELECT date_time, blinks, interval ' +
        'FROM blink_analysis ' +
        'WHERE employee_id = $1 AND user_id = $2 ' +
        'ORDER BY date_time',
        [employeeId, userId]
      );

      const historicalData = historyQuery.rows.map(row => ({
        date: moment(row.date_time).tz('Asia/Kolkata').format('YYYY-MM-DD'),
        blinkRate: row.interval > 0 ? (row.blinks / row.interval).toFixed(2) : 0
      }));

      return { success: true, csvData, historicalData };
    } catch (err) {
      console.error('Error retrieving blink history:', err);
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('data:clearEmployeeVideos', async (event, employeeId) => {
    try {
      if (!store) throw new Error('Store not initialized');
      const session = store.get('session') || {};
      if (!session.email) throw new Error('User not authenticated');

      const userResult = await query('SELECT id FROM users WHERE email = $1', [session.email]);
      if (userResult.rows.length === 0) throw new Error('User not found');

      const employeeFolder = path.join(
        os.homedir(),
        'AppData',
        'Roaming',
        'blink-detector-app',
        'employees',
        employeeId
      );

      const deleteVideos = async (dir) => {
        try {
          const files = await fsPromises.readdir(dir, { withFileTypes: true });
          for (const file of files) {
            const filePath = path.join(dir, file.name);
            if (file.isDirectory()) {
              await deleteVideos(filePath);
            } else if (file.name.endsWith('.mp4')) {
              await fsPromises.unlink(filePath);
              console.log(`Deleted video: ${filePath}`);
            }
          }
        } catch (err) {
          console.error(`Error deleting videos in ${dir}: ${err}`);
        }
      };

      await deleteVideos(employeeFolder);
      const newStorageSize = await calculateFolderSize(employeeFolder);

      return { success: true, newStorageSize };
    } catch (err) {
      console.error('Error clearing videos:', err);
      return { success: false, error: err.message };
    }
  });
};

function getBlinkStatus(blinkRate) {
  if (blinkRate > 30 || blinkRate < 5) return 'Severe';
  if (blinkRate > 20 || blinkRate < 10) return 'Poor';
  return 'Good';
}

module.exports = { registerDataHandlers };  