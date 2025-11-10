import React, { useState, useEffect, useRef } from 'react';
import { MapContainer, TileLayer, Marker, Popup, Polyline } from 'react-leaflet';
import axios from 'axios';
import L from 'leaflet';
import '../styles/Rider.css';

// Fix per icone Leaflet
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png'
});

export default function RiderApp({ user, setUser }) {
  const [ordini, setOrdini] = useState([]);
  const [currentPosition, setCurrentPosition] = useState(null);
  const [selectedOrdine, setSelectedOrdine] = useState(null);
  const [rotta, setRotta] = useState([]);
  const [tracciamento, setTracciamento] = useState(true);
  const [gpsAccuratezza, setGpsAccuratezza] = useState(null);
  const wsRef = useRef(null);
  const gpsWatchRef = useRef(null);
  const gpsTimerRef = useRef(null);

  // Inizializza WebSocket
  useEffect(() => {
    wsRef.current = new WebSocket(`ws://${window.location.hostname}:3001`);

    wsRef.current.onopen = () => {
      console.log('WebSocket connesso');
      wsRef.current.send(JSON.stringify({
        type: 'register_rider',
        rider_id: user.rider_id
      }));
    };

    wsRef.current.onmessage = (event) => {
      const data = JSON.parse(event.data);
      if (data.type === 'ordine_consegnato' || data.type === 'ordine_consegnato_automatico') {
        // Ricarica ordini
        fetchOrdini();
      }
    };

    return () => {
      if (wsRef.current) wsRef.current.close();
    };
  }, [user.rider_id]);

  // Carica ordini
  const fetchOrdini = async () => {
    try {
      const res = await axios.get(`/api/rider/${user.rider_id}/ordini`);
      setOrdini(res.data);
    } catch (err) {
      console.error('Errore caricamento ordini:', err);
    }
  };

  useEffect(() => {
    fetchOrdini();
  }, []);

  // Inizializza GPS tracking
  useEffect(() => {
    if (!tracciamento || !selectedOrdine) return;

    // Richiedi permesso GPS
    if (navigator.geolocation) {
      gpsWatchRef.current = navigator.geolocation.watchPosition(
        (position) => {
          const { latitude, longitude, accuracy } = position.coords;
          setCurrentPosition([latitude, longitude]);
          setGpsAccuratezza(accuracy.toFixed(0));

          // Invia GPS al server via WebSocket ogni 5 secondi
          if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
            wsRef.current.send(JSON.stringify({
              type: 'gps_update',
              rider_id: user.rider_id,
              ordine_id: selectedOrdine.id,
              latitudine: latitude,
              longitudine: longitude
            }));
          }
        },
        (error) => {
          console.error('Errore GPS:', error);
          alert('Abilita il GPS per continuare');
        },
        {
          enableHighAccuracy: true,
          maximumAge: 0,
          timeout: 10000
        }
      );
    }

    return () => {
      if (gpsWatchRef.current) {
        navigator.geolocation.clearWatch(gpsWatchRef.current);
      }
    };
  }, [tracciamento, selectedOrdine, user.rider_id]);

  // Seleziona ordine
  const handleSelectOrdine = async (ordine) => {
    setSelectedOrdine(ordine);
    setRotta([]);

    // Calcola rotta (semplificato - usa coordinate dirette)
    if (currentPosition && ordine.latitudine && ordine.longitudine) {
      setRotta([
        [currentPosition[0], currentPosition[1]],
        [ordine.latitudine, ordine.longitudine]
      ]);
    }

    // Segna come in consegna
    try {
      await axios.post('/api/rider/ordine-in-consegna', { ordine_id: ordine.id });
    } catch (err) {
      console.error('Errore segna in consegna:', err);
    }
  };

  const handleSegnaArrivato = async () => {
    if (!selectedOrdine) return;
    try {
      await axios.post('/api/rider/arrivato', {
        ordine_id: selectedOrdine.id,
        rider_id: user.rider_id
      });
      alert('✓ Ordine consegnato!');
      setSelectedOrdine(null);
      setRotta([]);
      fetchOrdini();
    } catch (err) {
      alert('✗ Errore nella consegna');
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('user');
    setUser(null);
  };

  const ordiniAssegnati = ordini.filter(o => o.stato === 'assegnato');
  const ordiniInConsegna = ordini.filter(o => o.stato === 'in_consegna');
  const ordiniConsegnati = ordini.filter(o => o.stato === 'consegnato');

  return (
    <div className="rider-app">
      <header className="rider-header">
        <h1>🚗 {user.nome}</h1>
        <div className="header-right">
          {currentPosition && (
            <span className="gps-info">
              📍 GPS: {currentPosition[0].toFixed(4)}, {currentPosition[1].toFixed(4)} (±{gpsAccuratezza}m)
            </span>
          )}
          <button onClick={handleLogout} className="logout-btn">Logout</button>
        </div>
      </header>

      <div className="rider-container">
        {/* Mappa */}
        <div className="rider-map-container">
          {currentPosition ? (
            <MapContainer
              center={currentPosition}
              zoom={15}
              style={{ height: '100%', width: '100%' }}
            >
              <TileLayer
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                attribution='&copy; OpenStreetMap contributors'
              />

              {/* Posizione attuale */}
              <Marker position={currentPosition}>
                <Popup>
                  <strong>La tua posizione</strong><br />
                  {currentPosition[0].toFixed(4)}, {currentPosition[1].toFixed(4)}
                </Popup>
              </Marker>

              {/* Destinazione ordine */}
              {selectedOrdine && (
                <Marker position={[selectedOrdine.latitudine, selectedOrdine.longitudine]}>
                  <Popup>
                    <strong>{selectedOrdine.nome_cliente}</strong><br />
                    {selectedOrdine.indirizzo}
                  </Popup>
                </Marker>
              )}

              {/* Rotta */}
              {rotta.length > 0 && (
                <Polyline positions={rotta} color="blue" weight={3} opacity={0.7} />
              )}
            </MapContainer>
          ) : (
            <div className="map-loading">
              Attendi... abilita il GPS sulla tua posizione
            </div>
          )}
        </div>

        {/* Ordini Sidebar */}
        <div className="ordini-sidebar">
          <div className="sidebar-section">
            <h3>📦 In Assegnazione ({ordiniAssegnati.length})</h3>
            {ordiniAssegnati.length === 0 ? (
              <p className="no-orders">Nessun ordine</p>
            ) : (
              ordiniAssegnati.map(ordine => (
                <div
                  key={ordine.id}
                  className={`ordine-item ${selectedOrdine?.id === ordine.id ? 'selected' : ''}`}
                  onClick={() => handleSelectOrdine(ordine)}
                >
                  <strong>{ordine.nome_cliente}</strong>
                  <p>{ordine.indirizzo}</p>
                  <small>⏰ {ordine.orario_consegna?.substring(0, 16) || 'N/A'}</small>
                </div>
              ))
            )}
          </div>

          <div className="sidebar-section">
            <h3>🚚 In Consegna ({ordiniInConsegna.length})</h3>
            {ordiniInConsegna.length === 0 ? (
              <p className="no-orders">Nessun ordine</p>
            ) : (
              ordiniInConsegna.map(ordine => (
                <div
                  key={ordine.id}
                  className={`ordine-item in-delivery ${selectedOrdine?.id === ordine.id ? 'selected' : ''}`}
                >
                  <strong>{ordine.nome_cliente}</strong>
                  <p>{ordine.indirizzo}</p>
                  <button
                    className="btn-consegnato"
                    onClick={() => handleSegnaArrivato()}
                  >
                    ✓ Consegnato
                  </button>
                </div>
              ))
            )}
          </div>

          <div className="sidebar-section">
            <h3>✅ Consegnati ({ordiniConsegnati.length})</h3>
            {ordiniConsegnati.length === 0 ? (
              <p className="no-orders">Nessuno ancora</p>
            ) : (
              ordiniConsegnati.map(ordine => (
                <div key={ordine.id} className="ordine-item completed">
                  <strong>{ordine.nome_cliente}</strong>
                  <p>{ordine.indirizzo}</p>
                  <small>Consegnato: {ordine.completato_il?.substring(0, 16) || 'N/A'}</small>
                </div>
              ))
            )}
          </div>

          <div className="sidebar-controls">
            <label>
              <input
                type="checkbox"
                checked={tracciamento}
                onChange={(e) => setTracciamento(e.target.checked)}
              />
              📡 Tracciamento GPS
            </label>
          </div>
        </div>
      </div>
    </div>
  );
}
