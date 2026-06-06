const express = require('express');
const router = express.Router();
const { generateLetterPDF } = require('../utils/pdf-generator');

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

// Get all generated letters for a student
router.get('/:studentId', requireStudentOrAdmin, (req, res) => {
    const db = req.app.locals.db;
    const { studentId } = req.params;

    if (req.session.student && req.session.student.id != studentId) {
        return res.status(403).json({ error: 'Unauthorized' });
    }

    try {
        const letters = db.prepare('SELECT id, organization, position, created_at FROM application_letters WHERE student_id = ?').all(studentId);
        res.json({ success: true, letters });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Database error' });
    }
});

// Generate and save application letter (Student only)
router.post('/', requireStudent, (req, res) => {
    const db = req.app.locals.db;
    const studentId = req.session.student.id;
    const { organization, position, letter_content } = req.body;

    if (!organization || !letter_content) {
        return res.status(400).json({ error: 'Organization and letter content are required' });
    }

    try {
        const result = db.prepare(`
            INSERT INTO application_letters (student_id, organization, position, letter_content)
            VALUES (?, ?, ?, ?)
        `).run(studentId, organization, position || 'Internship Position', letter_content);

        res.status(201).json({ success: true, letterId: result.lastInsertRowid, message: 'Letter generated and saved' });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Database error' });
    }
});

// Download letter PDF
router.get('/download/:id/pdf', requireStudentOrAdmin, (req, res) => {
    const db = req.app.locals.db;
    const { id } = req.params;

    try {
        const letter = db.prepare('SELECT * FROM application_letters WHERE id = ?').get(id);
        if (!letter) {
            return res.status(404).json({ error: 'Letter not found' });
        }

        if (req.session.student && req.session.student.id != letter.student_id) {
            return res.status(403).json({ error: 'Unauthorized to download this letter' });
        }

        const student = db.prepare('SELECT * FROM students WHERE id = ?').get(letter.student_id);
        if (!student) {
            return res.status(404).json({ error: 'Student not found' });
        }

        generateLetterPDF(letter, student, res);
    } catch (err) {
        console.error(err);
        if (!res.headersSent) {
            res.status(500).json({ error: 'Failed to generate PDF' });
        }
    }
});

module.exports = router;
