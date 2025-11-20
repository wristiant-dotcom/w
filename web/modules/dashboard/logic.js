// Dashboard Logic Module
(function() {
    'use strict';
    
    let refreshInterval = null;
    let chartData = {
        download: [],
        upload: [],
        labels: []
    };
    let chart = null;
    let ws = null;

    // Wait for DOM to be ready
    function initDashboard() {
        console.log('🎯 Dashboard module initializing...');
        
        // Initialize chart
        initBandwidthChart();
        
        // Load initial data
        loadDashboardData();
        
        // Start auto-refresh
        startAutoRefresh();
        
        // Connect WebSocket for real-time updates
        // DISABLED: Auto-refresh every 5s is sufficient
        // setTimeout(connectWebSocket, 1000);
        
        console.log('✅ Dashboard module initialized');
    }
    
    // Connect to WebSocket for real-time updates
    function connectWebSocket() {
        try {
            const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
            const wsUrl = `${protocol}//${window.location.host}/ws/pppoe`;
            
            // Close existing connection if any
            if (ws && ws.readyState === WebSocket.OPEN) {
                ws.close();
            }
            
            ws = new WebSocket(wsUrl);
            
            ws.onopen = () => {
                console.log('✅ Dashboard WebSocket connected');
            };
            
            ws.onmessage = (event) => {
                try {
                    const message = JSON.parse(event.data);
                    handleWebSocketMessage(message);
                } catch (err) {
                    console.error('Failed to parse WebSocket message:', err);
                }
            };
            
            ws.onclose = () => {
                console.log('⚠️ Dashboard WebSocket disconnected, reconnecting in 5s...');
                setTimeout(connectWebSocket, 5000);
            };
            
            ws.onerror = (error) => {
                console.warn('Dashboard WebSocket error (will retry)');
                // Don't log full error object, it's not useful
            };
        } catch (error) {
            console.error('Failed to connect Dashboard WebSocket:', error.message);
            setTimeout(connectWebSocket, 5000);
        }
    }
    
    // Handle WebSocket messages
    function handleWebSocketMessage(message) {
        console.log('📡 Dashboard WebSocket message:', message.event);
        
        switch (message.event) {
            case 'pppoe_live_updated':
            case 'pppoe_user_login':
            case 'pppoe_user_logout':
                // PPPoE data changed, update stats
                console.log('🔄 PPPoE data changed, updating dashboard...');
                updateDashboardStats();
                break;
        }
    }

    // Load all dashboard data
    async function loadDashboardData() {
        try {
            await Promise.all([
                updateDashboardStats(),
                updateRouterHealth(),
                updateONTSummary(),
                updateBillingSummary(),
                updateRecentActivity(),
                loadInterfaces() // Load interface list
            ]);
            
            // Update refresh indicator
            const indicator = document.getElementById('refreshIndicator');
            if (indicator) {
                indicator.style.color = '#27ae60';
            }
        } catch (error) {
            console.error('Dashboard load error:', error);
            const indicator = document.getElementById('refreshIndicator');
            if (indicator) {
                indicator.style.color = '#e74c3c';
            }
        }
    }

    // Update dashboard statistics - FROM MIKROTIK LIVE
    async function updateDashboardStats() {
        try {
            // Get PPPoE stats from Live Monitor (direct from Mikrotik)
            const pppoeResponse = await fetch('/api/pppoe/live/summary');
            const pppoeData = await pppoeResponse.json();
            
            let totalUsers = 0;
            let activeUsers = 0;
            
            if (pppoeData.success) {
                totalUsers = pppoeData.data.total_secrets;
                activeUsers = pppoeData.data.total_active;
                console.log(`✅ PPPoE from Mikrotik: ${totalUsers} users, ${activeUsers} active`);
            }
            
            // Get other stats from database
            const response = await api.get('/dashboard/stats');
            const stats = response.data;
            
            // Update DOM safely - PPPoE from Mikrotik, others from DB
            safeUpdateElement('totalUsers', totalUsers);
            safeUpdateElement('activeUsers', activeUsers);
            safeUpdateElement('totalONU', stats.totalONU || 0);
            safeUpdateElement('onlineONU', stats.onlineONU || 0);
            safeUpdateElement('unpaidInvoices', stats.unpaidInvoices || 0);
            safeUpdateElement('monthlyRevenue', `Rp ${(stats.monthlyRevenue || 0).toLocaleString()}`);
            
            // Update bandwidth with active connections
            await updateBandwidthStats(activeUsers);
            
        } catch (error) {
            console.error('Stats update error:', error);
        }
    }

    // Load interface list (only once)
    let interfacesLoaded = false;
    async function loadInterfaces() {
        // Only load once
        if (interfacesLoaded) return;
        
        try {
            const response = await fetch('/api/pppoe/live/interfaces');
            const data = await response.json();
            
            if (data.success && data.data.length > 0) {
                const selector = document.getElementById('interfaceSelector');
                if (selector) {
                    // Save current selection
                    const currentValue = selector.value;
                    
                    // Clear existing options except "All"
                    selector.innerHTML = '<option value="">All Interfaces (Total)</option>';
                    
                    // Add interfaces
                    data.data.forEach(iface => {
                        const option = document.createElement('option');
                        option.value = iface.name;
                        option.textContent = `${iface.name} (${iface.type}) - ${iface.router}`;
                        selector.appendChild(option);
                    });
                    
                    // Restore selection
                    if (currentValue) {
                        selector.value = currentValue;
                    }
                    
                    // Handle selection change
                    selector.onchange = () => {
                        console.log('Interface changed to:', selector.value || 'All');
                        updateBandwidthStats();
                    };
                    
                    interfacesLoaded = true;
                    console.log(`✅ Loaded ${data.data.length} interfaces from Mikrotik`);
                }
            }
        } catch (error) {
            console.error('Failed to load interfaces:', error);
        }
    }
    
    // Update bandwidth statistics - FROM MIKROTIK REAL TRAFFIC
    async function updateBandwidthStats(activeConnections = 0) {
        try {
            // Get selected interface
            const selector = document.getElementById('interfaceSelector');
            const selectedInterface = selector ? selector.value : '';
            
            // Get real traffic from Mikrotik
            const url = selectedInterface 
                ? `/api/pppoe/live/traffic?interface=${encodeURIComponent(selectedInterface)}`
                : '/api/pppoe/live/traffic';
                
            const trafficResponse = await fetch(url);
            const trafficData = await trafficResponse.json();
            
            let download = 0;
            let upload = 0;
            
            if (trafficData.success) {
                // SWAP: TX = Download (from internet to users), RX = Upload (from users to internet)
                download = parseFloat(trafficData.data.tx_mbps) || 0;
                upload = parseFloat(trafficData.data.rx_mbps) || 0;
                const ifaceName = trafficData.data.interface || 'all';
                console.log(`✅ Traffic [${ifaceName}]: ↓${download} Mbps ↑${upload} Mbps`);
            }
            
            safeUpdateElement('downloadSpeed', `${download.toFixed(2)} Mbps`);
            safeUpdateElement('uploadSpeed', `${upload.toFixed(2)} Mbps`);
            safeUpdateElement('activeConnections', activeConnections);
            
            // Update chart
            updateBandwidthChart(download, upload);
        } catch (error) {
            console.error('Failed to get traffic stats:', error);
            safeUpdateElement('downloadSpeed', '0.00 Mbps');
            safeUpdateElement('uploadSpeed', '0.00 Mbps');
            safeUpdateElement('activeConnections', activeConnections);
            updateBandwidthChart(0, 0);
        }
    }

    // Initialize bandwidth chart
    function initBandwidthChart() {
        const canvas = document.getElementById('liveChart');
        if (!canvas) {
            console.warn('Chart canvas not found');
            return;
        }
        
        const ctx = canvas.getContext('2d');
        chart = {
            canvas: canvas,
            ctx: ctx,
            width: canvas.width,
            height: canvas.height
        };
        
        // Initialize data arrays
        for (let i = 0; i < 60; i++) {
            chartData.download.push(0);
            chartData.upload.push(0);
            chartData.labels.push('');
        }
    }

    // Update bandwidth chart
    function updateBandwidthChart(download, upload) {
        if (!chart) return;
        
        // Add new data
        chartData.download.push(download);
        chartData.upload.push(upload);
        chartData.labels.push(new Date().toLocaleTimeString());
        
        // Keep only last 60 points
        if (chartData.download.length > 60) {
            chartData.download.shift();
            chartData.upload.shift();
            chartData.labels.shift();
        }
        
        // Draw chart
        drawChart();
    }

    // Draw chart on canvas
    function drawChart() {
        if (!chart) return;
        
        const ctx = chart.ctx;
        const width = chart.width;
        const height = chart.height;
        
        // Clear canvas
        ctx.clearRect(0, 0, width, height);
        
        // Draw background
        ctx.fillStyle = '#f8f9fa';
        ctx.fillRect(0, 0, width, height);
        
        // Draw grid
        ctx.strokeStyle = '#e0e0e0';
        ctx.lineWidth = 1;
        for (let i = 0; i < 5; i++) {
            const y = (height / 4) * i;
            ctx.beginPath();
            ctx.moveTo(0, y);
            ctx.lineTo(width, y);
            ctx.stroke();
        }
        
        // Draw download line
        drawLine(chartData.download, '#3498db', 2);
        
        // Draw upload line
        drawLine(chartData.upload, '#e74c3c', 2);
        
        // Draw legend
        ctx.fillStyle = '#3498db';
        ctx.fillRect(10, 10, 15, 15);
        ctx.fillStyle = '#2c3e50';
        ctx.font = '12px Arial';
        ctx.fillText('Download', 30, 22);
        
        ctx.fillStyle = '#e74c3c';
        ctx.fillRect(120, 10, 15, 15);
        ctx.fillStyle = '#2c3e50';
        ctx.fillText('Upload', 140, 22);
    }

    // Draw line on chart
    function drawLine(data, color, lineWidth) {
        if (!chart || data.length === 0) return;
        
        const ctx = chart.ctx;
        const width = chart.width;
        const height = chart.height;
        const maxValue = Math.max(...data, 100);
        const step = width / (data.length - 1);
        
        ctx.strokeStyle = color;
        ctx.lineWidth = lineWidth;
        ctx.beginPath();
        
        data.forEach((value, index) => {
            const x = index * step;
            const y = height - (value / maxValue) * height;
            
            if (index === 0) {
                ctx.moveTo(x, y);
            } else {
                ctx.lineTo(x, y);
            }
        });
        
        ctx.stroke();
    }

    // Update router health
    async function updateRouterHealth() {
        try {
            const response = await api.get('/routers');
            const routers = response.data;
            const container = document.getElementById('routerHealthContent');
            
            if (!container) return;
            
            if (routers.length === 0) {
                container.innerHTML = '<div class="loading">No routers configured</div>';
                return;
            }
            
            container.innerHTML = routers.map(router => `
                <div class="router-item">
                    <span class="router-name">${router.name}</span>
                    <span class="router-status ${router.status}">${router.status}</span>
                </div>
            `).join('');
            
        } catch (error) {
            console.error('Router health error:', error);
            const container = document.getElementById('routerHealthContent');
            if (container) {
                container.innerHTML = '<div class="loading">Failed to load</div>';
            }
        }
    }

    // Update ONT summary
    async function updateONTSummary() {
        try {
            const response = await api.get('/onu/all');
            const onus = response.data;
            const container = document.getElementById('ontSummaryContent');
            
            if (!container) return;
            
            const online = onus.filter(o => o.status === 'online').length;
            const offline = onus.filter(o => o.status === 'offline').length;
            const los = onus.filter(o => o.status === 'los').length;
            
            container.innerHTML = `
                <div class="ont-stat">
                    <span class="ont-stat-label">🟢 Online</span>
                    <span class="ont-stat-value">${online}</span>
                </div>
                <div class="ont-stat">
                    <span class="ont-stat-label">⚫ Offline</span>
                    <span class="ont-stat-value">${offline}</span>
                </div>
                <div class="ont-stat">
                    <span class="ont-stat-label">🔴 LOS</span>
                    <span class="ont-stat-value">${los}</span>
                </div>
                <div class="ont-stat">
                    <span class="ont-stat-label">📊 Total</span>
                    <span class="ont-stat-value">${onus.length}</span>
                </div>
            `;
            
        } catch (error) {
            console.error('ONT summary error:', error);
            const container = document.getElementById('ontSummaryContent');
            if (container) {
                container.innerHTML = '<div class="loading">Failed to load</div>';
            }
        }
    }

    // Update billing summary
    async function updateBillingSummary() {
        try {
            const response = await api.get('/billing/unpaid');
            const invoices = response.data;
            const container = document.getElementById('billingSummaryContent');
            
            if (!container) return;
            
            const total = invoices.reduce((sum, inv) => sum + parseFloat(inv.amount), 0);
            const overdue = invoices.filter(inv => inv.status === 'overdue').length;
            
            container.innerHTML = `
                <div class="billing-item">
                    <span class="billing-label">💰 Total Unpaid</span>
                    <span class="billing-value">Rp ${total.toLocaleString()}</span>
                </div>
                <div class="billing-item">
                    <span class="billing-label">📄 Invoices</span>
                    <span class="billing-value">${invoices.length}</span>
                </div>
                <div class="billing-item">
                    <span class="billing-label">⚠️ Overdue</span>
                    <span class="billing-value">${overdue}</span>
                </div>
            `;
            
        } catch (error) {
            console.error('Billing summary error:', error);
            const container = document.getElementById('billingSummaryContent');
            if (container) {
                container.innerHTML = '<div class="loading">Failed to load</div>';
            }
        }
    }

    // Update recent activity
    async function updateRecentActivity() {
        try {
            const response = await api.get('/logs?limit=5');
            const logs = response.data;
            const container = document.getElementById('recentActivityContent');
            
            if (!container) return;
            
            if (logs.length === 0) {
                container.innerHTML = '<div class="loading">No recent activity</div>';
                return;
            }
            
            container.innerHTML = logs.map(log => {
                const iconClass = log.type === 'error' ? 'error' : 
                                 log.type === 'warning' ? 'warning' : 'success';
                const icon = log.type === 'error' ? '❌' : 
                            log.type === 'warning' ? '⚠️' : '✅';
                
                return `
                    <div class="activity-item">
                        <div class="activity-icon ${iconClass}">${icon}</div>
                        <div class="activity-content">
                            <div class="activity-message">${log.message}</div>
                            <div class="activity-time">${new Date(log.created_at).toLocaleString()}</div>
                        </div>
                    </div>
                `;
            }).join('');
            
        } catch (error) {
            console.error('Recent activity error:', error);
            const container = document.getElementById('recentActivityContent');
            if (container) {
                container.innerHTML = '<div class="loading">Failed to load</div>';
            }
        }
    }

    // Safe DOM update
    function safeUpdateElement(id, value) {
        const element = document.getElementById(id);
        if (element) {
            element.textContent = value;
        } else {
            console.warn(`Element #${id} not found`);
        }
    }

    // Start auto-refresh
    function startAutoRefresh() {
        // Clear existing interval
        if (refreshInterval) {
            clearInterval(refreshInterval);
        }
        
        // Refresh every 5 seconds
        refreshInterval = setInterval(() => {
            loadDashboardData();
        }, 5000);
        
        console.log('✅ Auto-refresh started (5s interval)');
    }

    // Stop auto-refresh
    function stopAutoRefresh() {
        if (refreshInterval) {
            clearInterval(refreshInterval);
            refreshInterval = null;
            console.log('⏹️ Auto-refresh stopped');
        }
    }

    // Export functions
    window.DashboardModule = {
        init: initDashboard,
        refresh: loadDashboardData,
        startAutoRefresh: startAutoRefresh,
        stopAutoRefresh: stopAutoRefresh
    };

    // Auto-initialize when DOM is ready
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initDashboard);
    } else {
        initDashboard();
    }

})();
