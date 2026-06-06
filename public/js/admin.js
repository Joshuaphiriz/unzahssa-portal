// Admin Dashboard Operations for UNZAHSSA Portal

// 1. Dashboard Overview
const AdminDashboard = {
    async loadOverview() {
        const data = await App.api('/api/reports/overview');
        if (data && data.success) {
            document.getElementById('stat-total-students').innerText = data.totalStudents;
            document.getElementById('stat-active-members').innerText = data.activeMembers;
            document.getElementById('stat-pending-payments').innerText = data.pendingPayments;
            document.getElementById('stat-open-queries').innerText = data.openQueries;
        }
    },

    async loadRecentActions() {
        const container = document.getElementById('recent-actions-container');
        if (!container) return;

        const data = await App.api('/api/audit');
        if (data && data.success) {
            container.innerHTML = '';
            if (data.logs.length === 0) {
                container.innerHTML = '<p class="muted center">No administration actions logged.</p>';
                return;
            }

            // display top 6 recent logs
            const topLogs = data.logs.slice(0, 6);
            for (const log of topLogs) {
                const div = document.createElement('div');
                div.className = `audit-feed-item ${log.action.toLowerCase().includes('settings') ? 'settings' : log.action.toLowerCase().includes('payment') ? 'payment' : 'login'}`;
                div.innerHTML = `
                    <strong>${App.escapeHtml(log.action)}</strong>: ${App.escapeHtml(log.details)}
                    <div class="audit-feed-meta">${App.escapeHtml(log.user_name)} | ${App.formatDate(log.created_at)}</div>
                `;
                container.appendChild(div);
            }
        }
    },

    initNewsForm() {
        const form = document.getElementById('admin-post-news-form');
        if (!form) return;

        form.onsubmit = async (e) => {
            e.preventDefault();
            const title = document.getElementById('news-title').value.trim();
            const content = document.getElementById('news-content').value.trim();
            const pinned = document.getElementById('news-pinned').checked;

            const res = await App.api('/api/news', {
                method: 'POST',
                body: JSON.stringify({ title, content, pinned: pinned ? 1 : 0 })
            });

            if (res && res.success) {
                App.showToast('Announcement published successfully!', 'success');
                form.reset();
                this.loadRecentActions();
            }
        };
    }
};

