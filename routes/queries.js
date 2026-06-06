const express = require('express');
const router = express.Router();

function requireStudent(req, res, next) {
    if (!req.session.student) {
        return res.status(401).json({ error: 'Unauthorized: Student session required' });
    }
    next();
}

function requireAdmin(req, res, next) {
    if (!req.session.admin) {
        return res.status(401).json({ error: 'Unauthorized: Admin session required' });
    }
    next();
}

function requireStudentOrAdmin(req, res, next) {
    if (!req.session.student && !req.session.admin) {
        return res.status(401).json({ error: 'Unauthorized session' });
    }
    next();
}

// Student gets their own academic queries
router.get('/me', requireStudent, (req, res) => {
    const db = req.app.locals.db;
    const studentId = req.session.student.id;

    try {
        const queries = db.prepare(`
            SELECT q.*, 
                   (SELECT COUNT(*) FROM query_responses qr WHERE qr.query_id = q.id) as response_count
            FROM academic_queries q
            WHERE q.student_id = ?
            ORDER BY q.created_at DESC
        `).all(studentId);
        res.json({ success: true, queries });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Database error' });
    }
});

// Student submits an academic query
router.post('/', requireStudent, (req, res) => {
    const db = req.app.locals.db;
    const studentId = req.session.student.id;
    const { subject, category = 'General', message } = req.body;

    if (!subject || !message) {
        return res.status(400).json({ error: 'Subject and message are required' });
    }

    try {
        db.prepare(`
            INSERT INTO academic_queries (student_id, subject, category, message, status)
            VALUES (?, ?, ?, ?, 'pending')
        `).run(studentId, subject, category, message);

        res.status(201).json({ success: true, message: 'Query submitted successfully' });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Database error' });
    }
});

// Admin gets all queries
router.get('/', requireAdmin, (req, res) => {
    const db = req.app.locals.db;
    const { status } = req.query;

    try {
        let query = `
            SELECT q.*, s.full_name as student_name, s.student_number, s.academic_programme
            FROM academic_queries q
            JOIN students s ON q.student_id = s.id
        `;
        const params = [];

        if (status) {
            query += ' WHERE q.status = ?';
            params.push(status);
        }

        query += ' ORDER BY q.created_at DESC';

        const queries = db.prepare(query).all(...params);
        res.json({ success: true, queries });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Database error' });
    }
});

// Get detailed query thread (student or admin)
router.get('/:id', requireStudentOrAdmin, (req, res) => {
    const db = req.app.locals.db;
    const { id } = req.params;

    try {
        const query = db.prepare(`
            SELECT q.*, s.full_name as student_name, s.student_number, s.email, s.phone, s.academic_programme
            FROM academic_queries q
            JOIN students s ON q.student_id = s.id
            WHERE q.id = ?
        `).get(id);

        if (!query) {
            return res.status(404).json({ error: 'Query not found' });
        }

        // Security check for student
        if (req.session.student && req.session.student.id !== query.student_id) {
            return res.status(403).json({ error: 'Unauthorized to view this query' });
        }

        const responses = db.prepare(`
            SELECT qr.*, a.full_name as admin_name
            FROM query_responses qr
            JOIN admins a ON qr.admin_id = a.id
            WHERE qr.query_id = ?
            ORDER BY qr.created_at ASC
        `).all(id);

        res.json({ success: true, query, responses });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Database error' });
    }
});

// Admin responds to query
router.post('/:id/respond', requireAdmin, (req, res) => {
    const db = req.app.locals.db;
    const { id } = req.params;
    const { message } = req.body;
    const adminId = req.session.admin.id;

    if (!message) {
        return res.status(400).json({ error: 'Response message is required' });
    }

    try {
        const query = db.prepare('SELECT id FROM academic_queries WHERE id = ?').get(id);
        if (!query) {
            return res.status(404).json({ error: 'Query not found' });
        }

        db.transaction(() => {
            db.prepare(`
                INSERT INTO query_responses (query_id, admin_id, message)
                VALUES (?, ?, ?)
            `).run(id, adminId, message);

            db.prepare(`
                UPDATE academic_queries
                SET status = 'responded'
                WHERE id = ?
            `).run(id);
        })();

        res.json({ success: true, message: 'Response sent successfully' });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Database error' });
    }
});

// Close query (student or admin)
router.put('/:id/close', requireStudentOrAdmin, (req, res) => {
    const db = req.app.locals.db;
    const { id } = req.params;

    try {
        const query = db.prepare('SELECT student_id FROM academic_queries WHERE id = ?').get(id);
        if (!query) {
            return res.status(404).json({ error: 'Query not found' });
        }

        // Permission check
        if (req.session.student && req.session.student.id !== query.student_id) {
            return res.status(403).json({ error: 'Unauthorized' });
        }

        db.prepare(`
            UPDATE academic_queries
            SET status = 'closed'
            WHERE id = ?
        `).run(id);

        res.json({ success: true, message: 'Query closed successfully' });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Database error' });
    }
});

module.exports = router;
