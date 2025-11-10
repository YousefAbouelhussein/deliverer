const { db, run, initDatabase } = require('./database');
const { v4: uuidv4 } = require('uuid');

async function initTestData() {
  try {
    await initDatabase();

    // Crea admin
    const admin_id = uuidv4();
    await run(
      'INSERT OR IGNORE INTO utenti (id, tipo, username, password, email) VALUES (?, ?, ?, ?, ?)',
      [admin_id, 'admin', 'admin', 'admin123', 'admin@deliverer.app']
    );

    // Crea rider di test
    const rider1_user_id = uuidv4();
    const rider1_id = uuidv4();

    await run(
      'INSERT OR IGNORE INTO utenti (id, tipo, username, password) VALUES (?, ?, ?, ?)',
      [rider1_user_id, 'rider', 'rider1', 'password123']
    );

    await run(
      'INSERT OR IGNORE INTO rider (id, utente_id, nome, telefono, stato) VALUES (?, ?, ?, ?, ?)',
      [rider1_id, rider1_user_id, 'Marco Rossi', '3331234567', 'disponibile']
    );

    console.log('✓ Database inizializzato con dati di test');
    console.log('');
    console.log('Account di test:');
    console.log('  Admin: admin / admin123');
    console.log('  Rider: rider1 / password123');
    console.log('');
    process.exit(0);
  } catch (err) {
    console.error('Errore inizializzazione:', err.message);
    process.exit(1);
  }
}

initTestData();