// 2. Student Registry Manager
const AdminStudents = {
    async loadList() {
        const tbody = document.getElementById('student-registry-tbody');
        if (!tbody) return;

        const search = document.getElementById('student-search-input').value.trim();
        const year = document.getElementById('filter-year').value;
        const affiliation = document.getElementById('filter-affiliation').value;

        const data = await App.api(`/api/students?search=${encodeURIComponent(search)}&year=${encodeURIComponent(year)}&affiliation=${encodeURIComponent(affiliation)}`);
        if (data && data.success) {
            tbody.innerHTML = '';
            if (data.students.length === 0) {
                tbody.innerHTML = '<tr><td colspan="7" class="center muted">No matching student records found.</td></tr>';
                return;
            }

            for (const s of data.students) {
                const tr = document.createElement('tr');
                tr.innerHTML = `
                    <td><strong>${App.escapeHtml(s.full_name)}</strong></td>
                    <td><code>${App.escapeHtml(s.student_number)}</code></td>
                    <td>${App.escapeHtml(s.academic_programme)}</td>
                    <td>${s.year_of_study}</td>
                    <td><span class="badge ${s.affiliation_status === 'Affiliated Member' ? 'badge-success' : s.affiliation_status === 'Pending' ? 'badge-warning' : 'badge-danger'}">${s.affiliation_status}</span></td>
                    <td><code>${s.affiliation_number || '-'}</code></td>
                    <td>
                        <button onclick="AdminStudents.viewDetails(${s.id})" class="btn btn-sm btn-ghost">View details</button>
                    </td>
                `;
                tbody.appendChild(tr);
            }
        }
    },

    async viewDetails(id) {
        const modal = document.getElementById('student-detail-modal');
        const wrapper = document.getElementById('student-modal-details-wrapper');
        modal.classList.add('active');

        // Look up student by id using lookups endpoint
        const studentsData = await App.api('/api/students');
        if (studentsData && studentsData.success) {
            const s = studentsData.students.find(x => x.id === id);
            if (!s) return;

            // Load documents for student
            const docsData = await App.api(`/api/documents/${s.id}`);
            let docsHtml = '<p class="muted">No credentials uploaded yet.</p>';
            if (docsData && docsData.success && docsData.documents.length > 0) {
                docsHtml = '<ul style="padding-left:20px; font-size:13px;">';
                for (const doc of docsData.documents) {
                    docsHtml += `
                        <li style="margin-bottom:8px;">
                            <strong>${doc.doc_type.toUpperCase()}</strong>: 
                            <a href="/api/documents/download/${doc.id}" target="_blank">${App.escapeHtml(doc.original_name)}</a> 
                            (${(doc.file_size/1024/1024).toFixed(2)} MB)
                        </li>
                    `;
                }
                docsHtml += '</ul>';
            }

            wrapper.innerHTML = `
                <div style="font-size:14px; line-height:1.6;">
                    <p><strong>Email Address:</strong> ${App.escapeHtml(s.email || 'N/A')}</p>
                    <p><strong>Phone Number:</strong> ${App.escapeHtml(s.phone || 'N/A')}</p>
                    <p><strong>Affiliated Targets:</strong> ${s.target_organizations.join(', ') || 'None'}</p>
                    <p><strong>Created Profile:</strong> ${new Date(s.created_at).toLocaleDateString('en-GB')}</p>
                    <hr style="border: none; border-top:1px solid #e2e8f0; margin: 15px 0;">
                    
                    <h3 style="font-size:14px; margin-bottom:10px; color:#1a0a4a;">Uploaded Credentials</h3>
                    ${docsHtml}
                    
                    <hr style="border: none; border-top:1px solid #e2e8f0; margin: 15px 0;">
                    <div style="display:flex; justify-content:space-between; gap:10px;">
                        <a href="/api/cv/${s.id}/pdf" target="_blank" class="btn btn-secondary btn-sm">Download CV PDF</a>
                        <button onclick="AdminStudents.deleteStudent(${s.id})" class="btn btn-danger btn-sm">Delete Profile</button>
                    </div>
                </div>
            `;
        }
    },

    closeDetailModal() {
        document.getElementById('student-detail-modal').classList.remove('active');
    },

    async deleteStudent(id) {
        if (!confirm('Are you sure you want to permanently delete this student record?')) return;
        const res = await App.api(`/api/students/${id}`, { method: 'DELETE' });
        if (res && res.success) {
            App.showToast('Student profile deleted', 'success');
            this.closeDetailModal();
            this.loadList();
        }
    }
};

