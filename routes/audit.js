const express = require('express');
const router = express.Router();

function requireAdmin(req, res, next) {
    if (!req.session.admin) {
        return res.status(401).json({ error: 'Unauthorized: Admin session required' });
    }
    next();
}

// GET all audit logs (Admin only)
router.get('/', requireAdmin, (req, res) => {
    const db = req.app.locals.db;
    const { action = '', user = '', from = '', to = '' } = req.query;

    try {
        let query = 'SELECT * FROM audit_logs WHERE 1=1';
        const params = [];

        if (action) {
            query += ' AND action LIKE ?';
            params.push(`%${action}%`);
        }

        if (user) {
            query += ' AND (user_name LIKE ? OR user_type = ?)';
            params.push(`%${user}%`, user);
        }

        if (from) {
            query += ' AND created_at >= ?';
            params.push(from);
        }

        if (to) {
            // Append end of day time
            query += ' AND created_at <= ?';
            params.push(`${to} 23:59:59`);
        }

        query += ' ORDER BY created_at DESC LIMIT 500';

        const logs = db.prepare(query).all(...params);
        res.json({ success: true, logs });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Database error' });
    }
});

module.exports = router;
