const PDFDocument = require('pdfkit');

function generateCVPDF(cv, student, res) {
    const doc = new PDFDocument({ margin: 50, size: 'A4' });

    // Stream PDF directly to client response
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="CV_${student.student_number}.pdf"`);
    doc.pipe(res);

    // Header Color Strip (Deep Indigo)
    doc.rect(0, 0, 595.28, 15).fill('#1a0a4a');

    // Title / Name
    doc.fillColor('#1a0a4a')
       .font('Helvetica-Bold')
       .fontSize(24)
       .text(student.full_name, 50, 40);

    // Subtitle / Contact Info
    doc.fillColor('#666666')
       .font('Helvetica')
       .fontSize(10)
       .text(`Computer Number: ${student.student_number}  |  Email: ${student.email || 'N/A'}  |  Phone: ${student.phone || 'N/A'}`, 50, 70);
    
    doc.text(`Programme: ${student.academic_programme} (Year ${student.year_of_study})`, 50, 85);

    doc.moveDown(1.5);
    doc.strokeColor('#e1e1e1').lineWidth(1).moveTo(50, 105).lineTo(545, 105).stroke();

    let y = 120;

    // Career Objective
    if (cv.objective) {
        doc.fillColor('#1a0a4a').font('Helvetica-Bold').fontSize(14).text('Career Objective', 50, y);
        y += 20;
        doc.fillColor('#333333').font('Helvetica').fontSize(10).text(cv.objective, 50, y, { width: 495, align: 'justify' });
        y = doc.y + 15;
    }

    // Education
    if (cv.education) {
        doc.fillColor('#1a0a4a').font('Helvetica-Bold').fontSize(14).text('Education History', 50, y);
        y += 20;
        
        let eduItems = [];
        try {
            eduItems = JSON.parse(cv.education);
        } catch (e) {
            eduItems = [];
        }

        if (Array.isArray(eduItems) && eduItems.length > 0) {
            for (const item of eduItems) {
                doc.fillColor('#333333').font('Helvetica-Bold').fontSize(11).text(item.qualification || '', 50, y);
                doc.font('Helvetica-Oblique').fontSize(10).text(item.institution || '', 50, y + 13);
                doc.font('Helvetica').fontSize(10).text(item.year || '', 450, y, { width: 95, align: 'right' });
                y += 35;
            }
        } else if (typeof cv.education === 'string' && cv.education.trim()) {
            doc.fillColor('#333333').font('Helvetica').fontSize(10).text(cv.education, 50, y, { width: 495 });
            y = doc.y + 15;
        }
        y += 10;
    }

    // Experience
    if (cv.work_experience) {
        doc.fillColor('#1a0a4a').font('Helvetica-Bold').fontSize(14).text('Work Experience', 50, y);
        y += 20;

        let expItems = [];
        try {
            expItems = JSON.parse(cv.work_experience);
        } catch (e) {
            expItems = [];
        }

        if (Array.isArray(expItems) && expItems.length > 0) {
            for (const item of expItems) {
                doc.fillColor('#333333').font('Helvetica-Bold').fontSize(11).text(item.position || '', 50, y);
                doc.font('Helvetica-Oblique').fontSize(10).text(item.company || '', 50, y + 13);
                doc.font('Helvetica').fontSize(10).text(item.duration || '', 450, y, { width: 95, align: 'right' });
                doc.font('Helvetica').fontSize(9).text(item.description || '', 50, y + 27, { width: 495 });
                y = doc.y + 15;
            }
        } else if (typeof cv.work_experience === 'string' && cv.work_experience.trim()) {
            doc.fillColor('#333333').font('Helvetica').fontSize(10).text(cv.work_experience, 50, y, { width: 495 });
            y = doc.y + 15;
        }
        y += 10;
    }

    // Skills
    if (cv.skills) {
        doc.fillColor('#1a0a4a').font('Helvetica-Bold').fontSize(14).text('Skills & Expertise', 50, y);
        y += 20;
        let skillText = cv.skills;
        try {
            const parsed = JSON.parse(cv.skills);
            if (Array.isArray(parsed)) skillText = parsed.join(', ');
        } catch (e) {}

        doc.fillColor('#333333').font('Helvetica').fontSize(10).text(skillText, 50, y, { width: 495 });
        y = doc.y + 25;
    }

    // Achievements
    if (cv.achievements) {
        doc.fillColor('#1a0a4a').font('Helvetica-Bold').fontSize(14).text('Achievements & Extracurriculars', 50, y);
        y += 20;
        doc.fillColor('#333333').font('Helvetica').fontSize(10).text(cv.achievements, 50, y, { width: 495 });
        y = doc.y + 25;
    }

    // Referees
    if (cv.referees) {
        doc.fillColor('#1a0a4a').font('Helvetica-Bold').fontSize(14).text('Professional Referees', 50, y);
        y += 20;

        let refItems = [];
        try {
            refItems = JSON.parse(cv.referees);
        } catch (e) {
            refItems = [];
        }

        if (Array.isArray(refItems) && refItems.length > 0) {
            for (const item of refItems) {
                doc.fillColor('#333333').font('Helvetica-Bold').fontSize(10).text(item.name || '', 50, y);
                doc.font('Helvetica').fontSize(9).text(`${item.title || ''} - ${item.organization || ''}`, 50, y + 12);
                doc.text(`Phone: ${item.phone || 'N/A'}  |  Email: ${item.email || 'N/A'}`, 50, y + 24);
                y += 45;
            }
        } else if (typeof cv.referees === 'string' && cv.referees.trim()) {
            doc.fillColor('#333333').font('Helvetica').fontSize(10).text(cv.referees, 50, y, { width: 495 });
            y = doc.y + 15;
        }
    }

    doc.end();
}

function generateLetterPDF(letter, student, res) {
    const doc = new PDFDocument({ margin: 50, size: 'A4' });

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="Letter_${letter.organization.replace(/\s+/g, '_')}.pdf"`);
    doc.pipe(res);

    // Letterhead decoration
    doc.rect(0, 0, 595.28, 15).fill('#1a0a4a');

    // Date
    const today = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });

    // Sender Info (Student)
    doc.fillColor('#333333')
       .font('Helvetica-Bold')
       .fontSize(11)
       .text(student.full_name, 350, 40, { width: 195, align: 'right' })
       .font('Helvetica')
       .fontSize(10)
       .text(`Student No: ${student.student_number}`, 350, 55, { width: 195, align: 'right' })
       .text(student.email || '', 350, 70, { width: 195, align: 'right' })
       .text(student.phone || '', 350, 85, { width: 195, align: 'right' })
       .text('University of Zambia', 350, 100, { width: 195, align: 'right' })
       .text('School of Humanities and Social Sciences', 350, 115, { width: 195, align: 'right' });

    doc.moveDown(2);

    // Recipient Info
    const startY = doc.y;
    doc.font('Helvetica-Bold')
       .text('The Human Resource Manager,', 50, startY)
       .text(letter.organization, 50, startY + 15);
    
    doc.moveDown(2.5);

    // Date line
    doc.font('Helvetica').text(today, 50, doc.y);
    doc.moveDown(1.5);

    // Salutation
    doc.text('Dear Sir/Madam,', 50, doc.y);
    doc.moveDown(1.5);

    // Subject
    const position = letter.position || 'Internship Position';
    doc.font('Helvetica-Bold')
       .text(`RE: APPLICATION FOR AN INTERNSHIP OPPORTUNITY - ${position.toUpperCase()}`, 50, doc.y);
    
    doc.moveDown(1.5);

    // Body
    doc.font('Helvetica')
       .fontSize(10)
       .text(letter.letter_content, 50, doc.y, { width: 495, align: 'justify', lineGap: 4 });

    doc.moveDown(2);

    // Sign off
    doc.text('Yours faithfully,', 50, doc.y);
    doc.moveDown(2);
    doc.font('Helvetica-Bold').text(student.full_name, 50, doc.y);

    doc.end();
}

