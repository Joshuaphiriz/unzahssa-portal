// Internship sub-portal wizard logic for Uncle Bob v2026

const InternshipWizard = {
    state: {
        studentId: null,
        studentNumber: '',
        fullName: '',
        targetOrgs: [],
        step1Saved: false,
        cvSaved: false
    },

    initWizard() {
        // Clear fields on start
        this.state = {
            studentId: null,
            studentNumber: '',
            fullName: '',
            targetOrgs: [],
            step1Saved: false,
            cvSaved: false
        };
        this.renderTargetOrgs();
    },

    toggleAffiliationField() {
        const aff = document.getElementById('reg-affiliation').value;
        const wrapper = document.getElementById('affiliation-number-wrapper');
        if (aff === 'Affiliated Member') {
            wrapper.classList.remove('hide');
            document.getElementById('reg-affiliation-number').setAttribute('required', 'required');
        } else {
            wrapper.classList.add('hide');
            document.getElementById('reg-affiliation-number').removeAttribute('required');
        }
    },

    addTargetOrg() {
        const input = document.getElementById('target-org-input');
        const orgName = input.value.trim();
        if (orgName && !this.state.targetOrgs.includes(orgName)) {
            this.state.targetOrgs.push(orgName);
            input.value = '';
            this.renderTargetOrgs();
        }
    },

    removeTargetOrg(index) {
        this.state.targetOrgs.splice(index, 1);
        this.renderTargetOrgs();
    },

    renderTargetOrgs() {
        const container = document.getElementById('target-orgs-container');
        if (!container) return;
        container.innerHTML = '';
        this.state.targetOrgs.forEach((org, index) => {
            const tag = document.createElement('span');
            tag.className = 'tag-badge';
            tag.innerHTML = `${App.escapeHtml(org)} <span class="tag-remove" onclick="InternshipWizard.removeTargetOrg(${index})">&times;</span>`;
            container.appendChild(tag);
        });

        // Add to enter key
        const input = document.getElementById('target-org-input');
        if (input && !input.onkeydown) {
            input.onkeydown = (e) => {
                if (e.key === 'Enter') {
                    e.preventDefault();
                    this.addTargetOrg();
                }
            };
        }
    },

    async lookupRecord() {
        const number = document.getElementById('lookup-student-number').value.trim();
        if (!number) {
            App.showToast('Please enter your Student Number', 'error');
            return;
        }

        const data = await App.api(`/api/students/lookup/${number}`);
        if (data && data.success) {
            const s = data.student;
            this.state.studentId = s.id;
            this.state.studentNumber = s.student_number;
            this.state.fullName = s.full_name;
            this.state.targetOrgs = s.target_organizations || [];
            this.state.step1Saved = true;

            // Fill registration fields
            document.getElementById('reg-full-name').value = s.full_name;
            document.getElementById('reg-student-number').value = s.student_number;
            document.getElementById('reg-year-of-study').value = s.year_of_study;
            document.getElementById('reg-academic-programme').value = s.academic_programme;
            document.getElementById('reg-affiliation').value = s.affiliation_status;
            document.getElementById('reg-affiliation-number').value = s.affiliation_number || '';
            document.getElementById('reg-email').value = s.email || '';
            document.getElementById('reg-phone').value = s.phone || '';

            this.toggleAffiliationField();
            this.renderTargetOrgs();

            document.getElementById('registration-saved-badge').classList.remove('hide');
            document.getElementById('save-registration-btn').innerText = 'Update Registration';

            App.showToast('Student record loaded successfully!', 'success');
            
            // Unlock step 2 & 3
            this.unlockStepPanes();
            
            // Preload step 2 CV details
            this.loadCVDetails();
            // Preload step 3 Docs
            this.loadUploadedDocuments();
        }
    },

    unlockStepPanes() {
        const btn2 = document.getElementById('tab-2-btn');
        const btn3 = document.getElementById('tab-3-btn');
        btn2.classList.remove('locked');
        btn2.removeAttribute('disabled');
        btn3.classList.remove('locked');
        btn3.removeAttribute('disabled');

        document.getElementById('step-2-locked-alert').classList.add('hide');
        document.getElementById('step-2-unlocked-content').classList.remove('hide');

        document.getElementById('step-3-locked-alert').classList.add('hide');
        document.getElementById('step-3-unlocked-content').classList.remove('hide');
    },

    switchTab(step) {
        document.querySelectorAll('.wizard-tab-btn').forEach(btn => btn.classList.remove('active'));
        document.querySelectorAll('.wizard-step-pane').forEach(pane => pane.classList.add('hide'));

        document.getElementById(`tab-${step}-btn`).classList.add('active');
        document.getElementById(`step-${step}-pane`).classList.remove('hide');
    },

    // Bind registration form save
    initRegistrationHandler() {
        const form = document.getElementById('internship-registration-form');
        form.onsubmit = async (e) => {
            e.preventDefault();
            const fullName = document.getElementById('reg-full-name').value.trim();
            const studentNumber = document.getElementById('reg-student-number').value.trim();
            const yearOfStudy = document.getElementById('reg-year-of-study').value;
            const academicProgramme = document.getElementById('reg-academic-programme').value;
            const affiliationStatus = document.getElementById('reg-affiliation').value;
            const affiliationNumber = document.getElementById('reg-affiliation-number').value.trim();
            const email = document.getElementById('reg-email').value.trim();
            const phone = document.getElementById('reg-phone').value.trim();

            const payload = {
                full_name: fullName,
                student_number: studentNumber,
                year_of_study: yearOfStudy,
                academic_programme: academicProgramme,
                affiliation_status: affiliationStatus,
                affiliation_number: affiliationStatus === 'Affiliated Member' ? affiliationNumber : '',
                email,
                phone,
                target_organizations: this.state.targetOrgs
            };

            let res;
            if (this.state.studentId) {
                // Update student detail
                res = await App.api(`/api/students/${this.state.studentId}`, {
                    method: 'PUT',
                    body: JSON.stringify(payload)
                });
            } else {
                // Register new dummy/full password student with generic password on internship page
                payload.password = 'Internship2026';
                res = await App.api('/api/auth/student/register', {
                    method: 'POST',
                    body: JSON.stringify(payload)
                });
            }

            if (res && res.success) {
                App.showToast('Registration saved successfully!', 'success');
                document.getElementById('registration-saved-badge').classList.remove('hide');
                document.getElementById('save-registration-btn').innerText = 'Update Registration';
                
                if (res.user) {
                    this.state.studentId = res.user.id;
                    this.state.studentNumber = res.user.student_number;
                    this.state.fullName = res.user.full_name;
                }
                
                this.state.step1Saved = true;
                this.unlockStepPanes();
                this.loadCVDetails();
                this.loadUploadedDocuments();
                
                // Go to step 2 automatically
                setTimeout(() => this.switchTab(2), 1000);
            }
        };
    },

    // Dynamic field additions
    addEducationField(data = {}) {
        const container = document.getElementById('education-repeater-container');
        const div = document.createElement('div');
        div.className = 'repeating-form-card';
        div.innerHTML = `
            <div class="form-grid">
                <div class="form-group">
                    <label>Institution Name</label>
                    <input type="text" class="edu-inst" value="${data.institution || ''}" placeholder="e.g. University of Zambia" required>
                </div>
                <div class="form-group">
                    <label>Qualification / Degree</label>
                    <input type="text" class="edu-qual" value="${data.qualification || ''}" placeholder="e.g. Bachelor of Arts" required>
                </div>
                <div class="form-group">
                    <label>Graduation Year</label>
                    <input type="text" class="edu-year" value="${data.year || ''}" placeholder="e.g. 2026" required>
                </div>
            </div>
            <div class="remove-btn-row">
                <button type="button" onclick="this.parentElement.parentElement.remove()" class="btn btn-sm btn-ghost" style="color: #e53e3e;">Remove</button>
            </div>
        `;
        container.appendChild(div);
    },

    addExperienceField(data = {}) {
        const container = document.getElementById('experience-repeater-container');
        const div = document.createElement('div');
        div.className = 'repeating-form-card';
        div.innerHTML = `
            <div class="form-grid">
                <div class="form-group">
                    <label>Company / Organisation</label>
                    <input type="text" class="exp-comp" value="${data.company || ''}" placeholder="e.g. Zanaco Bank" required>
                </div>
                <div class="form-group">
                    <label>Position / Role</label>
                    <input type="text" class="exp-pos" value="${data.position || ''}" placeholder="e.g. Intern Researcher" required>
                </div>
                <div class="form-group">
                    <label>Duration</label>
                    <input type="text" class="exp-dur" value="${data.duration || ''}" placeholder="e.g. 3 Months (2025)" required>
                </div>
            </div>
            <div class="form-group" style="margin-top:10px;">
                <label>Job Description</label>
                <textarea class="exp-desc" rows="2" placeholder="Detail tasks or projects you handled..." required>${data.description || ''}</textarea>
            </div>
            <div class="remove-btn-row">
                <button type="button" onclick="this.parentElement.parentElement.remove()" class="btn btn-sm btn-ghost" style="color: #e53e3e;">Remove</button>
            </div>
        `;
        container.appendChild(div);
    },

    addRefereeField(data = {}) {
        const container = document.getElementById('referees-repeater-container');
        const div = document.createElement('div');
        div.className = 'repeating-form-card';
        div.innerHTML = `
            <div class="form-grid">
                <div class="form-group">
                    <label>Referee Name</label>
                    <input type="text" class="ref-name" value="${data.name || ''}" placeholder="e.g. Dr. John Banda" required>
                </div>
                <div class="form-group">
                    <label>Job Title</label>
                    <input type="text" class="ref-title" value="${data.title || ''}" placeholder="e.g. Senior Lecturer" required>
                </div>
                <div class="form-group">
                    <label>Organisation</label>
                    <input type="text" class="ref-org" value="${data.organization || ''}" placeholder="e.g. UNZA" required>
                </div>
                <div class="form-group">
                    <label>Phone Contact</label>
                    <input type="tel" class="ref-phone" value="${data.phone || ''}" placeholder="+260 9XX XXX XXX" required>
                </div>
                <div class="form-group">
                    <label>Email Address</label>
                    <input type="email" class="ref-email" value="${data.email || ''}" placeholder="referee@example.com">
                </div>
            </div>
            <div class="remove-btn-row">
                <button type="button" onclick="this.parentElement.parentElement.remove()" class="btn btn-sm btn-ghost" style="color: #e53e3e;">Remove</button>
            </div>
        `;
        container.appendChild(div);
    },

    async loadCVDetails() {
        if (!this.state.studentId) return;

        const data = await App.api(`/api/cv/${this.state.studentId}`);
        if (data && data.success) {
            // Bind target organisations select
            const orgSelect = document.getElementById('letter-target-org');
            orgSelect.innerHTML = '<option value="" disabled selected>Select an organisation...</option>';
            this.state.targetOrgs.forEach(org => {
                const opt = document.createElement('option');
                opt.value = org;
                opt.innerText = org;
                orgSelect.appendChild(opt);
            });

            // Populate CV fields
            if (data.cv) {
                const cv = data.cv;
                document.getElementById('cv-objective').value = cv.objective || '';
                document.getElementById('cv-skills').value = cv.skills || '';
                document.getElementById('cv-achievements').value = cv.achievements || '';

                // Clear containers
                document.getElementById('education-repeater-container').innerHTML = '';
                document.getElementById('experience-repeater-container').innerHTML = '';
                document.getElementById('referees-repeater-container').innerHTML = '';

                // Populate education repeater
                try {
                    const edus = JSON.parse(cv.education || '[]');
                    edus.forEach(item => this.addEducationField(item));
                } catch(e) {}

                // Populate experience
                try {
                    const exps = JSON.parse(cv.work_experience || '[]');
                    exps.forEach(item => this.addExperienceField(item));
                } catch(e) {}

                // Populate referees
                try {
                    const refs = JSON.parse(cv.referees || '[]');
                    refs.forEach(item => this.addRefereeField(item));
                } catch(e) {}
            } else {
                // Insert one blank row for fields
                this.addEducationField();
                this.addExperienceField();
                this.addRefereeField();
            }
        }

        // Bind CV form submit
        const cvForm = document.getElementById('cv-builder-form');
        cvForm.onsubmit = async (e) => {
            e.preventDefault();

            // Collect education history
            const education = [];
            document.querySelectorAll('#education-repeater-container .repeating-form-card').forEach(card => {
                education.push({
                    institution: card.querySelector('.edu-inst').value.trim(),
                    qualification: card.querySelector('.edu-qual').value.trim(),
                    year: card.querySelector('.edu-year').value.trim()
                });
            });

            // Collect work experience
            const work_experience = [];
            document.querySelectorAll('#experience-repeater-container .repeating-form-card').forEach(card => {
                work_experience.push({
                    company: card.querySelector('.exp-comp').value.trim(),
                    position: card.querySelector('.exp-pos').value.trim(),
                    duration: card.querySelector('.exp-dur').value.trim(),
                    description: card.querySelector('.exp-desc').value.trim()
                });
            });

            // Collect referees
            const referees = [];
            document.querySelectorAll('#referees-repeater-container .repeating-form-card').forEach(card => {
                referees.push({
                    name: card.querySelector('.ref-name').value.trim(),
                    title: card.querySelector('.ref-title').value.trim(),
                    organization: card.querySelector('.ref-org').value.trim(),
                    phone: card.querySelector('.ref-phone').value.trim(),
                    email: card.querySelector('.ref-email').value.trim()
                });
            });

            const payload = {
                objective: document.getElementById('cv-objective').value.trim(),
                skills: document.getElementById('cv-skills').value.trim(),
                achievements: document.getElementById('cv-achievements').value.trim(),
                education: JSON.stringify(education),
                work_experience: JSON.stringify(work_experience),
                referees: JSON.stringify(referees)
            };

            const result = await App.api('/api/cv', {
                method: 'POST',
                body: JSON.stringify(payload)
            });

            if (result && result.success) {
                App.showToast('CV details saved successfully!', 'success');
                this.state.cvSaved = true;
            }
        };
    },

    downloadCVPDF() {
        if (!this.state.studentId) return;
        window.open(`/api/cv/${this.state.studentId}/pdf`, '_blank');
    },

    autoGenerateLetterText() {
        const org = document.getElementById('letter-target-org').value;
        const position = document.getElementById('letter-position').value.trim() || 'Internship Position';
        const previewTextarea = document.getElementById('letter-content-text');

        if (!org) {
            previewTextarea.value = 'Select an organization to preview the tailored application letter.';
            return;
        }

        const letterTemplate = `I am writing to formally express my interest in securing an internship attachment opportunity at ${org} within the department/role of ${position}. As a student pursuing my studies at the University of Zambia under the School of Humanities and Social Sciences, I believe an attachment at your esteemed organization would allow me to apply my academic foundation to practical challenges.

My academic training has equipped me with strong analytical, research, and communication skills, which are crucial for the development initiatives of your organisation. I am eager to contribute my energy and dedication to your team while learning from industry professionals.

Please find attached my detailed Curriculum Vitae (CV) and official academic documents for your review. Thank you for considering my application. I look forward to the opportunity to discuss how I can add value during an interview.`;

        previewTextarea.value = letterTemplate;
    },

    async generateAndDownloadLetter() {
        const org = document.getElementById('letter-target-org').value;
        const position = document.getElementById('letter-position').value.trim() || 'Internship Attachment';
        const letter_content = document.getElementById('letter-content-text').value.trim();

        if (!org || !letter_content) {
            App.showToast('Please select a target organization and generate letter content', 'error');
            return;
        }

        const res = await App.api('/api/letters', {
            method: 'POST',
            body: JSON.stringify({ organization: org, position, letter_content })
        });

        if (res && res.success) {
            App.showToast('Application letter generated!', 'success');
            window.open(`/api/letters/download/${res.letterId}/pdf`, '_blank');
        }
    },

    // Step 3 Upload Handlers
    async loadUploadedDocuments() {
        if (!this.state.studentId) return;

        const data = await App.api(`/api/documents/${this.state.studentId}`);
        if (data && data.success) {
            // Hide rows initially
            document.getElementById('nrc-status-row').classList.add('hide');
            document.getElementById('transcript-status-row').classList.add('hide');
            
            const certsList = document.getElementById('certificates-list');
            certsList.innerHTML = '';

            for (const doc of data.documents) {
                if (doc.doc_type === 'nrc') {
                    document.getElementById('nrc-status-row').classList.remove('hide');
                    document.getElementById('nrc-file-name').innerText = `${doc.original_name} (${(doc.file_size/1024/1024).toFixed(2)} MB)`;
                } else if (doc.doc_type === 'transcript') {
                    document.getElementById('transcript-status-row').classList.remove('hide');
                    document.getElementById('transcript-file-name').innerText = `${doc.original_name} (${(doc.file_size/1024/1024).toFixed(2)} MB)`;
                } else if (doc.doc_type === 'certificate') {
                    const row = document.createElement('div');
                    row.className = 'uploaded-file-row';
                    row.innerHTML = `
                        <span class="uploaded-file-name">${App.escapeHtml(doc.original_name)} (${(doc.file_size/1024/1024).toFixed(2)} MB)</span>
                        <div>
                            <span class="uploaded-file-status" style="margin-right: 15px;">Uploaded ✓</span>
                            <button onclick="InternshipWizard.deleteDoc(${doc.id})" class="btn btn-sm btn-ghost" style="color:#e53e3e; padding:0;">Delete</button>
                        </div>
                    `;
                    certsList.appendChild(row);
                }
            }
        }
    },

    async handleFileUpload(docType, inputElement) {
        if (!this.state.studentId) {
            App.showToast('Register first before uploading files', 'error');
            return;
        }

        const file = inputElement.files[0];
        if (!file) return;

        const formData = new FormData();
        formData.append('file', file);
        formData.append('doc_type', docType);

        const res = await App.api('/api/documents/upload', {
            method: 'POST',
            body: formData
        });

        if (res && res.success) {
            App.showToast(`${docType.toUpperCase()} uploaded successfully!`, 'success');
            // reset file selector
            inputElement.value = '';
            this.loadUploadedDocuments();
        }
    },

    async deleteDoc(id) {
        if (!confirm('Are you sure you want to delete this certificate copy?')) return;
        const res = await App.api(`/api/documents/${id}`, { method: 'DELETE' });
        if (res && res.success) {
            App.showToast('Document deleted', 'success');
            this.loadUploadedDocuments();
        }
    }
};

// Initialize registration handler
document.addEventListener('DOMContentLoaded', () => {
    InternshipWizard.initRegistrationHandler();
});
