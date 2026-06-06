const express = require('express');
const router = express.Router();

// Middleware to check admin role
function requireAdmin(req, res, next) {
    if (!req.session.admin) {
        return res.status(401).json({ error: 'Unauthorized: Admin session required' });
    }
    next();
}

// Middleware to check student role
function requireStudent(req, res, next) {
    if (!req.session.student) {
        return res.status(401).json({ error: 'Unauthorized: Student session required' });
    }
    next();
}

// Public lookup for returning student by student number (used in internship wizard)
router.get('/lookup/:studentNumber', (req, res) => {
    const db = req.app.locals.db;
    const { studentNumber } = req.params;

    try {
        const student = db.prepare(`
            SELECT id, full_name, student_number, year_of_study, academic_programme, affiliation_status, affiliation_number, email, phone
            FROM students
            WHERE student_number = ?
        `).get(studentNumber);

        if (!student) {
            return res.status(404).json({ error: 'Student record not found' });
        }

        // Get target institutions for this student
        const targetOrgs = db.prepare('SELECT name FROM target_organizations WHERE student_id = ?').all(student.id);
        student.target_organizations = targetOrgs.map(o => o.name);

        res.json({ success: true, student });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Database error' });
    }
});

// Get current logged-in student profile
router.get('/me', requireStudent, (req, res) => {
    const db = req.app.locals.db;
    const studentId = req.session.student.id;

    try {
        const student = db.prepare(`
            SELECT id, full_name, student_number, year_of_study, academic_programme, affiliation_status, affiliation_number, email, phone
            FROM students
            WHERE id = ?
        `).get(studentId);

        if (!student) {
            return res.status(404).json({ error: 'Student not found' });
        }

        const targetOrgs = db.prepare('SELECT name FROM target_organizations WHERE student_id = ?').all(studentId);
        student.target_organizations = targetOrgs.map(o => o.name);

        res.json({ success: true, student });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Database error' });
    }
});

// Update current logged-in student profile
router.put('/me', requireStudent, (req, res) => {
    const db = req.app.locals.db;
    const studentId = req.session.student.id;
    const { full_name, year_of_study, academic_programme, email, phone, target_organizations } = req.body;

    if (!full_name || !year_of_study || !academic_programme) {
        return res.status(400).json({ error: 'Required fields are missing' });
    }

    try {
        db.prepare(`
            UPDATE students
            SET full_name = ?, year_of_study = ?, academic_programme = ?, email = ?, phone = ?, updated_at = CURRENT_TIMESTAMP
            WHERE id = ?
        `).run(full_name, year_of_study, academic_programme, email, phone, studentId);

        // Update target organizations
        db.prepare('DELETE FROM target_organizations WHERE student_id = ?').run(studentId);
        if (Array.isArray(target_organizations)) {
            const insertOrg = db.prepare('INSERT INTO target_organizations (student_id, name) VALUES (?, ?)');
            for (const org of target_organizations) {
                if (org && org.trim()) {
                    insertOrg.run(studentId, org.trim());
                }
            }
        }

        // Update session info
        req.session.student.full_name = full_name;

        res.json({ success: true, message: 'Profile updated successfully' });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Database error' });
    }
});

// Admin endpoint: List all students (with search, filter, pagination)
router.get('/', requireAdmin, (req, res) => {
    const db = req.app.locals.db;
    const { search = '', year = '', programme = '', affiliation = '' } = req.query;

    try {
        let query = `
            SELECT id, full_name, student_number, year_of_study, academic_programme, affiliation_status, affiliation_number, email, phone, created_at
            FROM students
            WHERE 1=1
        `;
        const params = [];

        if (search) {
            query += ` AND (full_name LIKE ? OR student_number LIKE ? OR email LIKE ?)`;
            const searchPattern = `%${search}%`;
            params.push(searchPattern, searchPattern, searchPattern);
        }

        if (year) {
            query += ` AND year_of_study = ?`;
            params.push(year);
        }

        if (programme) {
            query += ` AND academic_programme = ?`;
            params.push(programme);
        }

        if (affiliation) {
            query += ` AND affiliation_status = ?`;
            params.push(affiliation);
        }

        query += ` ORDER BY full_name ASC`;

        const students = db.prepare(query).all(...params);

        // Attach target organizations to each student
        for (const student of students) {
            const targetOrgs = db.prepare('SELECT name FROM target_organizations WHERE student_id = ?').all(student.id);
            student.target_organizations = targetOrgs.map(o => o.name);
        }

        res.json({ success: true, students });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Database error' });
    }
});

// Admin endpoint: Delete a student profile
router.delete('/:id', requireAdmin, (req, res) => {
    const db = req.app.locals.db;
    const { id } = req.params;

    try {
        db.prepare('DELETE FROM students WHERE id = ?').run(id);
        res.json({ success: true, message: 'Student deleted successfully' });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Database error' });
    }
});

module.exports = router;
