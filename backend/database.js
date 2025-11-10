const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const db = new sqlite3.Database(path.join(__dirname, 'deliverer.db'));

// Funzioni helper per Promise
const run = (sql, params = []) => {
  return new Promise((resolve, reject) => {
    db.run(sql, params, function(err) {
      if (err) reject(err);
      else resolve(this);
    });
  });
};

const get = (sql, params = []) => {
  return new Promise((resolve, reject) => {
    db.get(sql, params, (err, row) => {
      if (err) reject(err);
      else resolve(row);
    });
  });
};

const all = (sql, params = []) => {
  return new Promise((resolve, reject) => {
    db.all(sql, params, (err, rows) => {
      if (err) reject(err);
      else resolve(rows || []);
    });
  });
};

// Inizializza le tabelle
async function initDatabase() {
  try {
    // Tabella utenti (admin e rider)
    await run(`
      CREATE TABLE IF NOT EXISTS utenti (
        id TEXT PRIMARY KEY,
        tipo TEXT NOT NULL,
        username TEXT NOT NULL UNIQUE,
        password TEXT NOT NULL,
        email TEXT,
        creato_il DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Tabella rider
    await run(`
      CREATE TABLE IF NOT EXISTS rider (
        id TEXT PRIMARY KEY,
        utente_id TEXT NOT NULL,
        nome TEXT NOT NULL,
        telefono TEXT,
        ultimo_aggiornamento DATETIME,
        latitudine REAL,
        longitudine REAL,
        stato TEXT DEFAULT 'disponibile',
        FOREIGN KEY (utente_id) REFERENCES utenti(id)
      )
    `);

    // Tabella ordini
    await run(`
      CREATE TABLE IF NOT EXISTS ordini (
        id TEXT PRIMARY KEY,
        rider_id TEXT,
        indirizzo TEXT NOT NULL,
        latitudine REAL,
        longitudine REAL,
        nome_cliente TEXT,
        telefono_cliente TEXT,
        orario_consegna DATETIME,
        stato TEXT DEFAULT 'assegnato',
        creato_il DATETIME DEFAULT CURRENT_TIMESTAMP,
        completato_il DATETIME,
        FOREIGN KEY (rider_id) REFERENCES rider(id)
      )
    `);

    // Tabella tracking GPS
    await run(`
      CREATE TABLE IF NOT EXISTS tracciamento_gps (
        id TEXT PRIMARY KEY,
        rider_id TEXT NOT NULL,
        ordine_id TEXT,
        latitudine REAL NOT NULL,
        longitudine REAL NOT NULL,
        timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (rider_id) REFERENCES rider(id),
        FOREIGN KEY (ordine_id) REFERENCES ordini(id)
      )
    `);

    // Tabella consegne (storico)
    await run(`
      CREATE TABLE IF NOT EXISTS consegne (
        id TEXT PRIMARY KEY,
        ordine_id TEXT NOT NULL,
        rider_id TEXT NOT NULL,
        data_consegna DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (ordine_id) REFERENCES ordini(id),
        FOREIGN KEY (rider_id) REFERENCES rider(id)
      )
    `);

    console.log('✓ Database inizializzato');
  } catch (err) {
    console.error('Errore inizializzazione database:', err);
  }
}

module.exports = {
  db,
  run,
  get,
  all,
  initDatabase
};
