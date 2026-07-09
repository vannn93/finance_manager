import React, { useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './contexts/AuthContext';
import { Toaster } from 'react-hot-toast';
import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import Layout from './components/Layout';
import Login from './pages/Login';
import Register from './pages/Register';
import Dashboard from './pages/Dashboard';
import Activity from './pages/Activity';

import Pocket from './pages/Pocket';
import Profile from './pages/Profile';

function App() {
  useEffect(() => {
    const requestPermissions = async () => {
      if (Capacitor.isNativePlatform()) {
        try {
          const perm = await LocalNotifications.checkPermissions();
          if (perm.display !== 'granted') {
            await LocalNotifications.requestPermissions();
          }
        } catch (err) {
          console.error("Error requesting notification permission:", err);
        }
      }
    };
    requestPermissions();
  }, []);
  return (
    <AuthProvider>
      <Router>
        <Toaster position="top-center" toastOptions={{ className: 'rounded-2xl shadow-lg border border-slate-100 font-medium text-sm', style: { background: '#fff', color: '#1e293b' } }} />
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />

          {/* Protected Routes (Demo checks) */}
          <Route path="/" element={<Layout><Dashboard /></Layout>} />
          <Route path="/activity" element={<Layout><Activity /></Layout>} />
          <Route path="/pocket" element={<Layout><Pocket /></Layout>} />
          <Route path="/profile" element={<Layout><Profile /></Layout>} />

          <Route path="*" element={<Navigate to="/" />} />
        </Routes>
      </Router>
    </AuthProvider>
  );
}

export default App;
