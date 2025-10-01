    import React from 'react';

    function EmployeeTable({ employees, onEdit, onDelete }) {
      const handleDelete = async (id) => {
        if (window.confirm('Are you sure you want to delete this employee?')) {
          try {
            const result = await window.electronAPI.deleteEmployee(id);
            if (result.success) {
              onDelete();
            } else {
              alert(result.error);
            }
          } catch (err) {
            alert('Failed to delete employee');
          }
        }
      };

      return (
        <div className="bg-white p-6 rounded-lg shadow-lg">
          <h2 className="text-xl font-bold text-blue-600 mb-4">Employee List</h2>
          {employees.length === 0 ? (
            <p className="text-gray-500">No employees found.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr className="bg-blue-100">
                    <th className="p-2">Employee ID</th>
                    <th className="p-2">Name</th>
                    <th className="p-2">Age</th>
                    <th className="p-2">Gender</th>
                    <th className="p-2">Work Section</th>
                    <th className="p-2">Date of Joining</th>
                    <th className="p-2">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {employees.map(employee => (
                    <tr key={employee.id} className="border-t hover:bg-gray-50">
                      <td className="p-2">{employee.employee_id}</td>
                      <td className="p-2">{employee.name}</td>
                      <td className="p-2">{employee.age}</td>
                      <td className="p-2">{employee.gender}</td>
                      <td className="p-2">{employee.work_section}</td>
                      <td className="p-2">{new Date(employee.doj).toLocaleDateString()}</td>
                      <td className="p-2 flex space-x-2">
                        <button
                          onClick={() => onEdit(employee)}
                          className="bg-blue-600 text-white px-3 py-1 rounded hover:bg-blue-700 transition duration-200"
                        >
                          Edit
                        </button>
                        <button
                          onClick={() => handleDelete(employee.id)}
                          className="bg-red-600 text-white px-3 py-1 rounded hover:bg-red-700 transition duration-200"
                        >
                          Delete
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      );
    }

    export default EmployeeTable;