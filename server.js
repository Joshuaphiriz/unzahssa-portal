const express = require('express');
const session = require('express-session');
const path = require('path');
const fs = require('fs');
const Database = require('better-sqlite3');
const { initializeDatabase } = require('./db/init');

const app = express();
const PORT = process.env.PORT || 3000;

// Ensure data and upload directories exist
const dataDir = path.join(__dirname, 'data');
const uploadsDir = path.join(__dirname, 'uploads');
const logoDir = path.join(__dirname, 'public', 'assets');
if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });
if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });
if (!fs.existsSync(logoDir)) fs.mkdirSync(logoDir, { recursive: true });

// Initialize database
const db = new Database(path.join(dataDir, 'portal.db'));
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');
initializeDatabase(db);

// Make db accessible to routes
app.locals.db = db;

// Middleware
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use(session({
    secret: process.env.SESSION_SECRET || 'unzahssa-portal-secret-2026',
    resave: false,
    saveUninitialized: false,
    cookie: {
        secure: false,
        maxAge: 24 * 60 * 60 * 1000 // 24 hours
    }
}));

// Serve static files
app.use(express.static(path.join(__dirname, 'public')));
app.use('/uploads', express.static(uploadsDir));

// API Routes
app.use('/api/auth', require('./routes/auth'));
app.use('/api/students', require('./routes/students'));
app.use('/api/news', require('./routes/news'));
app.use('/api/forum', require('./routes/forum'));
app.use('/api/affiliations', require('./routes/affiliations'));
app.use('/api/queries', require('./routes/queries'));
app.use('/api/cv', require('./routes/cv'));
app.use('/api/letters', require('./routes/letters'));
app.use('/api/documents', require('./routes/documents'));
app.use('/api/reports', require('./routes/reports'));
app.use('/api/settings', require('./routes/settings'));
app.use('/api/audit', require('./routes/audit'));

// SPA fallback — serve index.html for unmatched routes
app.get('*', (req, res) => {
    // Don't redirect API calls
    if (req.path.startsWith('/api/')) {
        return res.status(404).json({ error: 'Endpoint not found' });
    }
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Error handling middleware
app.use((err, req, res, next) => {
    console.error('Server error:', err);
    res.status(500).json({ error: 'Internal server error' });
});

// Start server
app.listen(PORT, '0.0.0.0', () => {
    console.log(`
╔══════════════════════════════════════════════════════╗
║          UNZAHSSA Student Union Portal               ║
║══════════════════════════════════════════════════════║
║                                                      ║
║   Portal running at:                                 ║
║   → Local:   http://localhost:${PORT}                    ║
║   → Network: http://YOUR_IP:${PORT}                     ║
║                                                      ║
║   Admin Login:                                       ║
║   → Username: admin                                  ║
║   → Password: UNZAHSSA2026                           ║
║                                                      ║
║   Share the Network URL with students!               ║
╚══════════════════════════════════════════════════════╝
    `);
});

// Graceful shutdown
process.on('SIGINT', () => {
    db.close();
    process.exit(0);
});
process.on('SIGTERM', () => {
    db.close();
    process.exit(0);
});
