import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';

function SignIn() {
  const [email, setEmail] = useState('');
  const [pin, setPin] = useState('');
  const [session, setSession] = useState(null);
  const [error, setError] = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    window.electronAPI.getSession().then(data => {
      if (data.email) {
        setSession(data);
        setEmail(data.email);
      }
    }).catch(err => {
      console.error('Session fetch error:', err);
      setError('Failed to load session');
    });
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    try {
      if (session && session.email === email) {
        const result = await window.electronAPI.signIn({ email, pin });
        if (result.success) {
          navigate('/dashboard');
        } else {
          setError(result.error);
          if (result.error.includes('OTP required')) {
            await window.electronAPI.sendOTP(email);
            navigate('/otp-verify', { state: { email } });
          }
        }
      } else {
        const result = await window.electronAPI.sendOTP(email);
        if (result.success) {
          navigate('/otp-verify', { state: { email } });
        } else {
          setError(result.error);
        }
      }
    } catch (err) {
      setError('An unexpected error occurred');
    }
  };

  return (
    <div className="flex items-center justify-center min-h-screen bg-gray-100">
      <div className="bg-white p-8 rounded-lg shadow-lg w-full max-w-md transform transition-all duration-300 hover:scale-105">
        <h2 className="text-2xl font-bold text-blue-600 mb-6 text-center">
          {session ? 'Welcome Back' : 'Sign In'}
        </h2>
        {error && <p className="text-red-500 mb-4">{error}</p>}
        <form onSubmit={handleSubmit}>
          <div className="mb-4">
            <label className="block text-gray-700">Email</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full p-2 border rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
              disabled={!!session}
              required
            />
          </div>
          <div className="mb-4">
            <label className="block text-gray-700">{session ? '6-Digit Pin' : 'Enter Email to Receive OTP'}</label>
            {session ? (
              <input
                type="password"
                value={pin}
                onChange={(e) => setPin(e.target.value)}
                className="w-full p-2 border rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
                required
              />
            ) : null}
          </div>
          <button
            type="submit"
            className="w-full bg-blue-600 text-white p-2 rounded hover:bg-blue-700 transition duration-200"
          >
            {session ? 'Sign In' : 'Send OTP'}
          </button>
        </form>
        {!session && (
          <p className="mt-4 text-center">
            New user?{' '}
            <a href="/signup" className="text-blue-600 hover:underline">Sign Up</a>
          </p>
        )}
      </div>
    </div>
  );
}

export default SignIn;