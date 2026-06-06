const express = require('express');
const router = express.Router();
const { generateCVPDF } = require('../utils/pdf-generator');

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

// Get CV data
router.get('/:studentId', requireStudentOrAdmin, (req, res) => {
    const db = req.app.locals.db;
    const { studentId } = req.params;

    // Check permission if student
    if (req.session.student && req.session.student.id != studentId) {
        return res.status(403).json({ error: 'Unauthorized to view this CV' });
    }

    try {
        const cv = db.prepare('SELECT * FROM cv_data WHERE student_id = ?').get(studentId);
        if (!cv) {
            return res.json({ success: true, cv: null });
        }
        res.json({ success: true, cv });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Database error' });
    }
});

// Save or update CV data (Student only)
router.post('/', requireStudent, (req, res) => {
    const db = req.app.locals.db;
    const studentId = req.session.student.id;
    const { objective, education, work_experience, skills, achievements, referees } = req.body;

    try {
        const existing = db.prepare('SELECT id FROM cv_data WHERE student_id = ?').get(studentId);

        if (existing) {
            db.prepare(`
                UPDATE cv_data
                SET objective = ?, education = ?, work_experience = ?, skills = ?, achievements = ?, referees = ?, updated_at = CURRENT_TIMESTAMP
                WHERE student_id = ?
            `).run(objective, education, work_experience, skills, achievements, referees, studentId);
        } else {
            db.prepare(`
                INSERT INTO cv_data (student_id, objective, education, work_experience, skills, achievements, referees)
                VALUES (?, ?, ?, ?, ?, ?, ?)
            `).run(studentId, objective, education, work_experience, skills, achievements, referees);
        }

        res.json({ success: true, message: 'CV saved successfully' });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Database error' });
    }
});

// Download CV as PDF
router.get('/:studentId/pdf', requireStudentOrAdmin, (req, res) => {
    const db = req.app.locals.db;
    const { studentId } = req.params;

    if (req.session.student && req.session.student.id != studentId) {
        return res.status(403).json({ error: 'Unauthorized to download this CV' });
    }

    try {
        const cv = db.prepare('SELECT * FROM cv_data WHERE student_id = ?').get(studentId);
        const student = db.prepare('SELECT * FROM students WHERE id = ?').get(studentId);

        if (!student) {
            return res.status(404).json({ error: 'Student profile not found' });
        }

        const cvData = cv || {
            objective: '',
            education: '[]',
            work_experience: '[]',
            skills: '[]',
            achievements: '',
            referees: '[]'
        };

        generateCVPDF(cvData, student, res);
    } catch (err) {
        console.error(err);
        if (!res.headersSent) {
            res.status(500).json({ error: 'Failed to generate PDF' });
        }
    }
});

module.exports = router;
