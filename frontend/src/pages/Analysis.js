import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Footer from '../components/Footer';

function Analysis() {
  const [session, setSession] = useState(null);
  const [employees, setEmployees] = useState([]);
  const [selectedEmployees, setSelectedEmployees] = useState([]);
  const [search, setSearch] = useState('');
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [progress, setProgress] = useState({ percentage: 0, message: '' });
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [error, setError] = useState('');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [dialogMessage, setDialogMessage] = useState('');
  const [dialogIsError, setDialogIsError] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    const initialize = async () => {
      try {
        const sessionData = await window.electronAPI.getSession();
        if (!sessionData.email) {
          navigate('/');
        } else {
          setSession(sessionData);
          await checkAnalysisStatus();
          fetchEmployees(sessionData.email, date);
        }
      } catch (err) {
        console.error('Session fetch error:', err);
        navigate('/');
      }
    };

    initialize();

    const handleProgress = (ipcEvent, { employeeId, stage, progress }) => {
      console.log('Analysis progress:', { employeeId, stage, progress });
      let message = '';
      switch (stage) {
        case 'videoProcessing':
          message = `Analyzing ${employeeId}: Processing Video (${progress.toFixed(0)}%)`;
          break;
        case 'csvParsing':
          message = `Analyzing ${employeeId}: Parsing Results (${progress.toFixed(0)}%)`;
          break;
        case 'dbInsert':
          message = `Analyzing ${employeeId}: Saving Results (${progress.toFixed(0)}%)`;
          break;
        case 'completed':
          message = `Completed ${employeeId} (${progress.toFixed(0)}%)`;
          break;
      }
      setProgress({ percentage: Math.round(progress), message });
      window.electronAPI.storeAnalysisProgress({ employeeId, stage, progress });
      if (stage === 'completed' && progress >= 100) {
        console.log('Analysis completed for', employeeId);
        setIsAnalyzing(false);
        setDialogMessage('The analysis has finished successfully.');
        setDialogIsError(false);
        setDialogOpen(true);
        window.electronAPI.clearAnalysisProgress();
        fetchEmployees(session.email, date); // Refresh employee list
      }
    };

    const unsubscribe = window.electronAPI.on('data:analysisProgress', handleProgress);

    return () => unsubscribe();
  }, [navigate, date]);

  const checkAnalysisStatus = async () => {
    try {
      const result = await window.electronAPI.getAnalysisStatus();
      console.log('Analysis status:', result);
      if (result.success && result.status.isRunning) {
        setIsAnalyzing(true);
        setSelectedEmployees(result.status.employeeIds);
        setDate(result.status.date);
        if (result.status.progress) {
          setProgress({
            percentage: Math.round(result.status.progress.percentage),
            message: result.status.progress.message || `${result.status.progress.percentage}% Complete`
          });
        }
      } else {
        setIsAnalyzing(false);
      }
    } catch (err) {
      console.error('Check analysis status error:', err);
    }
  };

  const fetchEmployees = async (email, selectedDate) => {
    try {
      console.log('Fetching employees for date:', selectedDate);
      const result = await window.electronAPI.getEmployeesWithStatus({ date: selectedDate });
      if (result.success) {
        setEmployees(result.employees);
        setError('');
      } else {
        setError(result.error);
      }
    } catch (err) {
      setError('Failed to fetch employees');
      console.error('Fetch employees error:', err);
    }
  };

  const handleSelectAll = () => {
    const withData = employees
      .filter(emp => emp.hasVideo && !emp.hasCsv)
      .map(emp => emp.employee_id);
    setSelectedEmployees(withData);
    console.log('Selected all eligible employees:', withData);
  };

  const handleSearch = (e) => {
    setSearch(e.target.value);
  };

  const handleDateChange = (e) => {
    const newDate = e.target.value;
    setDate(newDate);
    setSelectedEmployees([]); // Clear selection on date change
    fetchEmployees(session.email, newDate);
  };

  const handleEmployeeToggle = (employeeId) => {
    const employee = employees.find(emp => emp.employee_id === employeeId);
    if (!employee.hasVideo || employee.hasCsv) {
      console.log(`Employee ${employeeId} not eligible for selection (hasVideo: ${employee.hasVideo}, hasCsv: ${employee.hasCsv})`);
      return;
    }
    setSelectedEmployees(prev =>
      prev.includes(employeeId)
        ? prev.filter(id => id !== employeeId)
        : [...prev, employeeId]
    );
    console.log('Toggled employee:', employeeId);
  };

  const handleStartAnalysis = async () => {
  if (selectedEmployees.length === 0) {
    setError('Select at least one employee');
    console.warn('No employees selected for analysis');
    return;
  }
  setIsAnalyzing(true);
  setError('');
  setProgress({ percentage: 0, message: 'Starting analysis...' });
  console.log('Starting analysis for:', { employeeIds: selectedEmployees, date });

  try {
    const result = await window.electronAPI.runAnalysis({ employeeIds: selectedEmployees, date });
    console.log('Analysis result:', result);
    if (result.success) {
      console.log('Analysis completed successfully');
      setIsAnalyzing(false);
      setDialogMessage('The analysis has finished successfully.');
      setDialogIsError(false);
      setDialogOpen(true);
      setProgress({ percentage: 100, message: 'Analysis completed' });
      setSelectedEmployees([]);
      fetchEmployees(session.email, date);
      window.electronAPI.clearAnalysisProgress();
    } else {
      console.error('Analysis failed:', result.error);
      setIsAnalyzing(false);
      setDialogMessage(`Analysis failed: ${result.error}`);
      setDialogIsError(true);
      setDialogOpen(true);
      setError(result.error);
      window.alert(`Analysis failed: ${result.error}`);
    }
  } catch (err) {
    console.error('Analysis error:', err);
    setIsAnalyzing(false);
    setDialogMessage(`Analysis failed: ${err.message}`);
    setDialogIsError(true);
    setDialogOpen(true);
    setError('Analysis failed: ' + err.message);
    window.alert(`Analysis failed: ${err.message}`);
  }
};

  const handleCancelAnalysis = async () => {
    if (!window.confirm('Are you sure you want to cancel the analysis?')) return;
    try {
      const result = await window.electronAPI.cancelAnalysis();
      if (result.success) {
        setIsAnalyzing(false);
        setSelectedEmployees([]);
        setProgress({ percentage: 0, message: '' });
        setDialogMessage('Analysis has been cancelled.');
        setDialogIsError(false);
        setDialogOpen(true);
        window.electronAPI.clearAnalysisProgress();
      } else {
        setError(result.error);
      }
    } catch (err) {
      setError('Failed to cancel analysis');
      console.error('Cancel analysis error:', err);
    }
  };

  const handleDialogClose = () => {
    setDialogOpen(false);
  };

  const filteredEmployees = employees.filter(emp =>
    emp.employee_id.toLowerCase().includes(search.toLowerCase())
  );

  if (!session) return null;

  return (
    <div className="flex flex-col min-h-screen">
      <div className="p-6 flex-1">
        <h1 className="text-3xl font-bold text-blue-600 mb-6">Blink Analysis</h1>
        {error && <p className="text-red-500 mb-4">{error}</p>}
        <div className="mb-4">
          <div className="w-full bg-gray-200 rounded-full h-2.5">
            <div
              className="bg-blue-600 h-2.5 rounded-full transition-all duration-500 ease-in-out"
              style={{ width: `${progress.percentage}%` }}
            ></div>
          </div>
          <p className="text-sm text-gray-600 mt-1">{progress.message || `${progress.percentage}% Complete`}</p>
        </div>
        <div className="flex space-x-4 mb-4">
          <button
            onClick={handleSelectAll}
            className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700"
            disabled={isAnalyzing || dialogOpen}
          >
            Select All
          </button>
          <input
            type="text"
            placeholder="Search by Employee ID"
            value={search}
            onChange={handleSearch}
            className="px-4 py-2 border rounded"
            disabled={isAnalyzing || dialogOpen}
          />
          <input
            type="date"
            value={date}
            onChange={handleDateChange}
            className="px-4 py-2 border rounded"
            disabled={isAnalyzing || dialogOpen}
          />
        </div>
        <div className="bg-white p-4 rounded-lg shadow-lg">
          <h2 className="text-xl font-bold text-blue-600 mb-4">Employees</h2>
          {filteredEmployees.length > 0 ? (
            <ul className="space-y-2">
              {filteredEmployees.map(emp => (
                <li
                  key={emp.employee_id}
                  className={`flex items-center p-2 rounded ${
                    emp.hasCsv ? 'bg-blue-100' : emp.hasVideo ? 'bg-green-100' : 'bg-red-200'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={selectedEmployees.includes(emp.employee_id)}
                    onChange={() => handleEmployeeToggle(emp.employee_id)}
                    className="mr-2"
                    disabled={isAnalyzing || dialogOpen || !emp.hasVideo || emp.hasCsv}
                  />
                  <span>{emp.employee_id} - {emp.name}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-gray-500">No employees found</p>
          )}
          <div className="mt-4">
            <h3 className="text-lg font-semibold text-gray-700 mb-2">Legend</h3>
            <div className="flex flex-col sm:flex-row sm:space-x-6 space-y-2 sm:space-y-0">
              <div className="flex items-center">
                <span className="inline-block w-4 h-4 bg-blue-100 mr-2 rounded"></span>
                <span className="text-sm text-gray-600">Analysis Completed (CSV Available)</span>
              </div>
              <div className="flex items-center">
                <span className="inline-block w-4 h-4 bg-green-100 mr-2 rounded"></span>
                <span className="text-sm text-gray-600">Ready for Analysis (Video Available)</span>
              </div>
              <div className="flex items-center">
                <span className="inline-block w-4 h-4 bg-red-200 mr-2 rounded"></span>
                <span className="text-sm text-gray-600">Not Ready (No Video or CSV)</span>
              </div>
            </div>
          </div>
        </div>
        <div className="mt-4 flex space-x-4">
          <button
            onClick={handleStartAnalysis}
            disabled={isAnalyzing || selectedEmployees.length === 0 || dialogOpen}
            className={`px-4 py-2 rounded transition duration-200 ${
              isAnalyzing || selectedEmployees.length === 0 || dialogOpen
                ? 'bg-gray-400 text-gray-200 cursor-not-allowed'
                : 'bg-blue-600 text-white hover:bg-blue-700'
            }`}
          >
            {isAnalyzing ? 'Analyzing...' : 'Start Analysis'}
          </button>
          {isAnalyzing && (
            <button
              onClick={handleCancelAnalysis}
              className="px-4 py-2 bg-red-600 text-white rounded hover:bg-red-700 transition duration-200"
            >
              Cancel Analysis
            </button>
          )}
        </div>
        {dialogOpen && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
            <div className="bg-white rounded-lg shadow-xl p-6 w-full max-w-md">
              <h3 className={`text-lg font-bold mb-4 ${dialogIsError ? 'text-red-600' : 'text-blue-600'}`}>
                {dialogIsError ? 'Analysis Error' : 'Analysis Status'}
              </h3>
              <p className="text-gray-700 mb-6">{dialogMessage}</p>
              <div className="flex justify-end">
                <button
                  onClick={handleDialogClose}
                  className={`px-4 py-2 rounded ${
                    dialogIsError
                      ? 'bg-red-600 text-white hover:bg-red-700'
                      : 'bg-blue-600 text-white hover:bg-blue-700'
                  }`}
                >
                  OK
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
      <Footer />
    </div>
  );
}

export default Analysis;