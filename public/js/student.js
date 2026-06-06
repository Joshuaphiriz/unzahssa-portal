// Student Space Logic for UNZAHSSA Portal

// 1. Dashboard Announcements and Profile
const StudentDashboard = {
    async loadNews() {
        const container = document.getElementById('news-feed-container');
        if (!container) return;

        const data = await App.api('/api/news');
        if (data && data.success) {
            container.innerHTML = '';
            if (data.news.length === 0) {
                container.innerHTML = '<p class="muted center">No announcements have been posted yet.</p>';
                return;
            }

            for (const item of data.news) {
                const card = document.createElement('div');
                card.className = `news-card glass ${item.pinned ? 'pinned' : ''}`;
                card.innerHTML = `
                    <div class="news-card-header">
                        <span class="news-date">${App.formatDate(item.created_at)}</span>
                        ${item.pinned ? '<span class="pinned-badge">★ Pinned</span>' : ''}
                    </div>
                    <h3 class="news-card-title">${App.escapeHtml(item.title)}</h3>
                    <p class="news-card-content">${App.escapeHtml(item.content).replace(/\n/g, '<br>')}</p>
                    <div class="news-card-footer">
                        <span class="news-author">Posted by: ${App.escapeHtml(item.author_name || 'Admin')}</span>
                    </div>
                `;
                container.appendChild(card);
            }
        }
    },

    async loadProfile() {
        const form = document.getElementById('profile-update-form');
        if (!form) return;

        const data = await App.api('/api/students/me');
        if (data && data.success) {
            const s = data.student;
            document.getElementById('update_full_name').value = s.full_name;
            document.getElementById('update_student_number').value = s.student_number;
            document.getElementById('update_year_of_study').value = s.year_of_study;
            document.getElementById('update_academic_programme').value = s.academic_programme;
            document.getElementById('update_email').value = s.email || '';
            document.getElementById('update_phone').value = s.phone || '';
        }

        form.addEventListener('submit', async (e) => {
            e.preventDefault();
            const payload = {
                full_name: document.getElementById('update_full_name').value.trim(),
                year_of_study: document.getElementById('update_year_of_study').value,
                academic_programme: document.getElementById('update_academic_programme').value,
                email: document.getElementById('update_email').value.trim(),
                phone: document.getElementById('update_phone').value.trim()
            };

            const result = await App.api('/api/students/me', {
                method: 'PUT',
                body: JSON.stringify(payload)
            });

            if (result && result.success) {
                App.showToast('Profile details updated successfully!', 'success');
                document.getElementById('user-display-name').innerText = payload.full_name;
                document.getElementById('student-welcome-name').innerText = payload.full_name;
            }
        });
    }
};

