const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');

function initializeDatabase(db) {
    // Read and execute schema
    const schemaPath = path.join(__dirname, 'schema.sql');
    const schema = fs.readFileSync(schemaPath, 'utf8');
    db.exec(schema);

    // Seed default admin if none exists
    const adminCount = db.prepare('SELECT COUNT(*) as count FROM admins').get();
    if (adminCount.count === 0) {
        const hash = bcrypt.hashSync('UNZAHSSA2026', 10);
        db.prepare(`
            INSERT INTO admins (username, password_hash, full_name, role)
            VALUES (?, ?, ?, ?)
        `).run('admin', hash, 'Portal Administrator', 'superadmin');
        console.log('✓ Default admin created (username: admin, password: UNZAHSSA2026)');
    }

    // Seed default settings if none exist
    const settingsCount = db.prepare('SELECT COUNT(*) as count FROM settings').get();
    if (settingsCount.count === 0) {
        const defaultSettings = {
            portal_name: 'UNZAHSSA Student Portal',
            portal_tagline: 'University of Zambia • Humanities & Social Sciences Association',
            association_name: 'University of Zambia Humanities and Social Sciences Association',
            association_short: 'UNZAHSSA',
            university_name: 'University of Zambia',
            established: '2019',
            internship_portal_name: 'Uncle Bob v2026',
            primary_color: '#1a0a4a',
            accent_color: '#f5a623',
            affiliation_fee: '50',
            currency: 'ZMW',
            airtel_money_number: '',
            mtn_money_number: '',
            zamtel_money_number: '',
            payment_instructions: 'Send the affiliation fee to the number displayed for your preferred mobile money provider. After payment, enter the transaction reference number below.',
            publicity_team_contact: 'Contact the Publicity Secretary for news and updates.',
            finance_team_contact: 'Contact the Finance Secretary for payment queries.',
            academic_team_contact: 'Contact the Academic Secretary for academic concerns.',
            internship_team_contact: 'Contact the Internship Committee for internship support.',
            forum_enabled: '1',
            blocked_words: 'spam,abuse,hate',
            logo_path: '/assets/logo.png'
        };

        const insert = db.prepare('INSERT INTO settings (key, value) VALUES (?, ?)');
        const insertMany = db.transaction((settings) => {
            for (const [key, value] of Object.entries(settings)) {
                insert.run(key, value);
            }
        });
        insertMany(defaultSettings);
        console.log('✓ Default settings seeded');
    }

    // Seed sample news if none exists
    const newsCount = db.prepare('SELECT COUNT(*) as count FROM news').get();
    if (newsCount.count === 0) {
        db.prepare(`
            INSERT INTO news (title, content, author_id, pinned)
            VALUES (?, ?, ?, ?)
        `).run(
            'Welcome to the UNZAHSSA Student Portal!',
            'We are excited to launch the new UNZAHSSA Student Portal. This platform will serve as your central hub for all association activities, including affiliation management, academic queries, internship applications, and more. Stay tuned for updates!',
            1,
            1
        );
        db.prepare(`
            INSERT INTO news (title, content, author_id, pinned)
            VALUES (?, ?, ?, ?)
        `).run(
            'Internship Programme 2026 Now Open',
            'The UNZAHSSA Internship Committee is pleased to announce that the 2026 internship programme is now accepting applications. Visit the Internship Portal to register, build your CV, generate application letters, and submit your documents. Don\'t miss this opportunity!',
            1,
            0
        );
        console.log('✓ Sample news seeded');
    }

    console.log('✓ Database initialized successfully');
}

module.exports = { initializeDatabase };
