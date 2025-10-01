import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Footer from '../components/Footer';

function Account() {
  const [user, setUser] = useState(null);
  const [employeeCount, setEmployeeCount] = useState(0);
  const [currentPin, setCurrentPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    window.electronAPI.getSession().then(data => {
      if (!data.email) {
        navigate('/');
      } else {
        fetchUserDetails();
        fetchEmployeeCount();
      }
    }).catch(err => {
      console.error('Session fetch error:', err);
      navigate('/');
    });
  }, [navigate]);

  const fetchUserDetails = async () => {
    try {
      const response = await window.electronAPI.getUserDetails();
      if (response.success) {
        setUser(response.user);
        setError('');
      } else {
        setError(response.error);
      }
    } catch (err) {
      setError('Failed to fetch user details');
      console.error('Fetch user error:', err);
    }
  };

  const fetchEmployeeCount = async () => {
    try {
      const response = await window.electronAPI.getEmployeeCount();
      if (response.success) {
        setEmployeeCount(response.count);
        setError('');
      } else {
        setError(response.error);
      }
    } catch (err) {
      setError('Failed to fetch employee count');
      console.error('Fetch employee count error:', err);
    }
  };

  const handlePinChange = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (!currentPin || !newPin || !confirmPin) {
      setError('All fields are required');
      return;
    }

    if (newPin !== confirmPin) {
      setError('New pin and confirmation do not match');
      return;
    }

    if (newPin.length !== 6 || !/^\d+$/.test(newPin)) {
      setError('New pin must be 6 digits');
      return;
    }

    try {
      const response = await window.electronAPI.changePin({ currentPin, newPin, confirmPin });
      if (response.success) {
        setSuccess('Pin changed successfully');
        setCurrentPin('');
        setNewPin('');
        setConfirmPin('');
      } else {
        setError(response.error);
      }
    } catch (err) {
      setError('Failed to change pin');
      console.error('Change pin error:', err);
    }
  };

  if (!user) return null;

  return (
    <div className="flex flex-col min-h-screen bg-gradient-to-br from-blue-50 to-gray-100">
      <div className="p-6 flex-1 animate-fade-in">
        <h1 className="text-3xl font-extrabold text-blue-800 mb-6">Account Settings</h1>
        {error && <p className="text-red-500 mb-4">{error}</p>}
        {success && <p className="text-green-500 mb-4">{success}</p>}
        
        <div className="bg-white rounded-xl shadow-lg p-6 mb-6 transform hover:scale-[1.01] transition">
          <h2 className="text-xl font-bold text-blue-700 mb-4">User Details</h2>
          <div className="space-y-2">
            <p className="text-gray-700">
              <span className="font-semibold">Name:</span> {user.name}
            </p>
            <p className="text-gray-700">
              <span className="font-semibold">Email:</span> {user.email}
            </p>
            <p className="text-gray-700">
              <span className="font-semibold">Organization:</span> {user.organization || 'N/A'}
            </p>
            <p className="text-gray-700">
              <span className="font-semibold">Number of Employees:</span> {employeeCount}
            </p>
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-lg p-6 transform hover:scale-[1.01] transition">
          <h2 className="text-xl font-bold text-blue-700 mb-4">Change Pin</h2>
          <form onSubmit={handlePinChange} className="space-y-4">
            <div>
              <label className="block text-gray-700 font-semibold mb-1">Current Pin</label>
              <input
                type="password"
                value={currentPin}
                onChange={(e) => setCurrentPin(e.target.value)}
                className="w-full px-4 py-2 border rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500 transition"
                placeholder="Enter current pin"
                required
              />
            </div>
            <div>
              <label className="block text-gray-700 font-semibold mb-1">New Pin</label>
              <input
                type="password"
                value={newPin}
                onChange={(e) => setNewPin(e.target.value)}
                className="w-full px-4 py-2 border rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500 transition"
                placeholder="Enter new pin"
                required
              />
            </div>
            <div>
              <label className="block text-gray-700 font-semibold mb-1">Confirm New Pin</label>
              <input
                type="password"
                value={confirmPin}
                onChange={(e) => setConfirmPin(e.target.value)}
                className="w-full px-4 py-2 border rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500 transition"
                placeholder="Confirm new pin"
                required
              />
            </div>
            <button
              type="submit"
              className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition"
            >
              Change Pin
            </button>
          </form>
        </div>
      </div>
      <Footer />
    </div>
  );
}

export default Account;