// 3. Affiliation Validations Queue
const AdminAffiliations = {
    currentView: 'pending',
    rejectingId: null,

    init() {
        this.loadQueue();
    },

    switchView(view) {
        this.currentView = view;
        document.getElementById('tab-pending-btn').className = `settings-tab-btn ${view === 'pending' ? 'active' : ''}`;
        document.getElementById('tab-all-btn').className = `settings-tab-btn ${view === 'all' ? 'active' : ''}`;

        if (view === 'pending') {
            document.getElementById('pending-approvals-view').classList.remove('hide');
            document.getElementById('all-submissions-view').classList.add('hide');
            this.loadQueue();
        } else {
            document.getElementById('pending-approvals-view').classList.add('hide');
            document.getElementById('all-submissions-view').classList.remove('hide');
            this.loadAllHistory();
        }
    },

    async loadQueue() {
        const container = document.getElementById('pending-cards-container');
        if (!container) return;

        const data = await App.api('/api/affiliations?status=pending');
        if (data && data.success) {
            container.innerHTML = '';
            if (data.payments.length === 0) {
                container.innerHTML = '<p class="muted center">No pending validations in queue.</p>';
                return;
            }

            for (const item of data.payments) {
                const card = document.createElement('div');
                card.className = 'card glass';
                card.style.padding = '20px';
                card.innerHTML = `
                    <div style="font-size:14px; line-height:1.6;">
                        <span class="badge badge-warning" style="float:right;">PENDING</span>
                        <h3 style="margin:0 0 10px 0; font-size:16px; font-family:'Outfit';">${App.escapeHtml(item.student_name)}</h3>
                        <p><strong>Student Number:</strong> <code>${App.escapeHtml(item.student_number)}</code></p>
                        <p><strong>Provider:</strong> <span class="uppercase"><strong>${item.payment_method}</strong></span></p>
                        <p><strong>Reference ID:</strong> <code>${App.escapeHtml(item.transaction_reference)}</code></p>
                        <p><strong>Amount:</strong> K${item.amount.toFixed(2)}</p>
                        <p><strong>Date:</strong> ${App.formatDate(item.created_at)}</p>
                        <div style="display:flex; gap:10px; margin-top:15px;">
                            <button onclick="AdminAffiliations.verify(${item.id}, 'approved')" class="btn btn-primary btn-sm btn-block">Approve ✓</button>
                            <button onclick="AdminAffiliations.openRejectModal(${item.id})" class="btn btn-danger btn-sm btn-block">Reject ✗</button>
                        </div>
                    </div>
                `;
                container.appendChild(card);
            }
        }
    },

    async loadAllHistory() {
        const tbody = document.getElementById('all-affiliations-tbody');
        if (!tbody) return;

        const data = await App.api('/api/affiliations');
        if (data && data.success) {
            tbody.innerHTML = '';
            if (data.payments.length === 0) {
                tbody.innerHTML = '<tr><td colspan="8" class="center muted">No references verified yet.</td></tr>';
                return;
            }

            for (const item of data.payments) {
                let statusBadge = 'badge-warning';
                if (item.status === 'approved') statusBadge = 'badge-success';
                if (item.status === 'rejected') statusBadge = 'badge-danger';

                const tr = document.createElement('tr');
                tr.innerHTML = `
                    <td>${new Date(item.created_at).toLocaleDateString('en-GB')}</td>
                    <td>${App.escapeHtml(item.student_name)}</td>
                    <td><code>${App.escapeHtml(item.student_number)}</code></td>
                    <td><span class="uppercase">${item.payment_method}</span></td>
                    <td><code>${App.escapeHtml(item.transaction_reference)}</code></td>
                    <td>K${item.amount.toFixed(2)}</td>
                    <td><span class="badge ${statusBadge}">${item.status.toUpperCase()}</span></td>
                    <td>${App.escapeHtml(item.verified_by_name || '-')}</td>
                `;
                tbody.appendChild(tr);
            }
        }
    },

    async verify(id, status, notes = '') {
        const payload = { status, admin_notes: notes };
        const res = await App.api(`/api/affiliations/${id}/verify`, {
            method: 'PUT',
            body: JSON.stringify(payload)
        });

        if (res && res.success) {
            App.showToast(`Transaction reference marked as ${status}.`, 'success');
            this.loadQueue();
        }
    },

    openRejectModal(id) {
        this.rejectingId = id;
        document.getElementById('reject-note-modal').classList.add('active');
    },

    closeRejectModal() {
        document.getElementById('reject-note-modal').classList.remove('active');
        document.getElementById('reject-payment-form').reset();
    }
};

// Bind Reject form submission
document.addEventListener('DOMContentLoaded', () => {
    const rForm = document.getElementById('reject-payment-form');
    if (rForm) {
        rForm.onsubmit = async (e) => {
            e.preventDefault();
            const notes = document.getElementById('reject-notes').value.trim();
            if (AdminAffiliations.rejectingId) {
                await AdminAffiliations.verify(AdminAffiliations.rejectingId, 'rejected', notes);
                AdminAffiliations.closeRejectModal();
            }
        };
    }
});

