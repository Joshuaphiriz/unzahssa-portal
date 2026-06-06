const express = require('express');
const router = express.Router();

function requireStudentOrAdmin(req, res, next) {
    if (!req.session.student && !req.session.admin) {
        return res.status(401).json({ error: 'Unauthorized session' });
    }
    next();
}

function requireStudent(req, res, next) {
    if (!req.session.student) {
        return res.status(401).json({ error: 'Student session required' });
    }
    next();
}

// Word filter helper
function filterContent(db, text) {
    try {
        const setting = db.prepare("SELECT value FROM settings WHERE key = 'blocked_words'").get();
        if (!setting || !setting.value) return text;
        const words = setting.value.split(',').map(w => w.trim().toLowerCase()).filter(Boolean);
        let filtered = text;
        for (const word of words) {
            const regex = new RegExp(`\\b${word}\\b`, 'gi');
            filtered = filtered.replace(regex, '***');
        }
        return filtered;
    } catch (e) {
        return text;
    }
}

// Get all forum posts
router.get('/', requireStudentOrAdmin, (req, res) => {
    const db = req.app.locals.db;
    try {
        const posts = db.prepare(`
            SELECT p.*, s.full_name as student_name, s.student_number,
                   (SELECT COUNT(*) FROM forum_replies r WHERE r.post_id = p.id AND r.is_deleted = 0) as reply_count
            FROM forum_posts p
            LEFT JOIN students s ON p.student_id = s.id
            WHERE p.is_deleted = 0
            ORDER BY p.created_at DESC
        `).all();
        res.json({ success: true, posts });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Database error' });
    }
});

// Get single post with replies
router.get('/:id', requireStudentOrAdmin, (req, res) => {
    const db = req.app.locals.db;
    const { id } = req.params;

    try {
        const post = db.prepare(`
            SELECT p.*, s.full_name as student_name, s.student_number
            FROM forum_posts p
            LEFT JOIN students s ON p.student_id = s.id
            WHERE p.id = ? AND p.is_deleted = 0
        `).get(id);

        if (!post) {
            return res.status(404).json({ error: 'Post not found' });
        }

        const replies = db.prepare(`
            SELECT r.*, s.full_name as student_name, s.student_number
            FROM forum_replies r
            LEFT JOIN students s ON r.student_id = s.id
            WHERE r.post_id = ? AND r.is_deleted = 0
            ORDER BY r.created_at ASC
        `).all(id);

        res.json({ success: true, post, replies });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Database error' });
    }
});

// Create post (Student only)
router.post('/', requireStudent, (req, res) => {
    const db = req.app.locals.db;
    const { title, content } = req.body;
    const studentId = req.session.student.id;

    if (!title || !content) {
        return res.status(400).json({ error: 'Title and content are required' });
    }

    try {
        const filteredTitle = filterContent(db, title);
        const filteredContent = filterContent(db, content);

        db.prepare(`
            INSERT INTO forum_posts (student_id, title, content)
            VALUES (?, ?, ?)
        `).run(studentId, filteredTitle, filteredContent);

        res.status(201).json({ success: true, message: 'Post created successfully' });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Database error' });
    }
});

// Reply to post (Student only)
router.post('/:id/reply', requireStudent, (req, res) => {
    const db = req.app.locals.db;
    const { id } = req.params;
    const { content } = req.body;
    const studentId = req.session.student.id;

    if (!content) {
        return res.status(400).json({ error: 'Reply content is required' });
    }

    try {
        const filteredContent = filterContent(db, content);

        db.prepare(`
            INSERT INTO forum_replies (post_id, student_id, content)
            VALUES (?, ?, ?)
        `).run(id, studentId, filteredContent);

        res.status(201).json({ success: true, message: 'Reply posted successfully' });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Database error' });
    }
});

// Delete post (Admin or Author)
router.delete('/:id', requireStudentOrAdmin, (req, res) => {
    const db = req.app.locals.db;
    const { id } = req.params;

    try {
        const post = db.prepare('SELECT student_id FROM forum_posts WHERE id = ?').get(id);
        if (!post) {
            return res.status(404).json({ error: 'Post not found' });
        }

        // Check permission
        const isAdmin = !!req.session.admin;
        const isAuthor = req.session.student && req.session.student.id === post.student_id;

        if (!isAdmin && !isAuthor) {
            return res.status(403).json({ error: 'Unauthorized to delete this post' });
        }

        db.prepare('UPDATE forum_posts SET is_deleted = 1 WHERE id = ?').run(id);
        res.json({ success: true, message: 'Post deleted successfully' });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Database error' });
    }
});

module.exports = router;