function generateReceiptPDF(payment, student, settings, res) {
    const doc = new PDFDocument({ margin: 50, size: 'A4' });

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="Receipt_${payment.transaction_reference}.pdf"`);
    doc.pipe(res);

    // Primary banner (Deep Indigo)
    doc.rect(0, 0, 595.28, 100).fill('#1a0a4a');

    // Letterhead logo replacement/text
    doc.fillColor('#ffffff')
       .font('Helvetica-Bold')
       .fontSize(18)
       .text(settings.association_name || 'UNZAHSSA', 50, 30);
    
    doc.fontSize(10)
       .font('Helvetica')
       .text(settings.portal_tagline || 'University of Zambia • Humanities & Social Sciences', 50, 55);

    doc.fillColor('#333333');
    doc.moveDown(4);

    // Receipt header
    doc.font('Helvetica-Bold')
       .fontSize(16)
       .text('MEMBERSHIP AFFILIATION RECEIPT', 50, doc.y, { align: 'center' });
    
    doc.strokeColor('#e1e1e1').lineWidth(1).moveTo(50, doc.y + 10).lineTo(545, doc.y + 10).stroke();
    doc.moveDown(2);

    // Receipt Details Grid
    const detailsY = doc.y;
    doc.font('Helvetica-Bold').fontSize(10)
       .text('Receipt Number:', 50, detailsY)
       .font('Helvetica')
       .text(payment.transaction_reference, 180, detailsY)
       
       .font('Helvetica-Bold')
       .text('Date Issued:', 50, detailsY + 20)
       .font('Helvetica')
       .text(new Date(payment.verified_at || Date.now()).toLocaleDateString('en-GB'), 180, detailsY + 20)

       .font('Helvetica-Bold')
       .text('Member ID:', 50, detailsY + 40)
       .font('Helvetica')
       .text(student.affiliation_number || 'Pending', 180, detailsY + 40)

       .font('Helvetica-Bold')
       .text('Payment Method:', 50, detailsY + 60)
       .font('Helvetica')
       .text(payment.payment_method.toUpperCase(), 180, detailsY + 60);

    // Student profile box
    doc.rect(50, detailsY + 90, 495, 80).fillOpacity(0.03).fillAndStroke('#f4f4f8', '#e1e1e1');
    doc.fillOpacity(1);

    doc.font('Helvetica-Bold').fontSize(11).fillColor('#1a0a4a')
       .text('Member Details', 65, detailsY + 100)
       .fontSize(10).fillColor('#333333')
       .text(`Name: ${student.full_name}`, 65, detailsY + 120)
       .text(`Student Number: ${student.student_number}`, 65, detailsY + 135)
       .text(`Academic Programme: ${student.academic_programme}`, 65, detailsY + 150);

    // Payment Box
    doc.rect(50, detailsY + 190, 495, 60).fillOpacity(0.05).fillAndStroke('#f5a623', '#f5a623');
    doc.fillOpacity(1);

    doc.font('Helvetica-Bold').fontSize(12).fillColor('#1a0a4a')
       .text('AFFILIATION AMOUNT PAID:', 70, detailsY + 212)
       .fontSize(16).fillColor('#1a0a4a')
       .text(`${settings.currency || 'ZMW'} ${payment.amount.toFixed(2)}`, 300, detailsY + 208, { align: 'right', width: 220 });

    doc.moveDown(6);

    // Footer info
    doc.fillColor('#666666')
       .font('Helvetica-Oblique')
       .fontSize(9)
       .text('This is an electronically generated receipt by the UNZAHSSA Student Union Portal.', 50, doc.y, { align: 'center' })
       .text('For queries, contact the Finance Secretary at finance@unzahssa.org.', 50, doc.y + 15, { align: 'center' });

    doc.end();
}

module.exports = {
    generateCVPDF,
    generateLetterPDF,
    generateReceiptPDF
};
