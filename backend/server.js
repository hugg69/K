const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const sqlite3 = require('sqlite3').verbose();
const cron = require('node-cron');
const axios = require('axios');

const app = express();
const PORT = process.env.PORT || 5000;
const JWT_SECRET = 'your-secret-key'; // In production, use environment variable

app.use(cors());
app.use(bodyParser.json());

// Database setup
const db = new sqlite3.Database('./uptime.db', (err) => {
  if (err) {
    console.error(err.message);
  }
  console.log('Connected to the SQLite database.');
});

// Create tables
db.serialize(() => {
  db.run(`CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE,
    password TEXT
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS monitors (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT,
    url TEXT,
    interval INTEGER,
    status TEXT DEFAULT 'unknown',
    response_time INTEGER DEFAULT 0,
    last_check DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  // Create default admin user
  const hashedPassword = bcrypt.hashSync('admin123', 8);
  db.run(`INSERT OR IGNORE INTO users (username, password) VALUES (?, ?)`, ['admin', hashedPassword]);
});

// Middleware to verify JWT
const verifyToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  if (!authHeader) return res.status(403).send({ auth: false, message: 'No token provided.' });

  // Handle both "Bearer token" and just "token" formats
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : authHeader;

  jwt.verify(token, JWT_SECRET, (err, decoded) => {
    if (err) return res.status(500).send({ auth: false, message: 'Failed to authenticate token.' });
    req.userId = decoded.id;
    next();
  });
};

// Auth routes
app.post('/api/auth/login', (req, res) => {
  const { username, password } = req.body;
  db.get(`SELECT * FROM users WHERE username = ?`, [username], (err, user) => {
    if (err) return res.status(500).send('Server error');
    if (!user) return res.status(404).send('User not found');

    const passwordIsValid = bcrypt.compareSync(password, user.password);
    if (!passwordIsValid) return res.status(401).send({ auth: false, token: null });

    const token = jwt.sign({ id: user.id }, JWT_SECRET, { expiresIn: 86400 }); // 24 hours
    res.status(200).send({ auth: true, token: token });
  });
});

// Monitor routes
app.get('/api/monitors', verifyToken, (req, res) => {
  db.all(`SELECT * FROM monitors`, [], (err, rows) => {
    if (err) return res.status(500).send('Server error');
    res.json(rows);
  });
});

app.post('/api/monitors', verifyToken, (req, res) => {
  const { name, url, interval } = req.body;
  db.run(`INSERT INTO monitors (name, url, interval) VALUES (?, ?, ?)`, [name, url, interval], function(err) {
    if (err) return res.status(500).send('Server error');
    // Schedule monitoring for the new monitor
    const newMonitor = { id: this.lastID, name, url, interval };
    cron.schedule(`*/${interval} * * * *`, () => {
      checkMonitor(newMonitor);
    });
    res.json({ id: this.lastID });
  });
});

app.put('/api/monitors/:id', verifyToken, (req, res) => {
  const { name, url, interval } = req.body;
  db.run(`UPDATE monitors SET name = ?, url = ?, interval = ? WHERE id = ?`, [name, url, interval, req.params.id], (err) => {
    if (err) return res.status(500).send('Server error');
    res.json({ message: 'Monitor updated' });
  });
});

app.delete('/api/monitors/:id', verifyToken, (req, res) => {
  db.run(`DELETE FROM monitors WHERE id = ?`, [req.params.id], (err) => {
    if (err) return res.status(500).send('Server error');
    res.json({ message: 'Monitor deleted' });
  });
});

// Manual check endpoint
app.post('/api/monitors/check', verifyToken, (req, res) => {
  db.all(`SELECT * FROM monitors`, [], (err, monitors) => {
    if (err) return res.status(500).send('Server error');
    monitors.forEach(monitor => {
      checkMonitor(monitor);
    });
    res.json({ message: 'Check initiated for all monitors' });
  });
});

// Function to check monitor
const checkMonitor = (monitor) => {
  const start = Date.now();
  axios.get(monitor.url, { timeout: 10000 })
    .then(response => {
      const responseTime = Date.now() - start;
      db.run(`UPDATE monitors SET status = 'up', response_time = ?, last_check = CURRENT_TIMESTAMP WHERE id = ?`, [responseTime, monitor.id]);
    })
    .catch(error => {
      db.run(`UPDATE monitors SET status = 'down', response_time = 0, last_check = CURRENT_TIMESTAMP WHERE id = ?`, [monitor.id]);
    });
};

// Background monitoring
const startMonitoring = () => {
  db.all(`SELECT * FROM monitors`, [], (err, monitors) => {
    if (err) return;
    monitors.forEach(monitor => {
      // Check immediately
      checkMonitor(monitor);
      // Schedule recurring checks
      cron.schedule(`*/${monitor.interval} * * * *`, () => {
        checkMonitor(monitor);
      });
    });
  });
};

startMonitoring();

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});