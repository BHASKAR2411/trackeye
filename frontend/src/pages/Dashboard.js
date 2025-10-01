import React, { useEffect, useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import Footer from '../components/Footer';

function Dashboard() {
  const [session, setSession] = useState(null);
  const [employees, setEmployees] = useState([]);
  const [filteredEmployees, setFilteredEmployees] = useState([]);
  const [searchId, setSearchId] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const navigate = useNavigate();
  const searchInputRef = useRef(null);

  useEffect(() => {
    window.electronAPI.getSession().then(data => {
      if (!data.email) {
        navigate('/');
      } else {
        setSession(data);
        fetchEmployees();
      }
    }).catch(err => {
      console.error('Session fetch error:', err);
      navigate('/');
    });
  }, [navigate]);

  useEffect(() => {
    // Force focus on search input when component mounts
    if (searchInputRef.current) {
      searchInputRef.current.focus();
    }

    // Handle window focus events to ensure input is focusable
    const handleFocus = () => {
      if (searchInputRef.current) {
        searchInputRef.current.focus();
      }
    };
    window.addEventListener('focus', handleFocus);

    return () => {
      window.removeEventListener('focus', handleFocus);
    };
  }, []);

  const fetchEmployees = async () => {
    try {
      const result = await window.electronAPI.getEmployeesWithDetails();
      if (result.success) {
        setEmployees(result.employees);
        setFilteredEmployees(result.employees);
        setError('');
      } else {
        setError(result.error);
      }
    } catch (err) {
      setError('Failed to fetch employees');
      console.error('Fetch employees error:', err);
    }
  };

  const applyFilters = (searchQuery, status) => {
    let filtered = employees;

    // Apply search filter
    if (searchQuery) {
      filtered = filtered.filter(emp =>
        emp.employee_id.toLowerCase().includes(searchQuery.toLowerCase())
      );
    }

    // Apply status filter
    if (status !== 'All') {
      filtered = filtered.filter(emp => emp.status === status);
    }

    setFilteredEmployees(filtered);
  };

  const handleSearch = (e) => {
    const query = e.target.value;
    setSearchId(query);
    applyFilters(query, statusFilter);
  };

  const handleStatusChange = (e) => {
    const status = e.target.value;
    setStatusFilter(status);
    applyFilters(searchId, status);
  };

  const handleClearStorage = async (employeeId) => {
    if (!window.confirm(`Clear videos for ${employeeId}? This cannot be undone.`)) return;
    try {
      const result = await window.electronAPI.clearEmployeeVideos(employeeId);
      if (result.success) {
        setEmployees(prev =>
          prev.map(emp =>
            emp.employee_id === employeeId ? { ...emp, storageSize: result.newStorageSize } : emp
          )
        );
        setFilteredEmployees(prev =>
          prev.map(emp =>
            emp.employee_id === employeeId ? { ...emp, storageSize: result.newStorageSize } : emp
          )
        );
        setSuccess('Videos cleared successfully');
        setTimeout(() => setSuccess(''), 3000);
      } else {
        setError(result.error);
      }
    } catch (err) {
      setError('Failed to clear storage');
      console.error('Clear storage error:', err);
    }
  };

  const handleAssignDevice = async (employeeId) => {
    if (!window.confirm(`Assign device to ${employeeId}? This will rename the USB device's volume label.`)) return;
    try {
      const result = await window.electronAPI.assignDevice(employeeId);
      if (result.success) {
        setSuccess(`Device assigned to ${employeeId} successfully`);
        setTimeout(() => setSuccess(''), 3000);
      } else {
        setError(result.error);
      }
    } catch (err) {
      setError('Failed to assign device');
      console.error('Assign device error:', err);
    }
  };

  const formatStorageSize = (bytes) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 ** 2) return `${(bytes / 1024).toFixed(2)} KB`;
    if (bytes < 1024 ** 3) return `${(bytes / 1024 ** 2).toFixed(2)} MB`;
    return `${(bytes / 1024 ** 3).toFixed(2)} GB`;
  };

  if (!session) return null;

  return (
    <div className="flex flex-col min-h-screen bg-gradient-to-br from-blue-50 to-gray-100">
      <div className="p-6 flex-1">
        <h1 className="text-4xl font-extrabold text-blue-800 mb-2">{session.organization || 'Your Organization'}</h1>
        <h2 className="text-2xl font-semibold text-gray-700 mb-6">Welcome, {session.name}</h2>
        {error && <p className="text-red-500 mb-4">{error}</p>}
        {success && <p className="text-green-500 mb-4">{success}</p>}

        <div className="mb-6 flex flex-col sm:flex-row sm:space-x-4">
          <input
            ref={searchInputRef}
            type="text"
            value={searchId}
            onChange={handleSearch}
            placeholder="Search by Employee ID"
            className="w-full sm:w-1/2 max-w-md px-4 py-2 border rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500 transition"
            autoFocus
            onClick={() => searchInputRef.current.focus()}
          />
          <select
            value={statusFilter}
            onChange={handleStatusChange}
            className="w-full sm:w-1/2 max-w-md px-4 py-2 border rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500 transition mt-2 sm:mt-0"
          >
            <option value="All">All Statuses</option>
            <option value="Severe">Severe</option>
            <option value="Poor">Poor</option>
            <option value="Good">Good</option>
            <option value="Unknown">Unknown</option>
          </select>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredEmployees.map(emp => (
            <div
              key={emp.employee_id}
              className="bg-white rounded-xl shadow-lg p-6 hover:shadow-xl transition-shadow cursor-pointer transform hover:-translate-y-1"
              onClick={() => navigate(`/results/${emp.employee_id}`)}
            >
              <h3 className="text-xl font-bold text-blue-600 mb-2">{emp.name}</h3>
              <p className="text-gray-600"><span className="font-semibold">ID:</span> {emp.employee_id}</p>
              <p className="text-gray-600"><span className="font-semibold">Age:</span> {emp.age || 'N/A'}</p>
              <p className="text-gray-600"><span className="font-semibold">Gender:</span> {emp.gender || 'N/A'}</p>
              <p className="text-gray-600"><span className="font-semibold">Work Section:</span> {emp.work_section || 'N/A'}</p>
              <p className="text-gray-600"><span className="font-semibold">Blink Rate:</span> {emp.blinkRate} blinks/min</p>
              <p className={`font-semibold ${emp.status === 'Severe' ? 'text-red-600' : emp.status === 'Poor' ? 'text-yellow-600' : 'text-green-600'}`}>
                <span className="font-semibold">Status:</span> {emp.status}
              </p>
              <p className="text-gray-600"><span className="font-semibold">Storage:</span> {formatStorageSize(emp.storageSize)}</p>
              <div className="mt-4 flex space-x-2">
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    handleClearStorage(emp.employee_id);
                  }}
                  className="px-4 py-2 bg-red-600 text-white rounded hover:bg-red-700 transition"
                >
                  Clear Videos
                </button>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    handleAssignDevice(emp.employee_id);
                  }}
                  className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 transition"
                >
                  Assign Device
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
      <Footer />
    </div>
  );
}

export default Dashboard;