const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { v4: uuidv4 } = require('uuid');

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

// Ensure upload directory exists
const uploadDir = path.join(__dirname, '..', 'uploads');
if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
}

// Multer Storage Configuration
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, uploadDir);
    },
    filename: (req, file, cb) => {
        const ext = path.extname(file.originalname);
        cb(null, `${uuidv4()}${ext}`);
    }
});

const upload = multer({
    storage,
    limits: { fileSize: 10 * 1024 * 1024 }, // 10MB limit
    fileFilter: (req, file, cb) => {
        const allowedTypes = ['.pdf', '.jpg', '.jpeg', '.png'];
        const ext = path.extname(file.originalname).toLowerCase();
        if (allowedTypes.includes(ext)) {
            cb(null, true);
        } else {
            cb(new Error('Invalid file type. Only PDF, JPG, JPEG, and PNG are allowed.'));
        }
    }
});

// List student documents
router.get('/:studentId', requireStudentOrAdmin, (req, res) => {
    const db = req.app.locals.db;
    const { studentId } = req.params;

    if (req.session.student && req.session.student.id != studentId) {
        return res.status(403).json({ error: 'Unauthorized to view these documents' });
    }

    try {
        const docs = db.prepare('SELECT id, doc_type, original_name, file_size, uploaded_at FROM documents WHERE student_id = ?').all(studentId);
        res.json({ success: true, documents: docs });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Database error' });
    }
});

// Upload document (Student only)
router.post('/upload', requireStudent, (req, res) => {
    const db = req.app.locals.db;
    const studentId = req.session.student.id;

    upload.single('file')(req, res, (err) => {
        if (err) {
            return res.status(400).json({ error: err.message });
        }

        if (!req.file) {
            return res.status(400).json({ error: 'No file uploaded' });
        }

        const { doc_type } = req.body;
        if (!doc_type || !['nrc', 'transcript', 'certificate', 'other'].includes(doc_type)) {
            // Delete file if invalid doc_type
            fs.unlinkSync(req.file.path);
            return res.status(400).json({ error: 'Invalid document type' });
        }

        try {
            // Remove previous document of the same type if it's nrc or transcript
            if (['nrc', 'transcript'].includes(doc_type)) {
                const prevDoc = db.prepare('SELECT id, filename FROM documents WHERE student_id = ? AND doc_type = ?').get(studentId, doc_type);
                if (prevDoc) {
                    const prevPath = path.join(uploadDir, prevDoc.filename);
                    if (fs.existsSync(prevPath)) fs.unlinkSync(prevPath);
                    db.prepare('DELETE FROM documents WHERE id = ?').run(prevDoc.id);
                }
            }

            db.prepare(`
                INSERT INTO documents (student_id, doc_type, filename, original_name, file_size)
                VALUES (?, ?, ?, ?, ?)
            `).run(studentId, doc_type, req.file.filename, req.file.originalname, req.file.size);

            res.json({ success: true, message: 'Document uploaded successfully' });
        } catch (dbErr) {
            console.error(dbErr);
            // clean up file
            if (fs.existsSync(req.file.path)) fs.unlinkSync(req.file.path);
            res.status(500).json({ error: 'Database error saving file details' });
        }
    });
});

// Download/Stream document
router.get('/download/:id', requireStudentOrAdmin, (req, res) => {
    const db = req.app.locals.db;
    const { id } = req.params;

    try {
        const doc = db.prepare('SELECT * FROM documents WHERE id = ?').get(id);
        if (!doc) {
            return res.status(404).json({ error: 'Document not found' });
        }

        if (req.session.student && req.session.student.id != doc.student_id) {
            return res.status(403).json({ error: 'Unauthorized to download this file' });
        }

        const filePath = path.join(uploadDir, doc.filename);
        if (!fs.existsSync(filePath)) {
            return res.status(404).json({ error: 'Physical file not found on disk' });
        }

        res.download(filePath, doc.original_name);
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Database error' });
    }
});

// Delete document
router.delete('/:id', requireStudent, (req, res) => {
    const db = req.app.locals.db;
    const { id } = req.params;
    const studentId = req.session.student.id;

    try {
        const doc = db.prepare('SELECT * FROM documents WHERE id = ?').get(id);
        if (!doc) {
            return res.status(404).json({ error: 'Document not found' });
        }

        if (doc.student_id !== studentId) {
            return res.status(403).json({ error: 'Unauthorized to delete this file' });
        }

        const filePath = path.join(uploadDir, doc.filename);
        if (fs.existsSync(filePath)) {
            fs.unlinkSync(filePath);
        }

        db.prepare('DELETE FROM documents WHERE id = ?').run(id);

        res.json({ success: true, message: 'Document deleted successfully' });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Database error' });
    }
});

module.exports = router;
