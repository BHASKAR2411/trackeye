import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Footer from '../components/Footer';

function DataManagement() {
  const [session, setSession] = useState(null);
  const [devices, setDevices] = useState([]);
  const [selectedDevice, setSelectedDevice] = useState(null);
  const [employee, setEmployee] = useState(null);
  const [videos, setVideos] = useState([]);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [progress, setProgress] = useState(0);
  const [isCombining, setIsCombining] = useState(false);
  const [isTransferring, setIsTransferring] = useState(false);
  const [combinedPath, setCombinedPath] = useState('');
  const [transferCompleted, setTransferCompleted] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    window.electronAPI.getSession().then(data => {
      if (!data.email) {
        navigate('/');
      } else {
        setSession(data);
        checkDevices();
      }
    }).catch(err => {
      console.error('Session fetch error:', err);
      navigate('/');
    });

    const handleProgress = (ipcEvent, value) => {
      setProgress(value);
      if (value === 100) {
        setTimeout(() => setProgress(0), 1000);
      }
    };
    const unsubscribe = window.electronAPI.on('data:transferProgress', handleProgress);

    return () => unsubscribe();
  }, [navigate]);

  const checkDevices = async () => {
    try {
      const result = await window.electronAPI.getStorageDevices();
      if (result.success) {
        setDevices(result.devices);
        if (result.devices.length > 0) {
          const device = result.devices[0];
          setSelectedDevice(device);
          await fetchEmployee(device.name);
          await fetchVideos(device.path);
        } else {
          setSelectedDevice(null);
          setEmployee(null);
          setVideos([]);
          setError('Connect the device');
          setTransferCompleted(false);
        }
      } else {
        setError(result.error);
      }
    } catch (err) {
      setError('Failed to detect devices');
      console.error('Check devices error:', err);
    }
  };

  const fetchEmployee = async (employee_id) => {
    try {
      const result = await window.electronAPI.getEmployeeById(employee_id);
      if (result.success) {
        setEmployee(result.employee);
        setError('');
      } else {
        setEmployee(null);
        setError(result.error);
      }
    } catch (err) {
      setEmployee(null);
      setError('Failed to fetch employee');
      console.error('Fetch employee error:', err);
    }
  };

  const fetchVideos = async (devicePath) => {
    try {
      const result = await window.electronAPI.getDeviceVideos(devicePath);
      if (result.success) {
        setVideos(result.videos);
        setError('');
      } else {
        setVideos([]);
        setError(result.error);
      }
    } catch (err) {
      setVideos([]);
      setError('Failed to fetch videos');
      console.error('Fetch videos error:', err);
    }
  };

  const handleCombine = async () => {
    if (!selectedDevice || videos.length === 0) return;
    setIsCombining(true);
    try {
      const videoPaths = videos.map(video => video.path);
      const result = await window.electronAPI.combineVideos({ videoPaths });
      if (result.success) {
        setCombinedPath(result.combinedPath);
        setError('');
      } else {
        setError(result.error);
      }
    } catch (err) {
      setError('Failed to combine videos');
      console.error('Combine videos error:', err);
    } finally {
      setIsCombining(false);
    }
  };

  const handleTransfer = async () => {
    if (!combinedPath || !employee) return;
    setIsTransferring(true);
    setTransferCompleted(false);
    try {
      const result = await window.electronAPI.transferVideo({
        combinedPath,
        employee_id: employee.employee_id
      });
      if (result.success) {
        setCombinedPath('');
        setError('');
        setSuccess('Video transferred successfully to ' + result.outputFile);
        setTransferCompleted(true);
        setTimeout(() => setSuccess(''), 3000);
      } else {
        setError(result.error);
      }
    } catch (err) {
      setError('Failed to transfer video');
      console.error('Transfer video error:', err);
    } finally {
      setIsTransferring(false);
    }
  };

  const handleClearDeviceVideos = async () => {
    if (!selectedDevice) return;
    if (!window.confirm('Are you sure you want to delete all videos from the device? This cannot be undone.')) return;
    try {
      const result = await window.electronAPI.clearDeviceVideos(selectedDevice.path);
      if (result.success) {
        setVideos([]);
        setSuccess(result.message);
        setTimeout(() => setSuccess(''), 3000);
      } else {
        setError(result.error);
      }
    } catch (err) {
      setError('Failed to clear device videos');
      console.error('Clear device videos error:', err);
    }
  };

  if (!session) return null;

  const isDeviceConnected = !!selectedDevice;

  return (
    <div className="flex flex-col min-h-screen">
      <div className="p-6 flex-1">
        <h1 className="text-3xl font-bold text-blue-600 mb-6">Data Management</h1>
        {error && <p className="text-red-500 mb-4">{error}</p>}
        {success && <p className="text-green-500 mb-4">{success}</p>}
        <div className="mb-4">
          <div className="w-full bg-gray-200 rounded-full h-2.5">
            <div
              className="bg-blue-600 h-2.5 rounded-full"
              style={{ width: `${progress}%` }}
            ></div>
          </div>
          <p className="text-sm text-gray-600 mt-1">{progress}% Complete</p>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div className="bg-white p-6 rounded-lg shadow-lg">
            <h2 className="text-xl font-bold text-blue-600 mb-4">Employee Details</h2>
            {employee ? (
              <div className="space-y-2">
                <p><strong>Employee ID:</strong> {employee.employee_id}</p>
                <p><strong>Name:</strong> {employee.name}</p>
                <p><strong>Age:</strong> {employee.age || 'N/A'}</p>
                <p><strong>Gender:</strong> {employee.gender || 'N/A'}</p>
                <p><strong>Work Section:</strong> {employee.work_section || 'N/A'}</p>
                <p><strong>Date of Joining:</strong> {employee.doj === '0001-01-01' ? 'N/A' : new Date(employee.doj).toLocaleDateString()}</p>
              </div>
            ) : (
              <p className="text-gray-500">No employee found</p>
            )}
          </div>
          <div className="bg-white p-6 rounded-lg shadow-lg">
            <h2 className="text-xl font-bold text-blue-600 mb-4">Device Videos</h2>
            {videos.length > 0 ? (
              <ul className="space-y-2">
                {videos.map(video => (
                  <li key={video.name} className="text-gray-700">{video.name}</li>
                ))}
              </ul>
            ) : (
              <p className="text-gray-500">No MP4 videos found</p>
            )}
          </div>
        </div>
        <div className="mt-6 flex space-x-4">
          <button
            onClick={handleCombine}
            disabled={!isDeviceConnected || videos.length === 0 || isCombining || isTransferring}
            className={`px-4 py-2 rounded transition duration-200 ${
              isDeviceConnected && videos.length > 0 && !isCombining && !isTransferring
                ? 'bg-blue-600 text-white hover:bg-blue-700'
                : 'bg-gray-400 text-gray-200 cursor-not-allowed'
            }`}
          >
            {isCombining ? 'Combining...' : 'Combine Videos'}
          </button>
          <button
            onClick={handleTransfer}
            disabled={!isDeviceConnected || !combinedPath || isCombining || isTransferring}
            className={`px-4 py-2 rounded transition duration-200 ${
              isDeviceConnected && combinedPath && !isCombining && !isTransferring
                ? 'bg-blue-600 text-white hover:bg-blue-700'
                : 'bg-gray-400 text-gray-200 cursor-not-allowed'
            }`}
          >
            {isTransferring ? 'Transferring...' : 'Transfer Video'}
          </button>
          <button
            onClick={handleClearDeviceVideos}
            disabled={!isDeviceConnected || !transferCompleted || isCombining || isTransferring}
            className={`px-4 py-2 rounded transition duration-200 ${
              isDeviceConnected && transferCompleted && !isCombining && !isTransferring
                ? 'bg-red-600 text-white hover:bg-red-700'
                : 'bg-gray-400 text-gray-200 cursor-not-allowed'
            }`}
          >
            Clear Videos
          </button>
        </div>
      </div>
      <Footer />
    </div>
  );
}

export default DataManagement;    