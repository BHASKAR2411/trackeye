const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  ping: () => ipcRenderer.invoke('ping'),
  signUp: (data) => ipcRenderer.invoke('auth:signUp', data),
  signIn: (data) => ipcRenderer.invoke('auth:signIn', data),
  sendOTP: (email) => ipcRenderer.invoke('auth:sendOTP', email),
  verifyOTP: (data) => ipcRenderer.invoke('auth:verifyOTP', data),
  getSession: () => ipcRenderer.invoke('session:get'),
  setSession: (data) => ipcRenderer.invoke('session:set'),
  clearSession: () => ipcRenderer.invoke('session:clear'),
  addEmployee: (data) => ipcRenderer.invoke('employee:add', data),
  editEmployee: (data) => ipcRenderer.invoke('employee:edit', data),
  deleteEmployee: (id) => ipcRenderer.invoke('employee:delete', id),
  getEmployees: () => ipcRenderer.invoke('employee:get'),
  getStorageDevices: () => ipcRenderer.invoke('data:getDevices'),
  getEmployeeById: (employee_id) => ipcRenderer.invoke('data:getEmployee', employee_id),
  getDeviceVideos: (path) => ipcRenderer.invoke('data:getVideos', path),
  combineVideos: (data) => ipcRenderer.invoke('data:combineVideos', data),
  transferVideo: (data) => ipcRenderer.invoke('data:transferVideo', data),
  getEmployeesWithStatus: (data) => ipcRenderer.invoke('data:getEmployeesWithStatus', data),
  runAnalysis: (data) => ipcRenderer.invoke('data:runAnalysis', data),
  getEmployeesWithDetails: () => ipcRenderer.invoke('data:getEmployeesWithDetails'),
  getBlinkHistory: (data) => ipcRenderer.invoke('data:getBlinkHistory', data),
  clearEmployeeVideos: (employeeId) => ipcRenderer.invoke('data:clearEmployeeVideos', employeeId),
  getUserDetails: () => ipcRenderer.invoke('auth:getUserDetails'),
  getEmployeeCount: () => ipcRenderer.invoke('auth:getEmployeeCount'),
  changePin: (data) => ipcRenderer.invoke('auth:changePin', data),
  assignDevice: (employeeId) => ipcRenderer.invoke('data:assignDevice', employeeId),
  clearDeviceVideos: (devicePath) => ipcRenderer.invoke('data:clearDeviceVideos', devicePath),
  getAnalysisStatus: () => ipcRenderer.invoke('data:getAnalysisStatus'),
  cancelAnalysis: () => ipcRenderer.invoke('data:cancelAnalysis'),
  storeAnalysisProgress: (progress) => ipcRenderer.invoke('data:storeAnalysisProgress', progress),
  clearAnalysisProgress: () => ipcRenderer.invoke('data:clearAnalysisProgress'),
  on: (channel, listener) => {
    const subscription = (event, ...args) => listener(event, ...args);
    ipcRenderer.on(channel, subscription);
    return () => ipcRenderer.removeListener(channel, subscription);
  }
});