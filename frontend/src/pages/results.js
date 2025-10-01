import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Line } from 'react-chartjs-2';
import { Chart as ChartJS, CategoryScale, LinearScale, PointElement, LineElement, Title, Tooltip, Legend } from 'chart.js';
import Footer from '../components/Footer';

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Title, Tooltip, Legend);

function Results() {
  const { employeeId } = useParams();
  const [employee, setEmployee] = useState(null);
  const [csvData, setCsvData] = useState([]);
  const [historicalData, setHistoricalData] = useState([]);
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().slice(0, 10));
  const [error, setError] = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    window.electronAPI.getSession().then(data => {
      if (!data.email) {
        navigate('/');
      } else {
        fetchEmployee();
        fetchBlinkData();
      }
    }).catch(err => {
      console.error('Session fetch error:', err);
      navigate('/');
    });
  }, [navigate, employeeId, selectedDate]);

  const fetchEmployee = async () => {
    try {
      const response = await window.electronAPI.getEmployeeById(employeeId);
      if (response.success) {
        setEmployee(response.employee);
        setError('');
      } else {
        setError(response.error);
      }
    } catch (err) {
      setError('Failed to fetch employee');
      console.error('Fetch employee error:', err);
    }
  };

  const fetchBlinkData = async () => {
    try {
      const result = await window.electronAPI.getBlinkHistory({ employeeId, date: selectedDate });
      if (result.success) {
        setCsvData(result.csvData);
        setHistoricalData(result.historicalData);
        setError('');
      } else {
        setError(result.error);
      }
    } catch (err) {
      setError('Failed to fetch blink history');
      console.error('Fetch blink history error:', err);
    }
  };

  const handleDateChange = (e) => {
    setSelectedDate(e.target.value);
  };

  const getBlinkStatus = (blinkRate) => {
    if (!blinkRate || blinkRate > 30 || blinkRate < 5) return 'Severe';
    if (blinkRate > 20 || blinkRate < 10) return 'Poor';
    return 'Good';
  };

  const latestBlinkRate = historicalData.length > 0 ? parseFloat(historicalData[historicalData.length - 1].blinkRate) : 0;
  const latestStatus = getBlinkStatus(latestBlinkRate);

  const dailyChart = {
    labels: csvData.map(data => `Minute ${data.minute}`),
    datasets: [
      {
        label: 'Blinks per Minute',
        data: csvData.map(data => data.blinks),
        borderColor: '#3B82F6',
        backgroundColor: 'rgba(59, 130, 246, 0.2)',
        fill: true,
        tension: 0.4,
        pointBackgroundColor: '#1E40AF',
        pointBorderColor: '#FFFFFF',
        pointRadius: 5,
      },
    ],
  };

  const historicalChart = {
    labels: historicalData.map(data => data.date),
    datasets: [
      {
        label: 'Blink Rate (blinks/min)',
        data: historicalData.map(data => data.blinkRate),
        borderColor: '#EC4899',
        backgroundColor: 'rgba(236, 72, 153, 0.2)',
        fill: true,
        tension: 0.3,
        pointBackgroundColor: '#9D174D',
        pointBorderColor: '#FFFFFF',
        pointRadius: 5,
      },
    ],
  };

  const chartOptions = {
    responsive: true,
    plugins: {
      legend: {
        position: 'top',
        labels: {
          font: { size: 14 },
          color: '#1F2937',
        },
      },
      title: {
        display: true,
        font: { size: 18 },
        color: '#1F2937',
      },
      tooltip: {
        backgroundColor: '#1F2937',
        titleFont: { size: 14 },
        bodyFont: { size: 12 },
      },
    },
    scales: {
      x: {
        ticks: { color: '#1F2937' },
        grid: { display: false },
      },
      y: {
        beginAtZero: true,
        title: {
          display: true,
          text: 'Blinks',
          font: { size: 14 },
          color: '#1F2937',
        },
        ticks: { color: '#1F2937' },
        grid: { color: 'rgba(0, 0, 0, 0.1)' },
      },
    },
    animation: {
      duration: 1500,
      easing: 'easeInOutQuart',
    },
  };

  if (!employee) return null;

  return (
    <div className="flex flex-col min-h-screen bg-gradient-to-br from-blue-50 to-gray-100">
      <div className="p-6 flex-1 animate-fade-in">
        <h1 className="text-3xl font-extrabold text-blue-800 mb-2">{employee.name} - Blink Analysis Results</h1>
        {error && <p className="text-red-500 mb-4">{error}</p>}
        <div className="mb-6">
          <label className="block text-gray-700 font-semibold mb-2">Select Date for Daily Analysis</label>
          <input
            type="date"
            value={selectedDate}
            onChange={handleDateChange}
            className="px-4 py-2 border rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500 transition"
          />
        </div>
        <div className="flex flex-col md:flex-row md:space-x-6 mb-6">
          <div className="flex-1 bg-white rounded-xl shadow-lg p-6 transform hover:scale-[1.01] transition">
            <h3 className="text-xl font-bold text-blue-700 mb-4">Daily Blink Analysis</h3>
            {csvData.length > 0 ? (
              <div className="h-80">
                <Line data={dailyChart} options={{ ...chartOptions, plugins: { ...chartOptions.plugins, title: { ...chartOptions.plugins.title, text: 'Daily Blink Rate' } }} } />
              </div>
            ) : (
              <p className="text-gray-500">No data available for {selectedDate}</p>
            )}
          </div>
          <div className="md:w-80 bg-white rounded-xl shadow-lg p-6 transform hover:scale-[1.01] transition">
            <h3 className="text-xl font-bold text-blue-700 mb-4">Status</h3>
            <p className={`font-semibold text-lg ${latestStatus === 'Severe' ? 'text-red-600' : latestStatus === 'Poor' ? 'text-yellow-600' : 'text-green-600'}`}>
              <span className="font-bold">Status:</span> {latestStatus}
            </p>
            <p className="text-gray-700 text-lg"><span className="font-bold">Current Blink Rate:</span> {latestBlinkRate} blinks/min</p>
          </div>
        </div>
        <div className="bg-white rounded-xl shadow-lg p-6 transform hover:scale-[1.01] transition">
          <h3 className="text-xl font-bold text-blue-700 mb-4">Historical Blink Rate</h3>
          {historicalData.length > 0 ? (
            <div className="h-80">
              <Line data={historicalChart} options={{ ...chartOptions, plugins: { ...chartOptions.plugins, title: { ...chartOptions.plugins.title, text: 'Historical Blink Rate' } }} } />
            </div>
          ) : (
            <p className="text-gray-500">No historical data available</p>
          )}
        </div>
      </div>
      <Footer />
    </div>
  );
}

export default Results;