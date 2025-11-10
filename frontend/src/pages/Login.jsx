import React, { useState } from 'react';
import axios from 'axios';
import '../styles/Login.css';

export default function Login({ setUser }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const res = await axios.post('/api/login', { username, password });
      const userData = {
        ...res.data,
        username
      };
      localStorage.setItem('user', JSON.stringify(userData));
      setUser(userData);
    } catch (err) {
      setError(err.response?.data?.error || 'Errore di login');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-container">
      <div className="login-box">
        <h1>🚗 Deliverer</h1>
        <p>Gestione Rider e Consegne</p>

        <form onSubmit={handleLogin}>
          <input
            type="text"
            placeholder="Username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            disabled={loading}
          />
          <input
            type="password"
            placeholder="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            disabled={loading}
          />
          <button type="submit" disabled={loading}>
            {loading ? 'Accesso in corso...' : 'Accedi'}
          </button>
        </form>

        {error && <div className="error-message">{error}</div>}

        <div className="test-accounts">
          <h3>Account di test:</h3>
          <p><strong>Admin:</strong> admin / admin123</p>
          <p><strong>Rider:</strong> rider1 / password123</p>
        </div>
      </div>
    </div>
  );
}
