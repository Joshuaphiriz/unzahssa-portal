const express = require('express');
const router = express.Router();
const { generateReceiptPDF } = require('../utils/pdf-generator');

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

// Download Receipt PDF
router.get('/receipt/pdf', requireStudentOrAdmin, (req, res) => {
    const db = req.app.locals.db;
    const { id } = req.query;

    if (!id) {
        return res.status(400).json({ error: 'Affiliation ID required' });
    }

    try {
        const payment = db.prepare('SELECT * FROM affiliations WHERE id = ?').get(id);
        if (!payment) {
            return res.status(404).json({ error: 'Affiliation record not found' });
        }

        // Check permission if student
        if (req.session.student && req.session.student.id !== payment.student_id) {
            return res.status(403).json({ error: 'Unauthorized to view this receipt' });
        }

        const student = db.prepare('SELECT * FROM students WHERE id = ?').get(payment.student_id);
        if (!student) {
            return res.status(404).json({ error: 'Student profile not found' });
        }

        // Fetch settings for receipt branding
        const rows = db.prepare('SELECT * FROM settings').all();
        const settings = {};
        for (const row of rows) {
            settings[row.key] = row.value;
        }

        generateReceiptPDF(payment, student, settings, res);
    } catch (err) {
        console.error(err);
        if (!res.headersSent) {
            res.status(500).json({ error: 'Failed to generate receipt PDF' });
        }
    }
});

// Student gets their own affiliation and payment history
router.get('/me', requireStudent, (req, res) => {
    const db = req.app.locals.db;
    const studentId = req.session.student.id;

    try {
        const student = db.prepare('SELECT affiliation_status, affiliation_number FROM students WHERE id = ?').get(studentId);
        const history = db.prepare(`
            SELECT a.*, ad.full_name as verified_by_name
            FROM affiliations a
            LEFT JOIN admins ad ON a.verified_by = ad.id
            WHERE a.student_id = ?
            ORDER BY a.created_at DESC
        `).all(studentId);

        res.json({
            success: true,
            affiliation_status: student.affiliation_status,
            affiliation_number: student.affiliation_number,
            history
        });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Database error' });
    }
});

// Student submits payment reference
router.post('/', requireStudent, (req, res) => {
    const db = req.app.locals.db;
    const studentId = req.session.student.id;
    const { payment_method, transaction_reference, amount } = req.body;

    if (!payment_method || !transaction_reference || !amount) {
        return res.status(400).json({ error: 'Required payment fields are missing' });
    }

    try {
        // Prevent duplicate transaction references
        const duplicate = db.prepare('SELECT id FROM affiliations WHERE transaction_reference = ?').get(transaction_reference);
        if (duplicate) {
            return res.status(400).json({ error: 'This transaction reference has already been submitted' });
        }

        db.prepare(`
            INSERT INTO affiliations (student_id, payment_method, transaction_reference, amount, status)
            VALUES (?, ?, ?, ?, 'pending')
        `).run(studentId, payment_method, transaction_reference, amount);

        // Update student affiliation status to 'Pending' temporarily
        db.prepare("UPDATE students SET affiliation_status = 'Pending' WHERE id = ?").run(studentId);

        res.status(201).json({ success: true, message: 'Payment reference submitted successfully for validation' });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Database error' });
    }
});

// Admin views payments (pending or all)
router.get('/', requireAdmin, (req, res) => {
    const db = req.app.locals.db;
    const { status } = req.query;

    try {
        let query = `
            SELECT a.*, s.full_name as student_name, s.student_number, s.email, s.phone
            FROM affiliations a
            JOIN students s ON a.student_id = s.id
        `;
        const params = [];

        if (status) {
            query += ' WHERE a.status = ?';
            params.push(status);
        }

        query += ' ORDER BY a.created_at DESC';

        const payments = db.prepare(query).all(...params);
        res.json({ success: true, payments });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Database error' });
    }
});

// Admin verifies payment
router.put('/:id/verify', requireAdmin, (req, res) => {
    const db = req.app.locals.db;
    const { id } = req.params;
    const { status, admin_notes } = req.body; // status must be 'approved' or 'rejected'
    const adminId = req.session.admin.id;

    if (!['approved', 'rejected'].includes(status)) {
        return res.status(400).json({ error: "Invalid status: must be 'approved' or 'rejected'" });
    }

    try {
        const affiliation = db.prepare('SELECT student_id, amount FROM affiliations WHERE id = ?').get(id);
        if (!affiliation) {
            return res.status(404).json({ error: 'Affiliation record not found' });
        }

        db.transaction(() => {
            // Update affiliation record
            db.prepare(`
                UPDATE affiliations
                SET status = ?, admin_notes = ?, verified_by = ?, verified_at = CURRENT_TIMESTAMP
                WHERE id = ?
            `).run(status, admin_notes || null, adminId, id);

            if (status === 'approved') {
                // Generate a membership number (e.g. UNZAHSSA-2026-XXXX)
                const currentYear = new Date().getFullYear();
                const totalAffiliated = db.prepare("SELECT COUNT(*) as count FROM students WHERE affiliation_status = 'Affiliated Member'").get().count;
                const nextNumber = String(totalAffiliated + 1).padStart(3, '0');
                const affiliationNumber = `UNZAHSSA-${currentYear}-${nextNumber}`;

                db.prepare(`
                    UPDATE students
                    SET affiliation_status = 'Affiliated Member', affiliation_number = ?
                    WHERE id = ?
                `).run(affiliationNumber, affiliation.student_id);

                // Log audit trail
                db.prepare(`
                    INSERT INTO audit_logs (user_type, user_id, user_name, action, details)
                    VALUES ('admin', ?, ?, 'Approve Payment', ?)
                `).run(adminId, req.session.admin.full_name, `Approved payment ID ${id} for student ID ${affiliation.student_id}. Generated number: ${affiliationNumber}`);
            } else {
                db.prepare(`
                    UPDATE students
                    SET affiliation_status = 'Non-Affiliated'
                    WHERE id = ?
                `).run(affiliation.student_id);

                // Log audit trail
                db.prepare(`
                    INSERT INTO audit_logs (user_type, user_id, user_name, action, details)
                    VALUES ('admin', ?, ?, 'Reject Payment', ?)
                `).run(adminId, req.session.admin.full_name, `Rejected payment ID ${id} for student ID ${affiliation.student_id}`);
            }
        })();

        res.json({ success: true, message: `Payment reference successfully ${status}` });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Database error during transaction' });
    }
});

module.exports = router;
