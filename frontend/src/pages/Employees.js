import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import EmployeeForm from '../components/EmployeeForm';
import EmployeeTable from '../components/EmployeeTable';
import Modal from '../components/Modal';
import Footer from '../components/Footer';

function Employees() {
  const [session, setSession] = useState(null);
  const [employees, setEmployees] = useState([]);
  const [error, setError] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingEmployee, setEditingEmployee] = useState(null);
  const navigate = useNavigate();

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

  const fetchEmployees = async () => {
    try {
      const result = await window.electronAPI.getEmployees();
      if (result.success) {
        setEmployees(result.employees);
      } else {
        setError(result.error);
      }
    } catch (err) {
      setError('Failed to fetch employees');
    }
  };

  const handleAddEmployee = async (data) => {
    const result = await window.electronAPI.addEmployee(data);
    if (result.success) {
      fetchEmployees();
    } else {
      throw new Error(result.error);
    }
  };

  const handleEditEmployee = (employee) => {
    setEditingEmployee(employee);
    setIsModalOpen(true);
  };

  const handleSaveEdit = async (data) => {
    const result = await window.electronAPI.editEmployee({ id: editingEmployee.id, ...data });
    if (result.success) {
      setIsModalOpen(false);
      setEditingEmployee(null);
      fetchEmployees();
    } else {
      throw new Error(result.error);
    }
  };

  const handleDeleteEmployee = () => {
    fetchEmployees();
  };

  if (!session) return null;

  return (
    <div className="flex flex-col min-h-screen">
      <div className="p-6 flex-1">
        <h1 className="text-3xl font-bold text-blue-600 mb-6">Employee Management</h1>
        {error && <p className="text-red-500 mb-4">{error}</p>}
        <EmployeeForm onSubmit={handleAddEmployee} />
        <EmployeeTable employees={employees} onEdit={handleEditEmployee} onDelete={handleDeleteEmployee} />
        <Modal
          isOpen={isModalOpen}
          onClose={() => {
            setIsModalOpen(false);
            setEditingEmployee(null);
          }}
          title="Edit Employee"
        >
          <EmployeeForm
            onSubmit={handleSaveEdit}
            initialData={editingEmployee}
            isEditing={true}
          />
        </Modal>
      </div>
      <Footer />
    </div>
  );
}

export default Employees;