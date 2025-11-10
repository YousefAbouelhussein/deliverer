import React, { useState, useEffect } from 'react';
import { MapContainer, TileLayer, Marker, Popup } from 'react-leaflet';
import axios from 'axios';
import '../styles/Admin.css';

export default function AdminDashboard({ user, setUser }) {
  const [riders, setRiders] = useState([]);
  const [ordini, setOrdini] = useState([]);
  const [tab, setTab] = useState('ordini'); // 'ordini', 'rider', 'crea'
  const [formData, setFormData] = useState({
    username: '',
    password: '',
    nome: '',
    telefono: ''
  });
  const [selectedRider, setSelectedRider] = useState('');
  const [nuovoOrdine, setNuovoOrdine] = useState({
    indirizzo: '',
    nome_cliente: '',
    telefono_cliente: '',
    orario_consegna: ''
  });
  const [message, setMessage] = useState('');

  useEffect(() => {
    fetchRiders();
    fetchOrdini();
    const interval = setInterval(() => {
      fetchOrdini();
      fetchRiders();
    }, 5000);
    return () => clearInterval(interval);
  }, []);

  const fetchRiders = async () => {
    try {
      const res = await axios.get('/api/admin/rider');
      setRiders(res.data);
    } catch (err) {
      console.error('Errore caricamento rider:', err);
    }
  };

  const fetchOrdini = async () => {
    try {
      const res = await axios.get('/api/admin/ordini');
      setOrdini(res.data);
    } catch (err) {
      console.error('Errore caricamento ordini:', err);
    }
  };

  const handleCreaRider = async (e) => {
    e.preventDefault();
    try {
      const res = await axios.post('/api/admin/crea-rider', formData);
      setMessage(`✓ ${res.data.messaggio}`);
      setFormData({ username: '', password: '', nome: '', telefono: '' });
      fetchRiders();
      setTimeout(() => setMessage(''), 3000);
    } catch (err) {
      setMessage('✗ Errore: ' + (err.response?.data?.error || 'Utente già esiste'));
      setTimeout(() => setMessage(''), 3000);
    }
  };

  const handleCreaOrdine = async (e) => {
    e.preventDefault();
    if (!selectedRider) {
      setMessage('✗ Seleziona un rider');
      return;
    }
    try {
      const res = await axios.post('/api/admin/crea-ordine', {
        rider_id: selectedRider,
        ...nuovoOrdine
      });
      setMessage(`✓ ${res.data.messaggio}`);
      setNuovoOrdine({ indirizzo: '', nome_cliente: '', telefono_cliente: '', orario_consegna: '' });
      setSelectedRider('');
      fetchOrdini();
      setTimeout(() => setMessage(''), 3000);
    } catch (err) {
      setMessage('✗ Errore creazione ordine');
      setTimeout(() => setMessage(''), 3000);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('user');
    setUser(null);
  };

  return (
    <div className="admin-dashboard">
      {/* Header */}
      <header className="admin-header">
        <h1>📊 Dashboard Admin</h1>
        <div className="header-info">
          <span>Utente: <strong>{user.utente_id.substring(0, 8)}...</strong></span>
          <button onClick={handleLogout} className="logout-btn">Logout</button>
        </div>
      </header>

      {/* Tabs */}
      <div className="tabs">
        <button
          className={`tab ${tab === 'ordini' ? 'active' : ''}`}
          onClick={() => setTab('ordini')}
        >
          📦 Ordini ({ordini.length})
        </button>
        <button
          className={`tab ${tab === 'rider' ? 'active' : ''}`}
          onClick={() => setTab('rider')}
        >
          👥 Rider ({riders.length})
        </button>
        <button
          className={`tab ${tab === 'crea' ? 'active' : ''}`}
          onClick={() => setTab('crea')}
        >
          ➕ Crea Rider
        </button>
      </div>

      {message && <div className={`message ${message.startsWith('✓') ? 'success' : 'error'}`}>{message}</div>}

      {/* Content */}
      <div className="admin-content">
        {/* Tab Ordini */}
        {tab === 'ordini' && (
          <div>
            <h2>Ordini Correnti</h2>
            {ordini.length === 0 ? (
              <p className="no-data">Nessun ordine</p>
            ) : (
              <div className="ordini-list">
                {ordini.map(ordine => (
                  <div key={ordine.id} className={`ordine-card status-${ordine.stato}`}>
                    <div className="ordine-header">
                      <strong>{ordine.nome_cliente || 'Cliente'}</strong>
                      <span className={`status-badge ${ordine.stato}`}>{ordine.stato}</span>
                    </div>
                    <p>📍 {ordine.indirizzo}</p>
                    <p>☎️ {ordine.telefono_cliente}</p>
                    <p>🚗 Rider: {ordine.nome_rider || 'Non assegnato'}</p>
                    <p>⏰ {ordine.orario_consegna?.substring(0, 16) || 'Non specificato'}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Tab Rider */}
        {tab === 'rider' && (
          <div>
            <h2>Rider Attivi</h2>
            {riders.length === 0 ? (
              <p className="no-data">Nessun rider creato</p>
            ) : (
              <div className="rider-list">
                {riders.map(rider => (
                  <div key={rider.id} className="rider-card">
                    <div className="rider-info">
                      <strong>{rider.nome}</strong>
                      <p className={`status ${rider.stato}`}>● {rider.stato}</p>
                    </div>
                    <div className="rider-details">
                      <p>ID: {rider.id.substring(0, 8)}...</p>
                      <p>☎️ {rider.telefono || 'N/A'}</p>
                      {rider.latitudine && rider.longitudine ? (
                        <p>📍 {rider.latitudine.toFixed(4)}, {rider.longitudine.toFixed(4)}</p>
                      ) : (
                        <p>📍 Non localizzato</p>
                      )}
                      <p>🕐 {rider.ultimo_aggiornamento?.substring(0, 16) || 'Mai'}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Tab Crea Ordine + Rider */}
        {tab === 'crea' && (
          <div className="create-section">
            <div className="form-container">
              <h2>Crea nuovo Rider</h2>
              <form onSubmit={handleCreaRider}>
                <input
                  type="text"
                  placeholder="Username"
                  value={formData.username}
                  onChange={(e) => setFormData({ ...formData, username: e.target.value })}
                  required
                />
                <input
                  type="password"
                  placeholder="Password"
                  value={formData.password}
                  onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                  required
                />
                <input
                  type="text"
                  placeholder="Nome Rider"
                  value={formData.nome}
                  onChange={(e) => setFormData({ ...formData, nome: e.target.value })}
                  required
                />
                <input
                  type="tel"
                  placeholder="Telefono"
                  value={formData.telefono}
                  onChange={(e) => setFormData({ ...formData, telefono: e.target.value })}
                />
                <button type="submit">Crea Rider</button>
              </form>
            </div>

            <div className="form-container">
              <h2>Crea nuovo Ordine</h2>
              <form onSubmit={handleCreaOrdine}>
                <select
                  value={selectedRider}
                  onChange={(e) => setSelectedRider(e.target.value)}
                  required
                >
                  <option value="">Seleziona Rider...</option>
                  {riders.map(r => (
                    <option key={r.id} value={r.id}>{r.nome}</option>
                  ))}
                </select>
                <input
                  type="text"
                  placeholder="Indirizzo cliente"
                  value={nuovoOrdine.indirizzo}
                  onChange={(e) => setNuovoOrdine({ ...nuovoOrdine, indirizzo: e.target.value })}
                  required
                />
                <input
                  type="text"
                  placeholder="Nome cliente"
                  value={nuovoOrdine.nome_cliente}
                  onChange={(e) => setNuovoOrdine({ ...nuovoOrdine, nome_cliente: e.target.value })}
                  required
                />
                <input
                  type="tel"
                  placeholder="Telefono cliente"
                  value={nuovoOrdine.telefono_cliente}
                  onChange={(e) => setNuovoOrdine({ ...nuovoOrdine, telefono_cliente: e.target.value })}
                  required
                />
                <input
                  type="datetime-local"
                  value={nuovoOrdine.orario_consegna}
                  onChange={(e) => setNuovoOrdine({ ...nuovoOrdine, orario_consegna: e.target.value })}
                />
                <button type="submit">Crea Ordine</button>
              </form>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
