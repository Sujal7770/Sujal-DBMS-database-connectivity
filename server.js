require('dotenv').config();
const express = require('express');
const path = require('path');
const mysql = require('mysql2/promise');

const app = express();
const PORT = process.env.PORT || 5000;
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

let db = null;
let dbError = null;

// Connection settings. Use DATABASE_URL on hosted platforms, or the DB_* variables locally.
function connectionOptions() {
  if (process.env.DATABASE_URL) {
    return { uri: process.env.DATABASE_URL, ssl: process.env.DB_SSL === 'true' ? { rejectUnauthorized: false } : undefined };
  }
  return {
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'patient_management',
    ssl: process.env.DB_SSL === 'true' ? { rejectUnauthorized: false } : undefined
  };
}

async function initDatabase() {
  // Locally, create the database if it does not exist yet.
  if (!process.env.DATABASE_URL) {
    const name = process.env.DB_NAME || 'patient_management';
    if (!/^[a-zA-Z0-9_]+$/.test(name)) throw new Error('DB_NAME may contain only letters, numbers and underscores.');
    const { database, ...serverOnly } = connectionOptions();
    const admin = await mysql.createConnection(serverOnly);
    await admin.query(`CREATE DATABASE IF NOT EXISTS \`${name}\``);
    await admin.end();
  }
  db = mysql.createPool({ ...connectionOptions(), waitForConnections: true, connectionLimit: 5 });
  await db.query(`CREATE TABLE IF NOT EXISTS patients (
    id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(150) NOT NULL,
    date_of_birth DATE NULL,
    gender VARCHAR(30) NULL,
    phone VARCHAR(40) NULL,
    email VARCHAR(255) NULL,
    address VARCHAR(500) NULL,
    blood_group VARCHAR(10) NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`);
}

// Blocks API calls with a clear message if the database is not connected.
function requireDb(req, res, next) {
  if (!db) return res.status(503).json({ message: `Database not connected: ${dbError || 'starting up'}` });
  next();
}

app.get('/api/health', (req, res) => {
  res.status(db ? 200 : 503).json({ status: db ? 'ok' : 'error', database: db ? 'connected' : dbError });
});

app.get('/api/patients', requireDb, async (req, res, next) => {
  try {
    const [rows] = await db.query(`SELECT id, name,
        DATE_FORMAT(date_of_birth, '%Y-%m-%d') AS dateOfBirth,
        gender, phone, email, address,
        blood_group AS bloodGroup, created_at AS createdAt
      FROM patients ORDER BY id DESC`);
    res.json(rows);
  } catch (error) { next(error); }
});

app.post('/api/patients', requireDb, async (req, res, next) => {
  try {
    const b = req.body || {};
    const clean = value => (typeof value === 'string' && value.trim() !== '' ? value.trim() : null);
    const name = clean(b.name);
    if (!name) return res.status(400).json({ message: 'Full name is required.' });
    const [result] = await db.execute(
      'INSERT INTO patients (name, date_of_birth, gender, phone, email, address, blood_group) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [name, clean(b.dateOfBirth), clean(b.gender), clean(b.phone), clean(b.email), clean(b.address), clean(b.bloodGroup)]
    );
    res.status(201).json({ id: result.insertId, message: 'Patient saved.' });
  } catch (error) { next(error); }
});

app.delete('/api/patients/:id', requireDb, async (req, res, next) => {
  try {
    const [result] = await db.execute('DELETE FROM patients WHERE id = ?', [req.params.id]);
    if (!result.affectedRows) return res.status(404).json({ message: 'Patient not found.' });
    res.status(204).end();
  } catch (error) { next(error); }
});

// Any non-API route returns the page.
app.get('*', (req, res) => res.sendFile(path.join(__dirname, 'public', 'index.html')));

// Error handler: always returns JSON so the page can show the message.
app.use((error, req, res, next) => {
  console.error(error);
  res.status(500).json({ message: `Database error: ${error.code || error.message}` });
});

(async () => {
  try {
    await initDatabase();
    console.log('Database connected and table ready.');
  } catch (error) {
    dbError = error.message;
    console.error('Database connection failed:', error.message);
  }
  // Start the server even if the database failed, so /api/health explains the problem.
  app.listen(PORT, '0.0.0.0', () => console.log(`Patient Management running on port ${PORT}`));
})();
