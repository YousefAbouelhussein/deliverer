import React, { useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import Login from './pages/Login';
import AdminDashboard from './pages/AdminDashboard';
import RiderApp from './pages/RiderApp';

function App() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Controlla se è loggato dal localStorage
    const storedUser = localStorage.getItem('user');
    if (storedUser) {
      setUser(JSON.parse(storedUser));
    }
    setLoading(false);
  }, []);

  if (loading) {
    return <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh' }}>Caricamento...</div>;
  }

  return (
    <Router>
      <Routes>
        <Route
          path="/login"
          element={!user ? <Login setUser={setUser} /> : <Navigate to={user.tipo === 'admin' ? '/admin' : '/rider'} />}
        />
        <Route
          path="/admin"
          element={user && user.tipo === 'admin' ? <AdminDashboard user={user} setUser={setUser} /> : <Navigate to="/login" />}
        />
        <Route
          path="/rider"
          element={user && user.tipo === 'rider' ? <RiderApp user={user} setUser={setUser} /> : <Navigate to="/login" />}
        />
        <Route path="*" element={<Navigate to={user ? (user.tipo === 'admin' ? '/admin' : '/rider') : '/login'} />} />
      </Routes>
    </Router>
  );
}

export default App;
