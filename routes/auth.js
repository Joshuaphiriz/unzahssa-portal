const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');

// Helper to log audit actions
function logAudit(db, userType, userId, userName, action, details, req) {
    const ip = req.ip || req.connection.remoteAddress;
    try {
        db.prepare(`
            INSERT INTO audit_logs (user_type, user_id, user_name, action, details, ip_address)
            VALUES (?, ?, ?, ?, ?, ?)
        `).run(userType, userId, userName, action, details, ip);
    } catch (e) {
        console.error('Failed to write audit log:', e);
    }
}

// Check session status
router.get('/check', (req, res) => {
    if (req.session.admin) {
        return res.json({ loggedIn: true, role: 'admin', user: req.session.admin });
    } else if (req.session.student) {
        return res.json({ loggedIn: true, role: 'student', user: req.session.student });
    }
    return res.json({ loggedIn: false });
});

// Admin login
router.post('/admin/login', (req, res) => {
    const { username, password } = req.body;
    const db = req.app.locals.db;

    if (!username || !password) {
        return res.status(400).json({ error: 'Username and password are required' });
    }

    try {
        const admin = db.prepare('SELECT * FROM admins WHERE username = ?').get(username);
        if (!admin || !bcrypt.compareSync(password, admin.password_hash)) {
            return res.status(401).json({ error: 'Invalid username or password' });
        }

        db.prepare('UPDATE admins SET last_login = CURRENT_TIMESTAMP WHERE id = ?').run(admin.id);

        req.session.admin = {
            id: admin.id,
            username: admin.username,
            full_name: admin.full_name,
            role: admin.role
        };

        logAudit(db, 'admin', admin.id, admin.full_name, 'Login', 'Admin logged in successfully', req);

        res.json({ success: true, user: req.session.admin });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Database error' });
    }
});

// Student register
router.post('/student/register', (req, res) => {
    const { full_name, student_number, password, year_of_study, academic_programme, email, phone } = req.body;
    const db = req.app.locals.db;

    if (!full_name || !student_number || !password || !year_of_study || !academic_programme) {
        return res.status(400).json({ error: 'Required fields are missing' });
    }

    try {
        const existing = db.prepare('SELECT id FROM students WHERE student_number = ?').get(student_number);
        if (existing) {
            return res.status(400).json({ error: 'Student number is already registered' });
        }

        const hash = bcrypt.hashSync(password, 10);
        const result = db.prepare(`
            INSERT INTO students (full_name, student_number, password_hash, year_of_study, academic_programme, email, phone)
            VALUES (?, ?, ?, ?, ?, ?, ?)
        `).run(full_name, student_number, hash, year_of_study, academic_programme, email, phone);

        const newStudentId = result.lastInsertRowid;

        req.session.student = {
            id: newStudentId,
            student_number,
            full_name
        };

        logAudit(db, 'student', newStudentId, full_name, 'Register', 'Student profile created', req);

        res.status(201).json({ success: true, user: req.session.student });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Database error' });
    }
});

// Student login
router.post('/student/login', (req, res) => {
    const { student_number, password } = req.body;
    const db = req.app.locals.db;

    if (!student_number || !password) {
        return res.status(400).json({ error: 'Student number and password are required' });
    }

    try {
        const student = db.prepare('SELECT * FROM students WHERE student_number = ?').get(student_number);
        if (!student || !bcrypt.compareSync(password, student.password_hash)) {
            return res.status(401).json({ error: 'Invalid student number or password' });
        }

        req.session.student = {
            id: student.id,
            student_number: student.student_number,
            full_name: student.full_name
        };

        logAudit(db, 'student', student.id, student.full_name, 'Login', 'Student logged in successfully', req);

        res.json({ success: true, user: req.session.student });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Database error' });
    }
});

// Logout
router.post('/logout', (req, res) => {
    const db = req.app.locals.db;
    if (req.session.admin) {
        logAudit(db, 'admin', req.session.admin.id, req.session.admin.full_name, 'Logout', 'Admin logged out', req);
    } else if (req.session.student) {
        logAudit(db, 'student', req.session.student.id, req.session.student.full_name, 'Logout', 'Student logged out', req);
    }

    req.session.destroy((err) => {
        if (err) {
            return res.status(500).json({ error: 'Could not log out' });
        }
        res.json({ success: true });
    });
});

module.exports = router;
