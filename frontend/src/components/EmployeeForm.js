import React, { useState, useEffect } from 'react';

function EmployeeForm({ onSubmit, initialData = {}, isEditing = false }) {
  const [formData, setFormData] = useState({
    employee_id: '',
    name: '',
    age: '',
    gender: '',
    work_section: '',
    doj: ''
  });
  const [error, setError] = useState('');

  useEffect(() => {
    if (initialData && isEditing) {
      setFormData({
        employee_id: initialData.employee_id || '',
        name: initialData.name || '',
        age: initialData.age ? initialData.age.toString() : '',
        gender: initialData.gender || '',
        work_section: initialData.work_section || '',
        doj: initialData.doj ? new Date(initialData.doj).toISOString().split('T')[0] : ''
      });
    }
  }, [initialData, isEditing]);

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    try {
      const age = parseInt(formData.age);
      if (!formData.employee_id) throw new Error('Employee ID is required');
      if (!formData.name) throw new Error('Name is required');
      if (isNaN(age) || age < 0 || age > 100) throw new Error('Age must be between 0 and 100');
      if (!['Male', 'Female', 'Other'].includes(formData.gender)) throw new Error('Invalid gender');
      const data = {
        employee_id: formData.employee_id,
        name: formData.name,
        age,
        gender: formData.gender,
        work_section: formData.work_section,
        doj: formData.doj || '0001-01-01'
      };

      await onSubmit(data);
      setFormData({ employee_id: '', name: '', age: '', gender: '', work_section: '', doj: '' });
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className={isEditing ? '' : 'bg-white p-6 rounded-lg shadow-lg mb-6'}>
      <h2 className={isEditing ? 'hidden' : 'text-xl font-bold text-blue-600 mb-4'}>
        Add Employee
      </h2>
      {error && <p className="text-red-500 mb-4">{error}</p>}
      <form onSubmit={handleSubmit}>
        <div className="grid grid-cols-2 gap-4">
          <div className="mb-4">
            <label className="block text-gray-700">Employee ID</label>
            <input
              type="text"
              name="employee_id"
              value={formData.employee_id}
              onChange={handleChange}
              className="w-full p-2 border rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
              required
            />
          </div>
          <div className="mb-4">
            <label className="block text-gray-700">Name</label>
            <input
              type="text"
              name="name"
              value={formData.name}
              onChange={handleChange}
              className="w-full p-2 border rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
              required
            />
          </div>
          <div className="mb-4">
            <label className="block text-gray-700">Age</label>
            <input
              type="number"
              name="age"
              value={formData.age}
              onChange={handleChange}
              className="w-full p-2 border rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
              required
              min="0"
              max="100"
            />
          </div>
          <div className="mb-4">
            <label className="block text-gray-700">Gender</label>
            <select
              name="gender"
              value={formData.gender}
              onChange={handleChange}
              className="w-full p-2 border rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
              required
            >
              <option value="">Select Gender</option>
              <option value="Male">Male</option>
              <option value="Female">Female</option>
              <option value="Other">Other</option>
            </select>
          </div>
          <div className="mb-4">
            <label className="block text-gray-700">Work Section</label>
            <input
              type="text"
              name="work_section"
              value={formData.work_section}
              onChange={handleChange}
              className="w-full p-2 border rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
              required
            />
          </div>
          <div className="mb-4">
            <label className="block text-gray-700">Date of Joining (Optional)</label>
            <input
              type="date"
              name="doj"
              value={formData.doj}
              onChange={handleChange}
              className="w-full p-2 border rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
        </div>
        <button
          type="submit"
          className="w-full bg-blue-600 text-white p-2 rounded hover:bg-blue-700 transition duration-200"
        >
          {isEditing ? 'Save Changes' : 'Add Employee'}
        </button>
      </form>
    </div>
  );
}

export default EmployeeForm;