// 4. Admin Grievance Reply Desk
const AdminQueries = {
    filter: '',

    setFilter(f) {
        this.filter = f;
        document.getElementById('filter-all-btn').className = `settings-tab-btn ${f === '' ? 'active' : ''}`;
        document.getElementById('filter-pending-btn').className = `settings-tab-btn ${f === 'pending' ? 'active' : ''}`;
        this.loadList();
    },

    async loadList() {
        const container = document.getElementById('admin-queries-container');
        if (!container) return;

        const data = await App.api(`/api/queries?status=${this.filter}`);
        if (data && data.success) {
            container.innerHTML = '';
            if (data.queries.length === 0) {
                container.innerHTML = '<p class="muted center">No grievance tickets found.</p>';
                return;
            }

            for (const q of data.queries) {
                let statusBadge = 'badge-warning';
                if (q.status === 'responded') statusBadge = 'badge-success';
                if (q.status === 'closed') statusBadge = 'badge-danger';

                const item = document.createElement('div');
                item.className = 'query-list-item';
                item.onclick = () => this.viewTicket(q.id);
                item.innerHTML = `
                    <div class="query-item-header">
                        <span class="category-tag">${q.category}</span>
                        <span class="badge ${statusBadge}">${q.status.toUpperCase()}</span>
                    </div>
                    <h4>${App.escapeHtml(q.subject)}</h4>
                    <span class="query-date">${App.escapeHtml(q.student_name)} | ${App.formatDate(q.created_at)}</span>
                `;
                container.appendChild(item);
            }
        }
    },

    async viewTicket(id) {
        document.querySelector('#admin-query-detail-pane .select-thread-placeholder').classList.add('hide');
        const wrapper = document.getElementById('admin-query-detail-wrapper');
        wrapper.classList.remove('hide');
        document.getElementById('admin-query-detail-pane').classList.remove('inactive');

        const data = await App.api(`/api/queries/${id}`);
        if (data && data.success) {
            const q = data.query;
            const responses = data.responses;

            let threadHtml = `
                <div class="chat-bubble student-bubble">
                    <div class="bubble-meta">
                        <strong>Student: ${App.escapeHtml(q.student_name)} (${q.student_number})</strong> 
                        <span class="muted">${App.formatDate(q.created_at)}</span>
                    </div>
                    <p class="bubble-text">${App.escapeHtml(q.message).replace(/\n/g, '<br>')}</p>
                </div>
            `;

            for (const resp of responses) {
                threadHtml += `
                    <div class="chat-bubble admin-bubble">
                        <div class="bubble-meta">
                            <strong>${App.escapeHtml(resp.admin_name)}</strong> <span class="muted">${App.formatDate(resp.created_at)}</span>
                        </div>
                        <p class="bubble-text">${App.escapeHtml(resp.message).replace(/\n/g, '<br>')}</p>
                    </div>
                `;
            }

            const isClosed = q.status === 'closed';

            wrapper.innerHTML = `
                <div class="query-details-header">
                    <span class="category-tag">${q.category}</span>
                    <h2>${App.escapeHtml(q.subject)}</h2>
                    <div class="query-meta">
                        <span>Student: <strong>${App.escapeHtml(q.student_name)}</strong> (${q.student_number})</span>
                        ${!isClosed ? `<button onclick="AdminQueries.closeTicket(${q.id})" class="btn btn-sm btn-ghost">Close Ticket</button>` : ''}
                    </div>
                </div>

                <div class="chat-conversation-flow">
                    ${threadHtml}
                </div>

                ${!isClosed ? `
                <div class="query-chat-input">
                    <form id="admin-query-reply-form" class="dashboard-form">
                        <div class="form-group">
                            <textarea id="admin-reply-message" rows="3" placeholder="Type response to student..." required></textarea>
                        </div>
                        <button type="submit" class="btn btn-primary btn-sm">Send Response</button>
                    </form>
                </div>
                ` : '<div class="closed-ticket-notice center muted">This ticket is CLOSED.</div>'}
            `;

            // Bind admin response submit
            const replyForm = document.getElementById('admin-query-reply-form');
            if (replyForm) {
                replyForm.onsubmit = async (e) => {
                    e.preventDefault();
                    const message = document.getElementById('admin-reply-message').value.trim();

                    const res = await App.api(`/api/queries/${id}/respond`, {
                        method: 'POST',
                        body: JSON.stringify({ message })
                    });

                    if (res && res.success) {
                        App.showToast('Response sent to student.', 'success');
                        this.viewTicket(id);
                        this.loadList();
                    }
                };
            }
        }
    },

    async closeTicket(id) {
        if (!confirm('Are you sure you want to close this ticket?')) return;
        const res = await App.api(`/api/queries/${id}/close`, { method: 'PUT' });
        if (res && res.success) {
            App.showToast('Grievance ticket closed.', 'success');
            this.viewTicket(id);
            this.loadList();
        }
    }
};

