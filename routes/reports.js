const express = require('express');
const router = express.Router();

function requireAdmin(req, res, next) {
    if (!req.session.admin) {
        return res.status(401).json({ error: 'Unauthorized: Admin session required' });
    }
    next();
}

// Get overview counts
router.get('/overview', requireAdmin, (req, res) => {
    const db = req.app.locals.db;
    try {
        const totalStudents = db.prepare('SELECT COUNT(*) as count FROM students').get().count;
        const activeMembers = db.prepare("SELECT COUNT(*) as count FROM students WHERE affiliation_status = 'Affiliated Member'").get().count;
        const pendingPayments = db.prepare("SELECT COUNT(*) as count FROM affiliations WHERE status = 'pending'").get().count;
        const openQueries = db.prepare("SELECT COUNT(*) as count FROM academic_queries WHERE status != 'closed'").get().count;
        const totalPostings = db.prepare('SELECT COUNT(*) as count FROM forum_posts WHERE is_deleted = 0').get().count;

        res.json({
            success: true,
            totalStudents,
            activeMembers,
            pendingPayments,
            openQueries,
            totalPostings
        });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Database error' });
    }
});

// Get counts by academic programme
router.get('/by-programme', requireAdmin, (req, res) => {
    const db = req.app.locals.db;
    try {
        const rows = db.prepare(`
            SELECT academic_programme, COUNT(*) as count 
            FROM students 
            GROUP BY academic_programme 
            ORDER BY count DESC
        `).all();
        res.json({ success: true, data: rows });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Database error' });
    }
});

// Get counts by year of study
router.get('/by-year', requireAdmin, (req, res) => {
    const db = req.app.locals.db;
    try {
        const rows = db.prepare(`
            SELECT year_of_study, COUNT(*) as count 
            FROM students 
            GROUP BY year_of_study 
            ORDER BY year_of_study ASC
        `).all();
        res.json({ success: true, data: rows });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Database error' });
    }
});

// Get registrations over time (last 6 months)
router.get('/registrations-over-time', requireAdmin, (req, res) => {
    const db = req.app.locals.db;
    try {
        // Simple monthly aggregation
        const rows = db.prepare(`
            SELECT strftime('%Y-%m', created_at) as month, COUNT(*) as count
            FROM students
            GROUP BY month
            ORDER BY month ASC
            LIMIT 12
        `).all();
        res.json({ success: true, data: rows });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Database error' });
    }
});

// Get affiliations summary (active/pending/non-affiliated/etc.)
router.get('/affiliations-summary', requireAdmin, (req, res) => {
    const db = req.app.locals.db;
    try {
        const rows = db.prepare(`
            SELECT affiliation_status, COUNT(*) as count
            FROM students
            GROUP BY affiliation_status
        `).all();
        res.json({ success: true, data: rows });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Database error' });
    }
});

// Get top target organizations
router.get('/organizations', requireAdmin, (req, res) => {
    const db = req.app.locals.db;
    try {
        const rows = db.prepare(`
            SELECT name, COUNT(*) as count
            FROM target_organizations
            GROUP BY name
            ORDER BY count DESC
            LIMIT 10
        `).all();
        res.json({ success: true, data: rows });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Database error' });
    }
});

// Get document upload completion summary
router.get('/documents-summary', requireAdmin, (req, res) => {
    const db = req.app.locals.db;
    try {
        const rows = db.prepare(`
            SELECT doc_type, COUNT(*) as count
            FROM documents
            GROUP BY doc_type
        `).all();
        res.json({ success: true, data: rows });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Database error' });
    }
});

// Get queries status summary
router.get('/queries-summary', requireAdmin, (req, res) => {
    const db = req.app.locals.db;
    try {
        const rows = db.prepare(`
            SELECT status, COUNT(*) as count
            FROM academic_queries
            GROUP BY status
        `).all();
        res.json({ success: true, data: rows });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Database error' });
    }
});

// Get revenue collected over time
router.get('/revenue', requireAdmin, (req, res) => {
    const db = req.app.locals.db;
    try {
        const rows = db.prepare(`
            SELECT strftime('%Y-%m', verified_at) as month, SUM(amount) as total
            FROM affiliations
            WHERE status = 'approved' AND verified_at IS NOT NULL
            GROUP BY month
            ORDER BY month ASC
        `).all();
        res.json({ success: true, data: rows });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Database error' });
    }
});

module.exports = router;
