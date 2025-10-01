const { ipcMain } = require('electron');

let store;
(async () => {
  const { default: Store } = await import('electron-store');
  store = new Store();
})();

const { query } = require('../utils/db');

const registerEmployeeHandlers = () => {
  ipcMain.handle('employee:add', async (event, { employee_id, name, age, gender, work_section, doj }) => {
    try {
      if (!store) throw new Error('Store not initialized');
      const session = store.get('session') || {};
      if (!session.email) throw new Error('User not authenticated');

      const userResult = await query('SELECT id FROM users WHERE email = $1', [session.email]);
      if (userResult.rows.length === 0) throw new Error('User not found');
      const userId = userResult.rows[0].id;

      const result = await query(
        'INSERT INTO employees (user_id, employee_id, name, age, gender, work_section, doj) VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id',
        [userId, employee_id, name, age, gender, work_section, doj || null]
      );

      return { success: true, message: 'Employee added successfully', id: result.rows[0].id };
    } catch (err) {
      console.error('Add employee error:', err);
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('employee:edit', async (event, { id, employee_id, name, age, gender, work_section, doj }) => {
    try {
      if (!store) throw new Error('Store not initialized');
      const session = store.get('session') || {};
      if (!session.email) throw new Error('User not authenticated');

      const userResult = await query('SELECT id FROM users WHERE email = $1', [session.email]);
      if (userResult.rows.length === 0) throw new Error('User not found');
      const userId = userResult.rows[0].id;

      const result = await query(
        'UPDATE employees SET employee_id = $1, name = $2, age = $3, gender = $4, work_section = $5, doj = $6 WHERE id = $7 AND user_id = $8 RETURNING id',
        [employee_id, name, age, gender, work_section, doj || null, id, userId]
      );
      if (result.rowCount === 0) throw new Error('Employee not found or not authorized');

      return { success: true, message: 'Employee updated successfully' };
    } catch (err) {
      console.error('Edit employee error:', err);
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('employee:delete', async (event, id) => {
    try {
      if (!store) throw new Error('Store not initialized');
      const session = store.get('session') || {};
      if (!session.email) throw new Error('User not authenticated');

      const userResult = await query('SELECT id FROM users WHERE email = $1', [session.email]);
      if (userResult.rows.length === 0) throw new Error('User not found');
      const userId = userResult.rows[0].id;

      const result = await query(
        'DELETE FROM employees WHERE id = $1 AND user_id = $2 RETURNING id',
        [id, userId]
      );
      if (result.rowCount === 0) throw new Error('Employee not found or not authorized');

      return { success: true, message: 'Employee deleted successfully' };
    } catch (err) {
      console.error('Delete employee error:', err);
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('employee:get', async () => {
    try {
      if (!store) throw new Error('Store not initialized');
      const session = store.get('session') || {};
      if (!session.email) throw new Error('User not authenticated');

      const userResult = await query('SELECT id FROM users WHERE email = $1', [session.email]);
      if (userResult.rows.length === 0) throw new Error('User not found');
      const userId = userResult.rows[0].id;

      const result = await query(
        'SELECT id, employee_id, name, age, gender, work_section, doj FROM employees WHERE user_id = $1 ORDER BY created_at DESC',
        [userId]
      );

      return { success: true, employees: result.rows };
    } catch (err) {
      console.error('Get employees error:', err);
      return { success: false, error: err.message };
    }
  });
};

module.exports = { registerEmployeeHandlers };