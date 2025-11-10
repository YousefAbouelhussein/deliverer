const express = require('express');
const cors = require('cors');
const { v4: uuidv4 } = require('uuid');
const WebSocket = require('ws');
const http = require('http');
const path = require('path');
const { db, run, get, all, initDatabase } = require('./database');

const app = express();
const server = http.createServer(app);
const wss = new WebSocket.Server({ server });

// Middleware
app.use(cors());
app.use(express.json());

// Variabili globali
let riderConnections = {}; // { rider_id: WebSocket }
const GEOFENCE_RADIUS = 50; // metri
const GEOFENCE_CHECK_TIME = 30000; // 30 secondi
let geofenceTimers = {}; // { rider_id: { ordine_id, timestamp } }

// ===================== AUTENTICAZIONE =====================

// Login
app.post('/api/login', async (req, res) => {
  try {
    const { username, password } = req.body;

    const utente = await get(
      'SELECT * FROM utenti WHERE username = ? AND password = ?',
      [username, password]
    );

    if (!utente) {
      return res.status(401).json({ error: 'Credenziali non valide' });
    }

    if (utente.tipo === 'rider') {
      const rider = await get('SELECT * FROM rider WHERE utente_id = ?', [utente.id]);
      return res.json({
        success: true,
        tipo: 'rider',
        utente_id: utente.id,
        rider_id: rider.id,
        nome: rider.nome
      });
    } else {
      return res.json({
        success: true,
        tipo: 'admin',
        utente_id: utente.id
      });
    }
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ===================== API ADMIN =====================

// Crea nuovo rider
app.post('/api/admin/crea-rider', async (req, res) => {
  try {
    const { username, password, nome, telefono } = req.body;
    const utente_id = uuidv4();
    const rider_id = uuidv4();

    // Crea utente
    await run(
      'INSERT INTO utenti (id, tipo, username, password) VALUES (?, ?, ?, ?)',
      [utente_id, 'rider', username, password]
    );

    // Crea rider
    await run(
      `INSERT INTO rider (id, utente_id, nome, telefono, stato) VALUES (?, ?, ?, ?, ?)`,
      [rider_id, utente_id, nome, telefono, 'disponibile']
    );

    res.json({
      success: true,
      rider_id,
      messaggio: `Rider creato: ${nome} (${username})`
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Lista rider
app.get('/api/admin/rider', async (req, res) => {
  try {
    const riders = await all('SELECT * FROM rider');
    res.json(riders);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Crea ordine per rider
app.post('/api/admin/crea-ordine', async (req, res) => {
  try {
    const { rider_id, indirizzo, nome_cliente, telefono_cliente, orario_consegna } = req.body;
    const ordine_id = uuidv4();

    // TODO: Geocoding dell'indirizzo con OSRM
    // Per ora usiamo coordinate fittizie
    const lat = 40.7128 + Math.random() * 0.1;
    const lng = -74.0060 + Math.random() * 0.1;

    await run(
      `INSERT INTO ordini (id, rider_id, indirizzo, latitudine, longitudine, nome_cliente, telefono_cliente, orario_consegna, stato)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [ordine_id, rider_id, indirizzo, lat, lng, nome_cliente, telefono_cliente, orario_consegna, 'assegnato']
    );

    res.json({ success: true, ordine_id, messaggio: 'Ordine creato' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Lista ordini
app.get('/api/admin/ordini', async (req, res) => {
  try {
    const ordini = await all(`
      SELECT o.*, r.nome as nome_rider FROM ordini o
      LEFT JOIN rider r ON o.rider_id = r.id
      ORDER BY o.creato_il DESC
    `);
    res.json(ordini);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ===================== API RIDER =====================

// Ordini assegnati a rider
app.get('/api/rider/:rider_id/ordini', async (req, res) => {
  try {
    const ordini = await all(
      'SELECT * FROM ordini WHERE rider_id = ? ORDER BY creato_il DESC',
      [req.params.rider_id]
    );
    res.json(ordini);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Segna ordine come in consegna
app.post('/api/rider/ordine-in-consegna', async (req, res) => {
  try {
    const { ordine_id } = req.body;
    await run(
      'UPDATE ordini SET stato = ? WHERE id = ?',
      ['in_consegna', ordine_id]
    );
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Geofencing - Rider arrivato
app.post('/api/rider/arrivato', async (req, res) => {
  try {
    const { ordine_id, rider_id } = req.body;

    const ordine = await get('SELECT * FROM ordini WHERE id = ?', [ordine_id]);

    // Segna come consegnato
    const consegna_id = uuidv4();
    await run(
      'INSERT INTO consegne (id, ordine_id, rider_id) VALUES (?, ?, ?)',
      [consegna_id, ordine_id, rider_id]
    );

    await run(
      'UPDATE ordini SET stato = ?, completato_il = CURRENT_TIMESTAMP WHERE id = ?',
      ['consegnato', ordine_id]
    );

    // Notifica admin via WebSocket
    broadcast({
      type: 'ordine_consegnato',
      ordine_id,
      rider_id
    });

    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Storico GPS rider
app.get('/api/rider/:rider_id/storico-gps', async (req, res) => {
  try {
    const storico = await all(
      'SELECT * FROM tracciamento_gps WHERE rider_id = ? ORDER BY timestamp DESC LIMIT 1000',
      [req.params.rider_id]
    );
    res.json(storico);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ===================== WEBSOCKET =====================

wss.on('connection', (ws) => {
  console.log('Client WebSocket connesso');

  let rider_id = null;

  ws.on('message', (message) => {
    try {
      const data = JSON.parse(message);

      if (data.type === 'register_rider') {
        rider_id = data.rider_id;
        riderConnections[rider_id] = ws;
        console.log(`Rider ${rider_id} registrato`);
      }

      if (data.type === 'gps_update') {
        handleGpsUpdate(data, ws);
      }
    } catch (err) {
      console.error('Errore WebSocket:', err);
    }
  });

  ws.on('close', () => {
    if (rider_id && riderConnections[rider_id] === ws) {
      delete riderConnections[rider_id];
      console.log(`Rider ${rider_id} disconnesso`);
    }
  });
});

// Gestisci aggiornamenti GPS
async function handleGpsUpdate(data, ws) {
  const { rider_id, ordine_id, latitudine, longitudine } = data;

  try {
    // Salva posizione nel database
    const gps_id = uuidv4();
    await run(
      'INSERT INTO tracciamento_gps (id, rider_id, ordine_id, latitudine, longitudine) VALUES (?, ?, ?, ?, ?)',
      [gps_id, rider_id, ordine_id, latitudine, longitudine]
    );

    // Aggiorna posizione rider
    await run(
      'UPDATE rider SET latitudine = ?, longitudine = ?, ultimo_aggiornamento = CURRENT_TIMESTAMP WHERE id = ?',
      [latitudine, longitudine, rider_id]
    );

    // Controlla geofencing
    checkGeofencing(rider_id, ordine_id, latitudine, longitudine);

    // Notifica admin della nuova posizione
    broadcast({
      type: 'rider_posizione',
      rider_id,
      latitudine,
      longitudine,
      timestamp: new Date().toISOString()
    });
  } catch (err) {
    console.error('Errore gestione GPS:', err);
  }
}

// Geofencing check
async function checkGeofencing(rider_id, ordine_id, lat, lng) {
  try {
    const ordine = await get('SELECT * FROM ordini WHERE id = ?', [ordine_id]);
    if (!ordine || ordine.stato === 'consegnato') return;

    const distance = calculateDistance(lat, lng, ordine.latitudine, ordine.longitudine);

    if (distance <= GEOFENCE_RADIUS) {
      if (!geofenceTimers[rider_id] || geofenceTimers[rider_id].ordine_id !== ordine_id) {
        geofenceTimers[rider_id] = {
          ordine_id,
          timestamp: Date.now()
        };
      } else {
        const elapsed = Date.now() - geofenceTimers[rider_id].timestamp;
        if (elapsed >= GEOFENCE_CHECK_TIME) {
          // 30 secondi passati - segna come consegnato
          await run(
            'UPDATE ordini SET stato = ?, completato_il = CURRENT_TIMESTAMP WHERE id = ?',
            ['consegnato', ordine_id]
          );

          const consegna_id = uuidv4();
          await run(
            'INSERT INTO consegne (id, ordine_id, rider_id) VALUES (?, ?, ?)',
            [consegna_id, ordine_id, rider_id]
          );

          broadcast({
            type: 'ordine_consegnato_automatico',
            ordine_id,
            rider_id
          });

          delete geofenceTimers[rider_id];
        }
      }
    } else {
      delete geofenceTimers[rider_id];
    }
  } catch (err) {
    console.error('Errore geofencing:', err);
  }
}

// Calcola distanza tra due coordinate (Haversine)
function calculateDistance(lat1, lng1, lat2, lng2) {
  const R = 6371000; // metri
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLng = (lng2 - lng1) * Math.PI / 180;
  const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
    Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

// Broadcast a tutti i client
function broadcast(message) {
  const msg = JSON.stringify(message);
  wss.clients.forEach(client => {
    if (client.readyState === WebSocket.OPEN) {
      client.send(msg);
    }
  });
}

// ===================== STARTUP =====================

const PORT = process.env.PORT || 3001;

async function createTestAccounts() {
  try {
    // Controlla se ci sono utenti
    const count = await get('SELECT COUNT(*) as count FROM utenti');
    if (count.count === 0) {
      // Crea admin
      const admin_id = uuidv4();
      await run(
        'INSERT INTO utenti (id, tipo, username, password, email) VALUES (?, ?, ?, ?, ?)',
        [admin_id, 'admin', 'admin', 'admin123', 'admin@deliverer.app']
      );

      // Crea rider di test
      const rider1_user_id = uuidv4();
      const rider1_id = uuidv4();
      await run(
        'INSERT INTO utenti (id, tipo, username, password) VALUES (?, ?, ?, ?)',
        [rider1_user_id, 'rider', 'rider1', 'password123']
      );

      await run(
        'INSERT INTO rider (id, utente_id, nome, telefono, stato) VALUES (?, ?, ?, ?, ?)',
        [rider1_id, rider1_user_id, 'Marco Rossi', '3331234567', 'disponibile']
      );

      console.log('');
      console.log('═══════════════════════════════════════');
      console.log('✓ Account di test creati:');
      console.log('  Admin:  admin / admin123');
      console.log('  Rider:  rider1 / password123');
      console.log('═══════════════════════════════════════');
      console.log('');
    }
  } catch (err) {
    // Potrebbe essere un errore di UNIQUE - ignora
    console.log('Account già esistenti');
  }
}

async function start() {
  await initDatabase();
  await createTestAccounts();
  server.listen(PORT, () => {
    console.log(`✓ Server avviato su http://localhost:${PORT}`);
    console.log(`✓ WebSocket su ws://localhost:${PORT}`);
    console.log('');
    console.log('Apri il browser: http://localhost:3000');
    console.log('');
  });
}

start();
