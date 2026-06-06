// Visual Interactive Chart Configurations with Chart.js for UNZAHSSA

const PortalCharts = {
    charts: {},

    async initAll() {
        this.destroyAll();
        
        // Load data in parallel
        this.renderProgrammeDistribution();
        this.renderRegistrationsTimeline();
        this.renderAffiliationStatusBreakdown();
        this.renderYearStudyDistribution();
        this.renderRevenueCollected();
        this.renderPopularTargetOrgs();
        this.renderDocumentStatus();
        this.renderQueriesStatus();
    },

    destroyAll() {
        for (const [key, chart] of Object.entries(this.charts)) {
            if (chart) chart.destroy();
        }
        this.charts = {};
    },

    // Chart 1: Students by Programme
    async renderProgrammeDistribution() {
        const ctx = document.getElementById('chart-programme');
        if (!ctx) return;

        const res = await App.api('/api/reports/by-programme');
        if (res && res.success) {
            const labels = res.data.map(item => item.academic_programme);
            const counts = res.data.map(item => item.count);

            // Create gradient
            const canvasCtx = ctx.getContext('2d');
            const gradient = canvasCtx.createLinearGradient(0, 0, 400, 0);
            gradient.addColorStop(0, '#2d1b69');
            gradient.addColorStop(1, '#f5a623');

            this.charts.programme = new Chart(ctx, {
                type: 'bar',
                data: {
                    labels: labels,
                    datasets: [{
                        label: 'Students Enrolled',
                        data: counts,
                        backgroundColor: gradient,
                        borderRadius: 6
                    }]
                },
                options: {
                    indexAxis: 'y',
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: {
                        legend: { display: false }
                    },
                    scales: {
                        x: { grid: { display: false } }
                    }
                }
            });
        }
    },

    // Chart 2: Timeline
    async renderRegistrationsTimeline() {
        const ctx = document.getElementById('chart-timeline');
        if (!ctx) return;

        const res = await App.api('/api/reports/registrations-over-time');
        if (res && res.success) {
            const labels = res.data.map(item => item.month);
            const counts = res.data.map(item => item.count);

            this.charts.timeline = new Chart(ctx, {
                type: 'line',
                data: {
                    labels: labels,
                    datasets: [{
                        label: 'Registrations',
                        data: counts,
                        borderColor: '#2d1b69',
                        backgroundColor: 'rgba(45, 27, 105, 0.1)',
                        fill: true,
                        tension: 0.4
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    scales: {
                        y: { beginAtZero: true }
                    }
                }
            });
        }
    },

    // Chart 3: Affiliation
    async renderAffiliationStatusBreakdown() {
        const ctx = document.getElementById('chart-affiliation');
        if (!ctx) return;

        const res = await App.api('/api/reports/affiliations-summary');
        if (res && res.success) {
            const labels = res.data.map(item => item.affiliation_status);
            const counts = res.data.map(item => item.count);

            this.charts.affiliation = new Chart(ctx, {
                type: 'doughnut',
                data: {
                    labels: labels,
                    datasets: [{
                        data: counts,
                        backgroundColor: ['#e53e3e', '#dd6b20', '#38a169'] // Non-Affiliated, Pending, Affiliated Member
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: {
                        legend: { position: 'bottom' }
                    }
                }
            });
        }
    },

    // Chart 4: Year of Study
    async renderYearStudyDistribution() {
        const ctx = document.getElementById('chart-year');
        if (!ctx) return;

        const res = await App.api('/api/reports/by-year');
        if (res && res.success) {
            const labels = res.data.map(item => item.year_of_study);
            const counts = res.data.map(item => item.count);

            this.charts.year = new Chart(ctx, {
                type: 'pie',
                data: {
                    labels: labels,
                    datasets: [{
                        data: counts,
                        backgroundColor: ['#2d1b69', '#f5a623', '#3182ce', '#38a169', '#e2e8f0']
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: {
                        legend: { position: 'bottom' }
                    }
                }
            });
        }
    },

    // Chart 5: Revenue Timeline
    async renderRevenueCollected() {
        const ctx = document.getElementById('chart-revenue');
        if (!ctx) return;

        const res = await App.api('/api/reports/revenue');
        if (res && res.success) {
            const labels = res.data.map(item => item.month);
            const totals = res.data.map(item => item.total);

            this.charts.revenue = new Chart(ctx, {
                type: 'line',
                data: {
                    labels: labels,
                    datasets: [{
                        label: 'Affiliation Fee Collections (ZMW)',
                        data: totals,
                        borderColor: '#f5a623',
                        backgroundColor: 'rgba(245, 166, 35, 0.1)',
                        fill: true,
                        tension: 0.2
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false
                }
            });
        }
    },

    // Chart 6: Popular targets
    async renderPopularTargetOrgs() {
        const ctx = document.getElementById('chart-organizations');
        if (!ctx) return;

        const res = await App.api('/api/reports/organizations');
        if (res && res.success) {
            const labels = res.data.map(item => item.name);
            const counts = res.data.map(item => item.count);

            this.charts.organizations = new Chart(ctx, {
                type: 'bar',
                data: {
                    labels: labels,
                    datasets: [{
                        label: 'Students Applying',
                        data: counts,
                        backgroundColor: '#3182ce',
                        borderRadius: 4
                    }]
                },
                options: {
                    indexAxis: 'y',
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: {
                        legend: { display: false }
                    }
                }
            });
        }
    },

    // Chart 7: Document Completion Stats
    async renderDocumentStatus() {
        const ctx = document.getElementById('chart-documents');
        if (!ctx) return;

        const res = await App.api('/api/reports/documents-summary');
        if (res && res.success) {
            const labels = res.data.map(item => item.doc_type.toUpperCase());
            const counts = res.data.map(item => item.count);

            this.charts.documents = new Chart(ctx, {
                type: 'bar',
                data: {
                    labels: labels,
                    datasets: [{
                        label: 'Files Submitted',
                        data: counts,
                        backgroundColor: '#38a169',
                        borderRadius: 4
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: {
                        legend: { display: false }
                    }
                }
            });
        }
    },

    // Chart 8: Queries Status Breakdown
    async renderQueriesStatus() {
        const ctx = document.getElementById('chart-queries');
        if (!ctx) return;

        const res = await App.api('/api/reports/queries-summary');
        if (res && res.success) {
            const labels = res.data.map(item => item.status.toUpperCase());
            const counts = res.data.map(item => item.count);

            this.charts.queries = new Chart(ctx, {
                type: 'doughnut',
                data: {
                    labels: labels,
                    datasets: [{
                        data: counts,
                        backgroundColor: ['#dd6b20', '#38a169', '#cbd5e0'] // PENDING, RESPONDED, CLOSED
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false
                }
            });
        }
    }
};