// 5. System Security Audit
const AdminAudit = {
    async loadLogs() {
        const tbody = document.getElementById('audit-logs-tbody');
        if (!tbody) return;

        const user = document.getElementById('audit-user-filter').value.trim();
        const action = document.getElementById('audit-action-filter').value;
        const from = document.getElementById('audit-from-date').value;
        const to = document.getElementById('audit-to-date').value;

        const data = await App.api(`/api/audit?user=${encodeURIComponent(user)}&action=${encodeURIComponent(action)}&from=${from}&to=${to}`);
        if (data && data.success) {
            tbody.innerHTML = '';
            if (data.logs.length === 0) {
                tbody.innerHTML = '<tr><td colspan="6" class="center muted">No logs found matching filter.</td></tr>';
                return;
            }

            for (const log of data.logs) {
                const tr = document.createElement('tr');
                tr.innerHTML = `
                    <td>${App.formatDate(log.created_at)}</td>
                    <td><span class="badge ${log.user_type === 'admin' ? 'badge-success' : 'badge-warning'}">${log.user_type.toUpperCase()}</span></td>
                    <td>${App.escapeHtml(log.user_name || 'System')}</td>
                    <td><strong>${App.escapeHtml(log.action)}</strong></td>
                    <td>${App.escapeHtml(log.details)}</td>
                    <td><code>${App.escapeHtml(log.ip_address || '-')}</code></td>
                `;
                tbody.appendChild(tr);
            }
        }
    }
};