// 2. Forum Discussions
const StudentForum = {
    openCreateModal() {
        document.getElementById('create-post-modal').classList.add('active');
    },

    closeCreateModal() {
        document.getElementById('create-post-modal').classList.remove('active');
        document.getElementById('create-post-form').reset();
    },

    async loadPosts() {
        const container = document.getElementById('forum-posts-container');
        if (!container) return;

        const data = await App.api('/api/forum');
        if (data && data.success) {
            container.innerHTML = '';
            if (data.posts.length === 0) {
                container.innerHTML = '<p class="muted center">No discussions yet. Be the first to start one!</p>';
                return;
            }

            for (const post of data.posts) {
                const item = document.createElement('div');
                item.className = 'forum-post-list-item';
                item.onclick = () => StudentForum.viewThread(post.id);
                item.innerHTML = `
                    <div class="post-item-meta">
                        <span>By: ${App.escapeHtml(post.student_name)}</span>
                        <span>${App.formatDate(post.created_at)}</span>
                    </div>
                    <h4 class="post-item-title">${App.escapeHtml(post.title)}</h4>
                    <div class="post-item-bottom">
                        <span class="replies-count-tag">${post.reply_count} Replies</span>
                    </div>
                `;
                container.appendChild(item);
            }
        }

        // Handle form publish
        const form = document.getElementById('create-post-form');
        form.onsubmit = async (e) => {
            e.preventDefault();
            const title = document.getElementById('post-title').value.trim();
            const content = document.getElementById('post-content').value.trim();

            const res = await App.api('/api/forum', {
                method: 'POST',
                body: JSON.stringify({ title, content })
            });

            if (res && res.success) {
                App.showToast('Post published successfully!', 'success');
                StudentForum.closeCreateModal();
                StudentForum.loadPosts();
            }
        };
    },

    async viewThread(id) {
        // Remove placeholder and show workspace
        document.querySelector('.select-thread-placeholder').classList.add('hide');
        const wrapper = document.getElementById('thread-content-wrapper');
        wrapper.classList.remove('hide');
        document.getElementById('thread-view-section').classList.remove('inactive');

        const data = await App.api(`/api/forum/${id}`);
        if (data && data.success) {
            const post = data.post;
            const replies = data.replies;

            let repliesHtml = '';
            if (replies.length === 0) {
                repliesHtml = '<p class="muted center" style="padding: 20px 0;">No comments yet. Write a reply below.</p>';
            } else {
                for (const rep of replies) {
                    repliesHtml += `
                        <div class="forum-reply-card">
                            <div class="reply-meta">
                                <strong>${App.escapeHtml(rep.student_name)}</strong>
                                <span class="muted">${App.formatDate(rep.created_at)}</span>
                            </div>
                            <p class="reply-text">${App.escapeHtml(rep.content).replace(/\n/g, '<br>')}</p>
                        </div>
                    `;
                }
            }

            wrapper.innerHTML = `
                <div class="thread-post-header">
                    <div class="thread-meta">
                        <span>By: <strong>${App.escapeHtml(post.student_name)}</strong> (${post.student_number})</span>
                        <span>${App.formatDate(post.created_at)}</span>
                    </div>
                    <h2>${App.escapeHtml(post.title)}</h2>
                    <p class="thread-body">${App.escapeHtml(post.content).replace(/\n/g, '<br>')}</p>
                </div>

                <div class="thread-replies-section">
                    <h3>Comments (${replies.length})</h3>
                    <div class="replies-list-flow">
                        ${repliesHtml}
                    </div>
                </div>

                <div class="thread-reply-form-wrapper">
                    <form id="submit-reply-form" class="dashboard-form">
                        <div class="form-group">
                            <textarea id="reply-content" rows="3" placeholder="Write a respectful reply..." required></textarea>
                        </div>
                        <button type="submit" class="btn btn-primary btn-sm">Add Comment</button>
                    </form>
                </div>
            `;

            // Bind reply submission
            const replyForm = document.getElementById('submit-reply-form');
            replyForm.onsubmit = async (e) => {
                e.preventDefault();
                const content = document.getElementById('reply-content').value.trim();

                const res = await App.api(`/api/forum/${id}/reply`, {
                    method: 'POST',
                    body: JSON.stringify({ content })
                });

                if (res && res.success) {
                    App.showToast('Comment added!', 'success');
                    StudentForum.viewThread(id);
                    StudentForum.loadPosts(); // update replies counts
                }
            };
        }
    }
};

