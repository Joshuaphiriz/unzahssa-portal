const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const bcrypt = require('bcryptjs');

function requireAdmin(req, res, next) {
    if (!req.session.admin) {
        return res.status(401).json({ error: 'Unauthorized: Admin session required' });
    }
    next();
}

// Multer storage config for Logo Uploads
const logoStorage = multer.diskStorage({
    destination: (req, file, cb) => {
        const dest = path.join(__dirname, '..', 'public', 'assets');
        if (!fs.existsSync(dest)) fs.mkdirSync(dest, { recursive: true });
        cb(null, dest);
    },
    filename: (req, file, cb) => {
        // Save as logo.png or original name
        cb(null, 'logo.png');
    }
});

const uploadLogo = multer({
    storage: logoStorage,
    fileFilter: (req, file, cb) => {
        const allowedTypes = ['.png', '.jpg', '.jpeg'];
        const ext = path.extname(file.originalname).toLowerCase();
        if (allowedTypes.includes(ext)) {
            cb(null, true);
        } else {
            cb(new Error('Only PNG, JPG, or JPEG are allowed for the logo.'));
        }
    }
});

// GET public settings (no auth required)
router.get('/public', (req, res) => {
    const db = req.app.locals.db;
    try {
        const rows = db.prepare('SELECT * FROM settings').all();
        const settings = {};
        for (const row of rows) {
            // Exclude private credentials/blocked lists if any
            if (row.key !== 'blocked_words') {
                settings[row.key] = row.value;
            }
        }
        res.json({ success: true, settings });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Database error' });
    }
});

// GET all settings (Admin only)
router.get('/', requireAdmin, (req, res) => {
    const db = req.app.locals.db;
    try {
        const rows = db.prepare('SELECT * FROM settings').all();
        const settings = {};
        for (const row of rows) {
            settings[row.key] = row.value;
        }
        res.json({ success: true, settings });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Database error' });
    }
});

// PUT update settings (Admin only)
router.put('/', requireAdmin, (req, res) => {
    const db = req.app.locals.db;
    const updates = req.body;

    try {
        db.transaction(() => {
            const updateStmt = db.prepare('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)');
            for (const [key, value] of Object.entries(updates)) {
                updateStmt.run(key, String(value));
            }
            // Log setting change in audit log
            db.prepare(`
                INSERT INTO audit_logs (user_type, user_id, user_name, action, details)
                VALUES ('admin', ?, ?, 'Update Settings', 'Portal configuration updated')
            `).run(req.session.admin.id, req.session.admin.full_name);
        })();

        res.json({ success: true, message: 'Settings updated successfully' });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Database error' });
    }
});

// POST upload logo (Admin only)
router.post('/logo', requireAdmin, (req, res) => {
    const db = req.app.locals.db;

    uploadLogo.single('logo')(req, res, (err) => {
        if (err) {
            return res.status(400).json({ error: err.message });
        }
        if (!req.file) {
            return res.status(400).json({ error: 'No logo file provided' });
        }

        try {
            // Update settings table with logo path
            const logoUrl = '/assets/logo.png';
            db.prepare("INSERT OR REPLACE INTO settings (key, value) VALUES ('logo_path', ?)").run(logoUrl);

            db.prepare(`
                INSERT INTO audit_logs (user_type, user_id, user_name, action, details)
                VALUES ('admin', ?, ?, 'Upload Logo', 'Logo updated on letterhead & portal')
            `).run(req.session.admin.id, req.session.admin.full_name);

            res.json({ success: true, logo_path: logoUrl, message: 'Logo updated successfully' });
        } catch (dbErr) {
            console.error(dbErr);
            res.status(500).json({ error: 'Database error saving logo path' });
        }
    });
});

// GET admin accounts (Admin only)
router.get('/admins', requireAdmin, (req, res) => {
    const db = req.app.locals.db;
    try {
        const admins = db.prepare('SELECT id, username, full_name, role, created_at, last_login FROM admins').all();
        res.json({ success: true, admins });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Database error' });
    }
});

// POST create admin account (Admin only)
router.post('/admins', requireAdmin, (req, res) => {
    const db = req.app.locals.db;
    const { username, password, full_name, role = 'admin' } = req.body;

    if (!username || !password || !full_name) {
        return res.status(400).json({ error: 'Required fields are missing' });
    }

    try {
        const existing = db.prepare('SELECT id FROM admins WHERE username = ?').get(username);
        if (existing) {
            return res.status(400).json({ error: 'Admin username already exists' });
        }

        const hash = bcrypt.hashSync(password, 10);
        db.prepare(`
            INSERT INTO admins (username, password_hash, full_name, role)
            VALUES (?, ?, ?, ?)
        `).run(username, hash, full_name, role);

        db.prepare(`
            INSERT INTO audit_logs (user_type, user_id, user_name, action, details)
            VALUES ('admin', ?, ?, 'Create Admin', ?)
        `).run(req.session.admin.id, req.session.admin.full_name, `Created new admin account: ${username}`);

        res.status(201).json({ success: true, message: 'Admin account created successfully' });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Database error' });
    }
});

// DELETE admin account (Admin only)
router.delete('/admins/:id', requireAdmin, (req, res) => {
    const db = req.app.locals.db;
    const { id } = req.params;

    if (parseInt(id) === req.session.admin.id) {
        return res.status(400).json({ error: 'You cannot delete your own admin account' });
    }

    try {
        db.prepare('DELETE FROM admins WHERE id = ?').run(id);

        db.prepare(`
            INSERT INTO audit_logs (user_type, user_id, user_name, action, details)
            VALUES ('admin', ?, ?, 'Delete Admin', ?)
        `).run(req.session.admin.id, req.session.admin.full_name, `Deleted admin account ID: ${id}`);

        res.json({ success: true, message: 'Admin account deleted successfully' });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Database error' });
    }
});

module.exports = router;