// 6. Settings Panel
const AdminSettings = {
    activeTab: 'brand',

    init() {
        this.loadSettings();
        this.loadAdmins();
    },

    switchTab(tab) {
        this.activeTab = tab;
        document.querySelectorAll('.settings-tab-btn').forEach(btn => btn.classList.remove('active'));
        document.querySelectorAll('.settings-pane').forEach(pane => pane.classList.add('hide'));

        document.getElementById(`tab-${tab}-btn`).classList.add('active');
        document.getElementById(`settings-${tab}-pane`).classList.remove('hide');
    },

    async loadSettings() {
        const data = await App.api('/api/settings');
        if (data && data.success) {
            const s = data.settings;

            // Brand
            document.getElementById('portal_name').value = s.portal_name || '';
            document.getElementById('portal_tagline').value = s.portal_tagline || '';
            document.getElementById('association_name').value = s.association_name || '';
            document.getElementById('association_short').value = s.association_short || '';
            if (s.logo_path) {
                document.getElementById('settings-current-logo').src = s.logo_path;
            }

            // Payment
            document.getElementById('affiliation_fee').value = s.affiliation_fee || '50';
            document.getElementById('currency').value = s.currency || 'ZMW';
            document.getElementById('airtel_money_number').value = s.airtel_money_number || '';
            document.getElementById('mtn_money_number').value = s.mtn_money_number || '';
            document.getElementById('zamtel_money_number').value = s.zamtel_money_number || '';
            document.getElementById('payment_instructions').value = s.payment_instructions || '';

            // Contacts
            document.getElementById('publicity_team_contact').value = s.publicity_team_contact || '';
            document.getElementById('finance_team_contact').value = s.finance_team_contact || '';
            document.getElementById('academic_team_contact').value = s.academic_team_contact || '';
            document.getElementById('internship_team_contact').value = s.internship_team_contact || '';
        }

        // Bind form submits
        this.bindSettingsForm('brand-settings-form', () => ({
            portal_name: document.getElementById('portal_name').value.trim(),
            portal_tagline: document.getElementById('portal_tagline').value.trim(),
            association_name: document.getElementById('association_name').value.trim(),
            association_short: document.getElementById('association_short').value.trim()
        }));

        this.bindSettingsForm('payment-settings-form', () => ({
            affiliation_fee: document.getElementById('affiliation_fee').value,
            currency: document.getElementById('currency').value.trim(),
            airtel_money_number: document.getElementById('airtel_money_number').value.trim(),
            mtn_money_number: document.getElementById('mtn_money_number').value.trim(),
            zamtel_money_number: document.getElementById('zamtel_money_number').value.trim(),
            payment_instructions: document.getElementById('payment_instructions').value.trim()
        }));

        this.bindSettingsForm('contacts-settings-form', () => ({
            publicity_team_contact: document.getElementById('publicity_team_contact').value.trim(),
            finance_team_contact: document.getElementById('finance_team_contact').value.trim(),
            academic_team_contact: document.getElementById('academic_team_contact').value.trim(),
            internship_team_contact: document.getElementById('internship_team_contact').value.trim()
        }));
    },

    bindSettingsForm(id, collectDataFn) {
        const form = document.getElementById(id);
        if (form) {
            form.onsubmit = async (e) => {
                e.preventDefault();
                const payload = collectDataFn();
                const res = await App.api('/api/settings', {
                    method: 'PUT',
                    body: JSON.stringify(payload)
                });

                if (res && res.success) {
                    App.showToast('Branding and configs updated!', 'success');
                    this.loadSettings();
                }
            };
        }
    },

    async uploadCrestLogo(inputElement) {
        const file = inputElement.files[0];
        if (!file) return;

        const formData = new FormData();
        formData.append('logo', file);

        const res = await App.api('/api/settings/logo', {
            method: 'POST',
            body: formData
        });

        if (res && res.success) {
            App.showToast('Association Crest logo updated successfully!', 'success');
            document.getElementById('settings-current-logo').src = res.logo_path + '?t=' + Date.now();
            inputElement.value = '';
        }
    },

    async loadAdmins() {
        const tbody = document.getElementById('admins-list-tbody');
        if (!tbody) return;

        const data = await App.api('/api/settings/admins');
        if (data && data.success) {
            tbody.innerHTML = '';
            for (const admin of data.admins) {
                tbody.innerHTML += `
                    <tr>
                        <td><code>${App.escapeHtml(admin.username)}</code></td>
                        <td>${App.escapeHtml(admin.full_name)}</td>
                        <td><span class="badge badge-success">${admin.role.toUpperCase()}</span></td>
                        <td>
                            <button onclick="AdminSettings.deleteAdmin(${admin.id})" class="btn btn-sm btn-ghost" style="color:#e53e3e;">Delete</button>
                        </td>
                    </tr>
                `;
            }
        }

        // Bind create account form
        const form = document.getElementById('add-admin-form');
        form.onsubmit = async (e) => {
            e.preventDefault();
            const payload = {
                full_name: document.getElementById('new-admin-name').value.trim(),
                username: document.getElementById('new-admin-username').value.trim(),
                password: document.getElementById('new-admin-password').value
            };

            const res = await App.api('/api/settings/admins', {
                method: 'POST',
                body: JSON.stringify(payload)
            });

            if (res && res.success) {
                App.showToast('Admin account created!', 'success');
                form.reset();
                this.loadAdmins();
            }
        };
    },

    async deleteAdmin(id) {
        if (!confirm('Are you sure you want to delete this admin account?')) return;
        const res = await App.api(`/api/settings/admins/${id}`, { method: 'DELETE' });
        if (res && res.success) {
            App.showToast('Admin account removed', 'success');
            this.loadAdmins();
        }
    }
};