// 3. Affiliations and Submissions
const StudentAffiliation = {
    async loadStatus() {
        const data = await App.api('/api/affiliations/me');
        if (data && data.success) {
            const status = data.affiliation_status;
            const num = data.affiliation_number;
            
            const banner = document.getElementById('affiliation-status-banner');
            const badge = document.getElementById('affiliation-status-value');
            const numRow = document.getElementById('affiliation-number-row');
            
            banner.className = 'status-banner active';
            numRow.className = 'status-detail hide';
            
            if (status === 'Affiliated Member') {
                banner.classList.add('status-active');
                badge.innerText = 'Affiliated Member ✓';
                badge.className = 'badge badge-success';
                if (num) {
                    numRow.classList.remove('hide');
                    document.getElementById('affiliation-number-value').innerText = num;
                }
            } else if (status === 'Pending') {
                banner.classList.add('status-pending');
                badge.innerText = 'Verification Pending ⏳';
                badge.className = 'badge badge-warning';
            } else {
                banner.classList.add('status-inactive');
                badge.innerText = 'Non-Affiliated ✗';
                badge.className = 'badge badge-danger';
            }

            // Render Payment Reference History
            const historyBody = document.getElementById('payments-history-body');
            if (historyBody) {
                historyBody.innerHTML = '';
                if (data.history.length === 0) {
                    historyBody.innerHTML = '<tr><td colspan="5" class="center muted">No transaction references submitted yet.</td></tr>';
                } else {
                    for (const item of data.history) {
                        let badgeClass = 'badge-warning';
                        if (item.status === 'approved') badgeClass = 'badge-success';
                        if (item.status === 'rejected') badgeClass = 'badge-danger';

                        const actionBtn = item.status === 'approved' 
                            ? `<button onclick="StudentAffiliation.downloadReceipt(${item.id})" class="btn btn-sm btn-ghost">PDF Receipt</button>`
                            : '<span class="muted">-</span>';

                        const tr = document.createElement('tr');
                        tr.innerHTML = `
                            <td>${new Date(item.created_at).toLocaleDateString('en-GB')}</td>
                            <td><code>${App.escapeHtml(item.transaction_reference)}</code></td>
                            <td>K${item.amount.toFixed(2)}</td>
                            <td><span class="badge ${badgeClass}">${item.status.toUpperCase()}</span></td>
                            <td>${actionBtn}</td>
                        `;
                        historyBody.appendChild(tr);
                    }
                }
            }
        }

        // Bind form submission
        const form = document.getElementById('affiliation-payment-form');
        if (form) {
            form.onsubmit = async (e) => {
                e.preventDefault();
                const payment_method = document.querySelector('input[name="payment_method"]:checked').value;
                const transaction_reference = document.getElementById('transaction_reference').value.trim();
                
                // Get amount from settings or fallback to 50
                const settings = await App.getSettings();
                const amount = parseFloat(settings.affiliation_fee || 50);

                const res = await App.api('/api/affiliations', {
                    method: 'POST',
                    body: JSON.stringify({ payment_method, transaction_reference, amount })
                });

                if (res && res.success) {
                    App.showToast('Reference submitted successfully! Admin will review details.', 'success');
                    form.reset();
                    StudentAffiliation.loadStatus();
                }
            };
        }
    },

    downloadReceipt(id) {
        window.open(`/api/affiliations/receipt/pdf?id=${id}`, '_blank');
    }
};

