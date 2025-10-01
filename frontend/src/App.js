import React from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import SignUp from './components/SignUp';
import SignIn from './components/SignIn';
import OTPVerify from './components/OTPVerify';
import Dashboard from './pages/Dashboard';
import Employees from './pages/Employees';
import DataManagement from './pages/DataManagement';
import Analysis from './pages/Analysis';
import Results from './pages/results';
import Account from './pages/Account';
import Sidebar from './components/Sidebar';

function App() {
  return (
    <Router>
      <div className="font-roboto">
        <Routes>
          <Route path="/" element={<SignIn />} />
          <Route path="/signup" element={<SignUp />} />
          <Route path="/otp-verify" element={<OTPVerify />} />
          <Route
            path="*"
            element={
              <div className="flex">
                <Sidebar />
                <div className="ml-64 w-full min-h-screen bg-gray-100">
                  <Routes>
                    <Route path="/dashboard" element={<Dashboard />} />
                    <Route path="/employees" element={<Employees />} />
                    <Route path="/data-management" element={<DataManagement />} />
                    <Route path="/analysis" element={<Analysis />} />
                    <Route path="/results/:employeeId" element={<Results />} />
                    <Route path="/account" element={<Account />} />
                  </Routes>
                </div>
              </div>
            }
          />
        </Routes>
      </div>
    </Router>
  );
}

export default App;