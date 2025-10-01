import React from 'react';
import { NavLink } from 'react-router-dom';
import { FaHome, FaUsers, FaDatabase, FaChartBar, FaUser } from 'react-icons/fa';

function Sidebar() {
  return (
    <div className="w-64 h-screen bg-blue-800 text-white fixed top-0 left-0 flex flex-col">
      <div className="p-6 text-2xl font-bold">Track EYE</div>
      <nav className="flex-1">
        <NavLink
          to="/dashboard"
          className={({ isActive }) =>
            `flex items-center p-4 hover:bg-blue-700 transition duration-200 ${isActive ? 'bg-blue-900' : ''}`
          }
        >
          <FaHome className="mr-3" />
          Dashboard
        </NavLink>
        <NavLink
          to="/employees"
          className={({ isActive }) =>
            `flex items-center p-4 hover:bg-blue-700 transition duration-200 ${isActive ? 'bg-blue-900' : ''}`
          }
        >
          <FaUsers className="mr-3" />
          Employees
        </NavLink>
        <NavLink
          to="/data-management"
          className={({ isActive }) =>
            `flex items-center p-4 hover:bg-blue-700 transition duration-200 ${isActive ? 'bg-blue-900' : ''}`
          }
        >
          <FaDatabase className="mr-3" />
          Data Management
        </NavLink>
        <NavLink
          to="/analysis"
          className={({ isActive }) =>
            `flex items-center p-4 hover:bg-blue-700 transition duration-200 ${isActive ? 'bg-blue-900' : ''}`
          }
        >
          <FaChartBar className="mr-3" />
          Analysis
        </NavLink>
        <NavLink
          to="/account"
          className={({ isActive }) =>
            `flex items-center p-4 hover:bg-blue-700 transition duration-200 ${isActive ? 'bg-blue-900' : ''}`
          }
        >
          <FaUser className="mr-3" />
          Account
        </NavLink>
      </nav>
      <div className="p-4">
        <button
          onClick={() => window.electronAPI.clearSession().then(() => window.location.reload())}
          className="w-full bg-red-600 text-white p-2 rounded hover:bg-red-700 transition duration-200"
        >
          Logout
        </button>
      </div>
    </div>
  );
}

export default Sidebar;