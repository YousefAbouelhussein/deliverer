# 🚗 Deliverer - Sistema di Gestione Rider e Tracciamento GPS

Web app completa per ristoranti/pizzerie per gestire rider, ordini e tracciamento GPS in tempo reale.

## 🎯 Funzionalità

✅ **Dashboard Admin**
- Visualizzazione lista rider e loro stato
- Creazione nuovi rider con username/password
- Creazione ordini e assegnazione a rider
- Lista ordini con stati (assegnato, in consegna, consegnato)

✅ **App Rider**
- Accesso con credenziali (restano loggati)
- Mappa con posizione attuale
- Rotta verso casa del cliente
- Tracciamento GPS ogni 5 secondi
- Geofencing automatico (30 secondi fermo = consegnato)
- Lista ordini con stati
- Pulsante "Consegna" per segnare manuale

✅ **Tecnologie Gratuite**
- Frontend: React + Leaflet + OpenStreetMap (gratis)
- Backend: Node.js + Express + SQLite (gratis)
- WebSocket per aggiornamenti tempo reale
- Storico GPS salvato nel database

## 🚀 Installazione

### Requisiti
- Node.js 14+ ([download](https://nodejs.org/))
- Un terminale (cmd, PowerShell, bash, ecc)

### 1️⃣ Clona il repo
```bash
git clone <repository>
cd deliverer
```

### 2️⃣ Installa Backend
```bash
cd backend
npm install
```

### 3️⃣ Installa Frontend
```bash
cd ../frontend
npm install
```

## ▶️ Avvio

### Terminal 1 - Backend (porta 3001)
```bash
cd backend
npm start
```
Vedrai: ✓ Database inizializzato e ✓ Server avviato su http://localhost:3001

### Terminal 2 - Frontend (porta 3000)
```bash
cd frontend
npm start
```
Si aprirà automaticamente il browser su http://localhost:3000

## 🔐 Account di Test

**Admin:**
- Username: `admin`
- Password: `admin123`

**Rider:**
- Username: `rider1`
- Password: `password123`

## 📖 Come Usare

### Per l'Admin:
1. Accedi con credenziali admin
2. Vai su "Crea Rider" per creare nuovi rider
3. Vai su "Ordini" per creare nuove consegne
4. Seleziona un rider e inserisci l'indirizzo del cliente
5. Dashboard mostra in tempo reale la posizione del rider

### Per il Rider:
1. Accedi con le credenziali assegnate
2. Attendi gli ordini assegnati (appariranno automaticamente)
3. Clicca su un ordine per iniziare la consegna
4. La mappa mostra la rotta verso il cliente
5. Quando arrivi (30 secondi fermo a destinazione), l'ordine si segna automaticamente come consegnato
6. Oppure clicca manualmente "✓ Consegnato"

## 🗺️ Note GPS

- **Mobile**: Assicurati che il GPS sia abilitato nel browser
- **Desktop**: Verrà chiesto di selezionare una posizione fittizia
- Gli aggiornamenti avvengono ogni 5 secondi
- Lo storico è salvato nel database

## 📊 Database

Il database SQLite (`backend/deliverer.db`) viene creato automaticamente al primo avvio con le tabelle:
- `utenti` - admin e rider
- `rider` - info rider
- `ordini` - ordini e consegne
- `tracciamento_gps` - storico posizioni
- `consegne` - storico consegne

## 🌐 Hosting Online (Gratuito)

Per usare online gratuitamente:

### Opzione 1: Railway.app
```bash
git init
git add .
git commit -m "Initial commit"
git remote add origin https://github.com/USERNAME/deliverer.git
git push -u origin main
```

### Opzione 2: Render.com
Simile a Railway, crea account, connetti il repo GitHub

## 📱 Mobile

L'app è **responsive** - funziona perfettamente su smartphone:
1. Accedi da browser mobile
2. Il GPS funzionerà nativamente
3. Layout ottimizzato per schermi piccoli

## 🛠️ Troubleshooting

**Errore "Can't find module"**: Assicurati di aver fatto `npm install` nei due folder

**WebSocket non funziona**: Controlla firewall/proxy che bloccano WebSocket (porta 3001)

**GPS non funziona**:
- Su desktop: il browser chiederà il permesso
- Su mobile: abilita i servizi di localizzazione

**Database corrotto**: Elimina `backend/deliverer.db` e riavvia

## 📝 API REST

Tutte le API sono disponibili su `http://localhost:3001/api/`:

**Login**
- `POST /login` - Autenticazione

**Admin**
- `POST /admin/crea-rider` - Crea rider
- `GET /admin/rider` - Lista rider
- `POST /admin/crea-ordine` - Crea ordine
- `GET /admin/ordini` - Lista ordini

**Rider**
- `GET /rider/:rider_id/ordini` - Ordini assegnati
- `POST /rider/ordine-in-consegna` - Segna in consegna
- `POST /rider/arrivato` - Consegna manuale
- `GET /rider/:rider_id/storico-gps` - Storico GPS

## 📡 WebSocket

Connessione WebSocket su `ws://localhost:3001`:
- Registrazione: `{ type: 'register_rider', rider_id }`
- Aggiornamento GPS: `{ type: 'gps_update', rider_id, ordine_id, latitudine, longitudine }`

## 📄 Licenza

MIT - Uso libero

---

**Fatto con ❤️ per gestire le consegne!**

Se hai domande o bug: apri un issue su GitHub
