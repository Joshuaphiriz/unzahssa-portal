// Shared client utility helpers for UNZAHSSA Student Union Portal

const App = {
    // API wrapper with loading indicators and error handling
    async api(url, options = {}) {
        App.showLoading();
        
        // Handle headers
        options.headers = options.headers || {};
        if (!(options.body instanceof FormData)) {
            options.headers['Content-Type'] = options.headers['Content-Type'] || 'application/json';
        }

        try {
            const response = await fetch(url, options);
            
            // Auto logout on unauthorized
            if (response.status === 401 && !url.includes('/api/auth/check')) {
                App.hideLoading();
                App.showToast('Session expired. Please log in again.', 'error');
                setTimeout(() => {
                    window.location.href = '/login.html';
                }, 1500);
                return null;
            }

            const data = await response.json();
            App.hideLoading();

            if (!response.ok) {
                App.showToast(data.error || 'Something went wrong', 'error');
                return null;
            }

            return data;
        } catch (error) {
            App.hideLoading();
            console.error('API Error:', error);
            App.showToast('Network error, please check connection', 'error');
            return null;
        }
    },

    // Toast Notifications
    showToast(message, type = 'success') {
        let container = document.getElementById('toast-container');
        if (!container) {
            container = document.createElement('div');
            container.id = 'toast-container';
            container.className = 'toast-container';
            document.body.appendChild(container);
        }

        const toast = document.createElement('div');
        toast.className = `toast toast-${type} slide-in`;
        
        let icon = '✓';
        if (type === 'error') icon = '✗';
        if (type === 'info') icon = 'ℹ';
        
        toast.innerHTML = `<span class="toast-icon">${icon}</span><span class="toast-msg">${App.escapeHtml(message)}</span>`;
        container.appendChild(toast);

        // Auto remove
        setTimeout(() => {
            toast.classList.add('fade-out');
            setTimeout(() => toast.remove(), 500);
        }, 3500);
    },

    // Loading overlay
    showLoading() {
        let loader = document.getElementById('global-loader');
        if (!loader) {
            loader = document.createElement('div');
            loader.id = 'global-loader';
            loader.className = 'global-loader';
            loader.innerHTML = '<div class="spinner"></div>';
            document.body.appendChild(loader);
        }
        loader.classList.add('active');
    },

    hideLoading() {
        const loader = document.getElementById('global-loader');
        if (loader) {
            loader.classList.remove('active');
        }
    },

    // XSS safety
    escapeHtml(str) {
        if (!str) return '';
        return String(str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    },

    // Nicer date format
    formatDate(dateString) {
        if (!dateString) return 'N/A';
        const date = new Date(dateString);
        return date.toLocaleDateString('en-GB', {
            day: 'numeric',
            month: 'short',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        });
    },

    // Page session validation
    async checkAuth(roleRequired) {
        const data = await App.api('/api/auth/check');
        if (!data || !data.loggedIn) {
            if (roleRequired === 'admin') window.location.href = '/admin/login.html';
            else window.location.href = '/login.html';
            return null;
        }

        if (roleRequired && data.role !== roleRequired) {
            App.showToast('Unauthorized access', 'error');
            if (data.role === 'admin') {
                window.location.href = '/admin/dashboard.html';
            } else {
                window.location.href = '/student/dashboard.html';
            }
            return null;
        }

        return data.user;
    },

    async logout() {
        const data = await App.api('/api/auth/logout', { method: 'POST' });
        if (data && data.success) {
            App.showToast('Logged out successfully', 'success');
            setTimeout(() => {
                window.location.href = '/';
            }, 1000);
        }
    },

    // Global load settings for styling / details
    async getSettings() {
        const data = await App.api('/api/settings/public');
        if (data && data.success) {
            return data.settings;
        }
        return {};
    },

    // Render portal branding
    applyBranding(settings) {
        const titleEl = document.querySelector('.portal-title');
        const logoEls = document.querySelectorAll('.portal-logo');
        const taglineEl = document.querySelector('.portal-tagline');

        if (titleEl && settings.portal_name) titleEl.innerText = settings.portal_name;
        if (taglineEl && settings.portal_tagline) taglineEl.innerText = settings.portal_tagline;

        if (settings.logo_path) {
            logoEls.forEach(logo => {
                logo.src = settings.logo_path;
                logo.onerror = () => {
                    // fallback to dummy icon if logo not found
                    logo.src = 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" fill="%23f5a623"><circle cx="50" cy="50" r="40"/></svg>';
                };
            });
        }
    }
};
