  const { ipcMain } = require('electron');
const { PythonShell } = require('python-shell');
const fs = require('fs').promises;
const path = require('path');
const os = require('os');
const nodemailer = require('nodemailer');
const { query } = require('../utils/db');

let store;
(async () => {
  const { default: Store } = await import('electron-store');
  store = new Store();
})();

const registerAnalysisHandlers = () => {
  ipcMain.handle('analysis:getEmployees', async (event, { date }) => {
    try {
      if (!store) throw new Error('Store not initialized');
      const session = store.get('session') || {};
      if (!session.email) throw new Error('User not authenticated');

      const userResult = await query('SELECT id FROM users WHERE email = $1', [session.email]);
      if (userResult.rows.length === 0) throw new Error('User not found');
      const userId = userResult.rows[0].id;

      // Get employees
      const employees = await query(
        'SELECT employee_id, name FROM employees WHERE user_id = $1',
        [userId]
      );

      // Check transfer status for given date
      const basePath = path.join(os.homedir(), 'AppData', 'Roaming', 'blink-detector-app', 'employees');
      const formattedDate = date.replace(/-/g, ''); // e.g., 20250528
      const employeesWithStatus = await Promise.all(
        employees.rows.map(async (emp) => {
          const datePath = path.join(basePath, emp.employee_id, formattedDate);
          try {
            await fs.access(datePath);
            return { ...emp, hasData: true };
          } catch {
            return { ...emp, hasData: false };
          }
        })
      );

      return { success: true, employees: employeesWithStatus };
    } catch (err) {
      console.error('Get employees error:', err);
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('analysis:runAnalysis', async (event, { employeeIds, date }) => {
    try {
      const formattedDate = date.replace(/-/g, '');
      const basePath = path.join(os.homedir(), 'AppData', 'Roaming', 'blink-detector-app', 'employees');
      const total = employeeIds.length;
      let completed = 0;

      for (const employeeId of employeeIds) {
        const videoDir = path.join(basePath, employeeId, formattedDate);
        const files = await fs.readdir(videoDir);
        const video = files.find(f => f.endsWith('.mp4'));
        if (!video) {
          console.warn(`No video found for ${employeeId} on ${date}`);
          completed++;
          event.sender.send('analysis:progress', Math.round((completed / total) * 100));
          continue;
        }

        const videoPath = path.join(videoDir, video);
        const csvPath = path.join(videoDir, `Blink_Rate_${employeeId}_${video.split('_')[1]}.csv`);
        const timestamp = new Date(video.split('_')[1].replace(/(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})/, '$1-$2-$3 $4:$5:$6'));

        // Run blink_detector.py
        await new Promise((resolve, reject) => {
          PythonShell.run(
            path.join(__dirname, '../scripts/blink_detector.py'),
            { args: [videoPath, csvPath] },
            (err, results) => {
              if (err) reject(err);
              else resolve(results);
            }
          );
        });

        // Read CSV and upload to database
        const csvContent = await fs.readFile(csvPath, 'utf-8');
        const rows = csvContent.split('\n').slice(1).filter(row => row);
        for (const row of rows) {
          const [time, blinks] = row.split(',').map(v => v.trim());
          if (time && blinks) {
            await query(
              'INSERT INTO blink_analysis (employee_id, date_time, blinks, interval) VALUES ($1, $2, $3, $4) ON CONFLICT DO NOTHING',
              [employeeId, timestamp, parseInt(blinks), parseInt(time) / 60]
            );
          }
        }

        completed++;
        event.sender.send('analysis:progress', Math.round((completed / total) * 100));
      }

      // Send email
      const session = store.get('session') || {};
      if (session.email) {
        const transporter = nodemailer.createTransport({
          service: 'gmail',
          auth: {
            user: process.env.EMAIL_USER,
            pass: process.env.EMAIL_PASS
          }
        });

        await transporter.sendMail({
          from: '"Blink Detector" <no-reply@blinkdetector.com>',
          to: session.email,
          subject: 'Blink Analysis Completed',
          text: `Analysis for ${employeeIds.join(', ')} on ${date} is complete. Please review the results in the Analysis section.`
        });
      }

      return { success: true, message: 'Analysis completed' };
    } catch (err) {
      console.error('Run analysis error:', err);
      return { success: false, error: err.message };
    }
  });
};

module.exports = { registerAnalysisHandlers };