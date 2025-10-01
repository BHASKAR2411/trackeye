const { parentPort } = require('worker_threads');
const fs = require('fs');
const fsPromises = require('fs').promises;
const path = require('path');
const os = require('os');
const { spawn } = require('child_process');
const csv = require('csv-parser');
const moment = require('moment-timezone');
const { query } = require('./utils/db');

// Set blink_detector.exe path dynamically
const binaryPath = process.resourcesPath
  ? path.join(process.resourcesPath, 'blink_detector.exe')
  : path.join(__dirname, 'binaries', 'blink_detector.exe');

parentPort.on('message', async ({ employeeIds, date, userId }) => {
  try {
    console.log('Blink Detector Path:', binaryPath); // Log path for debugging
    const baseDir = path.join(os.homedir(), 'AppData', 'Roaming', 'blink-detector-app', 'employees');
    const analysisTime = moment().tz('Asia/Kolkata').format('YYYY-MM-DD HH:mm:ss');

    for (let i = 0; i < employeeIds.length; i++) {
      const employeeId = employeeIds[i];
      console.log(`Processing analysis for ${employeeId}`);

      const employeeProgressShare = 100 / employeeIds.length;
      const baseProgress = i * employeeProgressShare;

      // Stage 1: Video Processing (0-40%)
      parentPort.postMessage({ 
        type: 'progress', 
        data: { employeeId, stage: 'videoProcessing', progress: baseProgress + (employeeProgressShare * 0.1) } 
      });

      const dateFolder = path.join(baseDir, employeeId, date.replace(/-/g, ''));
      const videoFiles = await fsPromises.readdir(dateFolder);
      const videoFile = videoFiles.find(file => file.startsWith(employeeId) && file.endsWith('.mp4'));
      if (!videoFile) {
        console.log(`No video found for ${employeeId} on ${date}`);
        continue;
      }

      const videoPath = path.join(dateFolder, videoFile);
      const csvPath = path.join(dateFolder, `${employeeId}_${date.replace(/-/g, '')}_blink_rate.csv`);
      console.log(`Running analysis: ${videoPath} -> ${csvPath}`);

      for (let p = 0.15; p <= 0.4; p += 0.05) {
        parentPort.postMessage({ 
          type: 'progress', 
          data: { employeeId, stage: 'videoProcessing', progress: baseProgress + (employeeProgressShare * p) } 
        });
        await new Promise(resolve => setTimeout(resolve, 1000));
      }

      console.log(`Executing binary: ${binaryPath} with args: ${videoPath}, ${csvPath}`);
      await new Promise((resolve, reject) => {
        const process = spawn(binaryPath, [videoPath, csvPath]);
        let stdout = '';
        let stderr = '';

        process.stdout.on('data', (data) => {
          stdout += data.toString();
          console.log(`Analysis stdout for ${employeeId}: ${data.toString()}`);
        });

        process.stderr.on('data', (data) => {
          stderr += data.toString();
          console.error(`Analysis stderr for ${employeeId}: ${data.toString()}`);
        });

        process.on('close', (code) => {
          console.log(`Analysis process for ${employeeId} exited with code ${code}`);
          if (code === 0) {
            resolve();
          } else {
            reject(new Error(`Blink detection failed for ${employeeId}: ${stderr}`));
          }
        });

        process.on('error', (err) => {
          console.error(`Failed to start analysis for ${employeeId}: ${err}`);
          reject(err);
        });
      });

      // Stage 2: CSV Parsing (40-80%)
      parentPort.postMessage({ 
        type: 'progress', 
        data: { employeeId, stage: 'csvParsing', progress: baseProgress + (employeeProgressShare * 0.4) } 
      });

      try {
        await fsPromises.access(csvPath);
        console.log(`CSV found: ${csvPath}`);
      } catch (err) {
        console.error(`CSV not found: ${csvPath}`, err);
        continue;
      }

      let totalBlinks = 0;
      let totalMinutes = 0;
      let rowCount = 0;
      await new Promise((resolve, reject) => {
        fs.createReadStream(csvPath)
          .pipe(csv())
          .on('data', (row) => {
            const blinks = parseInt(row.Blinks, 10);
            if (!isNaN(blinks)) {
              totalBlinks += blinks;
              totalMinutes = Math.max(totalMinutes, parseInt(row.Minute, 10));
              rowCount++;
              const csvProgress = (rowCount / (totalMinutes || 1)) * 0.4;
              parentPort.postMessage({ 
                type: 'progress', 
                data: { 
                  employeeId, 
                  stage: 'csvParsing', 
                  progress: baseProgress + (employeeProgressShare * (0.4 + csvProgress)) 
                } 
              });
            }
          })
          .on('end', () => {
            console.log(`Parsed CSV ${csvPath}, total blinks: ${totalBlinks}, total minutes: ${totalMinutes}`);
            resolve();
          })
          .on('error', (err) => {
            console.error(`Failed to parse CSV ${csvPath}: ${err}`);
            reject(err);
          });
      });

      // Stage 3: DB Insert (80-100%)
      parentPort.postMessage({ 
        type: 'progress', 
        data: { employeeId, stage: 'dbInsert', progress: baseProgress + (employeeProgressShare * 0.8) } 
      });

      if (totalBlinks > 0) {
        await query(
          'INSERT INTO blink_analysis (employee_id, date_time, blinks, interval, user_id) VALUES ($1, $2, $3, $4, $5)',
          [employeeId, analysisTime, totalBlinks, totalMinutes, userId]
        );
        console.log(`Inserted total blinks ${totalBlinks} for ${employeeId} with interval ${totalMinutes}`);
      } else {
        console.log(`No blinks detected for ${employeeId}, skipping database insert`);
      }

      for (let p = 0.85; p <= 1.0; p += 0.05) {
        parentPort.postMessage({ 
          type: 'progress', 
          data: { employeeId, stage: 'completed', progress: baseProgress + (employeeProgressShare * p) } 
        });
        await new Promise(resolve => setTimeout(resolve, 1000));
      }
    }

    parentPort.postMessage({ type: 'result', data: { success: true, message: 'Analysis completed' } });
  } catch (err) {
    console.error('Analysis worker error:', err);
    parentPort.postMessage({ type: 'result', data: { success: false, error: err.message } });
  }
});