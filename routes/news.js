const express = require('express');
const router = express.Router();

function requireAdmin(req, res, next) {
    if (!req.session.admin) {
        return res.status(401).json({ error: 'Unauthorized: Admin session required' });
    }
    next();
}

// Get all announcements
router.get('/', (req, res) => {
    const db = req.app.locals.db;
    try {
        const news = db.prepare(`
            SELECT n.*, a.full_name as author_name
            FROM news n
            LEFT JOIN admins a ON n.author_id = a.id
            ORDER BY n.pinned DESC, n.created_at DESC
        `).all();
        res.json({ success: true, news });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Database error' });
    }
});

// Create announcement
router.post('/', requireAdmin, (req, res) => {
    const db = req.app.locals.db;
    const { title, content, pinned = 0 } = req.body;
    const authorId = req.session.admin.id;

    if (!title || !content) {
        return res.status(400).json({ error: 'Title and content are required' });
    }

    try {
        db.prepare(`
            INSERT INTO news (title, content, author_id, pinned)
            VALUES (?, ?, ?, ?)
        `).run(title, content, authorId, pinned ? 1 : 0);

        res.status(201).json({ success: true, message: 'Announcement created successfully' });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Database error' });
    }
});

// Delete announcement
router.delete('/:id', requireAdmin, (req, res) => {
    const db = req.app.locals.db;
    const { id } = req.params;

    try {
        db.prepare('DELETE FROM news WHERE id = ?').run(id);
        res.json({ success: true, message: 'Announcement deleted successfully' });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Database error' });
    }
});

module.exports = router;