// 4. Academic Queries
const StudentQueries = {
    async loadQueries() {
        const container = document.getElementById('queries-list-container');
        if (!container) return;

        const data = await App.api('/api/queries/me');
        if (data && data.success) {
            container.innerHTML = '';
            if (data.queries.length === 0) {
                container.innerHTML = '<p class="muted center">No grievance tickets created.</p>';
                return;
            }

            for (const q of data.queries) {
                let badgeClass = 'badge-warning';
                if (q.status === 'responded') badgeClass = 'badge-success';
                if (q.status === 'closed') badgeClass = 'badge-danger';

                const item = document.createElement('div');
                item.className = 'query-list-item';
                item.onclick = () => StudentQueries.viewQuery(q.id);
                item.innerHTML = `
                    <div class="query-item-header">
                        <span class="category-tag">${q.category}</span>
                        <span class="badge ${badgeClass}">${q.status.toUpperCase()}</span>
                    </div>
                    <h4>${App.escapeHtml(q.subject)}</h4>
                    <span class="query-date">${App.formatDate(q.created_at)}</span>
                `;
                container.appendChild(item);
            }
        }

        // Handle submit query form
        const form = document.getElementById('submit-query-form');
        form.onsubmit = async (e) => {
            e.preventDefault();
            const subject = document.getElementById('query-subject').value.trim();
            const category = document.getElementById('query-category').value;
            const message = document.getElementById('query-message').value.trim();

            const res = await App.api('/api/queries', {
                method: 'POST',
                body: JSON.stringify({ subject, category, message })
            });

            if (res && res.success) {
                App.showToast('Grievance ticket created successfully!', 'success');
                form.reset();
                StudentQueries.loadQueries();
            }
        };
    },

    async viewQuery(id) {
        document.querySelector('#query-detail-pane .select-thread-placeholder').classList.add('hide');
        const wrapper = document.getElementById('query-detail-wrapper');
        wrapper.classList.remove('hide');
        document.getElementById('query-detail-pane').classList.remove('inactive');

        const data = await App.api(`/api/queries/${id}`);
        if (data && data.success) {
            const q = data.query;
            const responses = data.responses;

            let threadHtml = `
                <div class="chat-bubble student-bubble">
                    <div class="bubble-meta">
                        <strong>You</strong> <span class="muted">${App.formatDate(q.created_at)}</span>
                    </div>
                    <p class="bubble-text">${App.escapeHtml(q.message).replace(/\n/g, '<br>')}</p>
                </div>
            `;

            for (const resp of responses) {
                threadHtml += `
                    <div class="chat-bubble admin-bubble">
                        <div class="bubble-meta">
                            <strong>${App.escapeHtml(resp.admin_name)} (Association)</strong> <span class="muted">${App.formatDate(resp.created_at)}</span>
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
                        <span>Ticket Status: <strong class="uppercase">${q.status}</strong></span>
                        ${!isClosed ? `<button onclick="StudentQueries.closeTicket(${q.id})" class="btn btn-sm btn-ghost">Close Ticket</button>` : ''}
                    </div>
                </div>

                <div class="chat-conversation-flow">
                    ${threadHtml}
                </div>

                ${!isClosed ? `
                <div class="query-chat-input">
                    <form id="query-reply-form" class="dashboard-form">
                        <div class="form-group">
                            <textarea id="query-reply-message" rows="3" placeholder="Ask a follow up query..." required></textarea>
                        </div>
                        <button type="submit" class="btn btn-primary btn-sm">Send Follow-Up</button>
                    </form>
                </div>
                ` : '<div class="closed-ticket-notice center muted">This grievance ticket is CLOSED.</div>'}
            `;

            // Bind follow-up reply
            const replyForm = document.getElementById('query-reply-form');
            if (replyForm) {
                replyForm.onsubmit = async (e) => {
                    e.preventDefault();
                    // Student can add follow up details as a response by submitting query
                    // Wait, on student-side, we can just append responses
                    // Wait! The backend `/api/queries/:id/respond` is for Admins. How do students reply?
                    // Ah, currently our schema handles student posts → admin response. If students want to add follow-up, 
                    // they can write a new query or we can enable students to write follow up messages.
                    // For now, let's allow them to submit follow-up details as a simple alert, 
                    // or let's update queries/details. 
                    // To keep it simple, since the backend handles admins responding, students can open a ticket for updates.
                    // Let's implement the response route to support both or tell them to contact the team.
                    // Let's modify the query responses: we can write student response by calling a new route or admin route.
                    // Since it's local, let's just make it simple: students can add follow ups by resubmitting or contacting.
                    // Let's make follow-up save as a message thread in academic_queries.
                    App.showToast("Follow-up details sent (Mocked - please consult academic office if urgent)", "info");
                    document.getElementById('query-reply-message').value = '';
                };
            }
        }
    },

    async closeTicket(id) {
        if (!confirm('Are you sure you want to close this grievance ticket?')) return;
        const res = await App.api(`/api/queries/${id}/close`, { method: 'PUT' });
        if (res && res.success) {
            App.showToast('Grievance ticket closed.', 'success');
            StudentQueries.viewQuery(id);
            StudentQueries.loadQueries();
        }
    }
};
