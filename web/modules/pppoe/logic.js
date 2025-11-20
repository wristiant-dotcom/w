// PPPoE Real-Time Monitor Module
(function() {
    'use strict';
    
    let refreshInterval = null;
    let allUsers = [];
    let activeSessions = [];
    let ws = null;
    
    // Initialize module
    function init() {
        console.log('🎯 PPPoE module initializing...');
        
        // Load initial data
        loadPPPoEData();
        
        // Start auto-refresh (every 5 seconds)
        startAutoRefresh();
        
        // Connect WebSocket for real-time updates
        // DISABLED: Auto-refresh every 5s is sufficient
        // setTimeout(connectWebSocket, 1000);
        
        console.log('✅ PPPoE module initialized');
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
                console.log('✅ PPPoE WebSocket connected');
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
                console.log('⚠️ PPPoE WebSocket disconnected, reconnecting in 5s...');
                setTimeout(connectWebSocket, 5000);
            };
            
            ws.onerror = (error) => {
                console.warn('PPPoE WebSocket error (will retry)');
                // Don't log full error object, it's not useful
            };
        } catch (error) {
            console.error('Failed to connect PPPoE WebSocket:', error.message);
            setTimeout(connectWebSocket, 5000);
        }
    }
    
    // Handle WebSocket messages
    function handleWebSocketMessage(message) {
        console.log('📡 WebSocket message:', message.event);
        
        switch (message.event) {
            case 'pppoe_live_updated':
                // Data changed on Mikrotik, reload everything
                console.log('🔄 Data changed, reloading...');
                loadPPPoEData();
                break;
                
            case 'pppoe_user_login':
            case 'pppoe_user_logout':
                // User login/logout, reload everything
                console.log('🔄 User login/logout, reloading...');
                loadPPPoEData();
                break;
        }
    }
    
    // Load all PPPoE data
    async function loadPPPoEData() {
        try {
            await Promise.all([
                loadPPPoEUsers(),
                loadActiveSessions(),
                loadRoutersList()
            ]);
            
            updateStats();
            updateRefreshIndicator(true);
        } catch (error) {
            console.error('PPPoE data load error:', error);
            updateRefreshIndicator(false);
        }
    }
    
    // Load PPPoE users - FROM MIKROTIK DIRECTLY
    async function loadPPPoEUsers() {
        try {
            // Get users from Live Monitor (direct from Mikrotik)
            const response = await fetch('/api/pppoe/live/users');
            const data = await response.json();
            
            if (data.success) {
                allUsers = data.data;
                console.log(`✅ Loaded ${allUsers.length} users from Mikrotik`);
            } else {
                throw new Error(data.error || 'Failed to load users');
            }
            
            renderUsersTable();
        } catch (error) {
            console.error('Load PPPoE users error:', error);
            const tbody = document.getElementById('pppoe-table-body');
            if (tbody) {
                tbody.innerHTML = '<tr><td colspan="8" class="loading">Failed to load users from Mikrotik</td></tr>';
            }
        }
    }
    
    // Load active sessions - FROM MIKROTIK DIRECTLY
    async function loadActiveSessions() {
        try {
            // Get sessions from Live Monitor (direct from Mikrotik)
            const response = await fetch('/api/pppoe/live/sessions');
            const data = await response.json();
            
            if (data.success) {
                activeSessions = data.data;
                console.log(`✅ Loaded ${activeSessions.length} active sessions from Mikrotik`);
            } else {
                throw new Error(data.error || 'Failed to load sessions');
            }
            
            renderActiveSessions();
        } catch (error) {
            console.error('Load active sessions error:', error);
            const container = document.getElementById('pppoe-sessions-container');
            if (container) {
                container.innerHTML = '<div class="loading">Failed to load sessions from Mikrotik</div>';
            }
        }
    }
    
    // Load routers list for filter
    async function loadRoutersList() {
        try {
            const response = await api.get('/routers');
            const routers = response.data;
            
            const select = document.getElementById('pppoe-router-filter');
            if (select) {
                const options = routers.map(r => 
                    `<option value="${r.name}">${r.name}</option>`
                ).join('');
                select.innerHTML = '<option value="">All Routers</option>' + options;
            }
        } catch (error) {
            console.error('Load routers error:', error);
        }
    }
    
    // Render users table
    function renderUsersTable() {
        const tbody = document.getElementById('pppoe-table-body');
        if (!tbody) return;
        
        if (allUsers.length === 0) {
            tbody.innerHTML = '<tr><td colspan="8" class="loading">No users found</td></tr>';
            return;
        }
        
        tbody.innerHTML = allUsers.map(user => `
            <tr data-username="${user.username}" data-status="${user.status}" data-router="${user.router || ''}">
                <td><strong>${user.username}</strong></td>
                <td>${user.router || 'N/A'}</td>
                <td><span class="status-badge status-${user.status}">${user.status}</span></td>
                <td>${user.ip_addr || '-'}</td>
                <td>${user.mac_addr || '-'}</td>
                <td>${user.package || 'N/A'}</td>
                <td>${user.last_online ? new Date(user.last_online).toLocaleString() : 'Never'}</td>
                <td>
                    <button class="btn-action btn-info" onclick="PPPoEModule.viewDetails('${user.username}')">👁️</button>
                    ${user.status === 'active' ? 
                        `<button class="btn-action btn-danger" onclick="PPPoEModule.isolateUser('${user.username}')">🚫</button>` :
                        `<button class="btn-action btn-success" onclick="PPPoEModule.activateUser('${user.username}')">✅</button>`
                    }
                </td>
            </tr>
        `).join('');
    }
    
    // Render active sessions
    function renderActiveSessions() {
        const container = document.getElementById('pppoe-sessions-container');
        if (!container) return;
        
        if (activeSessions.length === 0) {
            container.innerHTML = '<div class="loading">No active sessions</div>';
            return;
        }
        
        container.innerHTML = activeSessions.map(session => `
            <div class="session-card">
                <h3>🟢 ${session.username}</h3>
                <div class="session-info">
                    <span><strong>IP:</strong> ${session.ip_addr || 'N/A'}</span>
                    <span><strong>MAC:</strong> ${session.mac_addr || 'N/A'}</span>
                    <span><strong>Router:</strong> ${session.router || 'N/A'}</span>
                    <span><strong>Online:</strong> ${session.last_online ? new Date(session.last_online).toLocaleString() : 'N/A'}</span>
                </div>
            </div>
        `).join('');
    }
    
    // Update statistics - Get from Live Monitor (direct from Mikrotik)
    async function updateStats() {
        try {
            // Get live data from Mikrotik
            const response = await fetch('/api/pppoe/live/summary');
            const data = await response.json();
            
            if (data.success) {
                // Update with live data from Mikrotik
                safeUpdateElement('pppoe-total-users', data.data.total_secrets);
                safeUpdateElement('pppoe-active-sessions', data.data.total_active);
                
                // Calculate offline (total - active)
                const offline = data.data.total_secrets - data.data.total_active;
                safeUpdateElement('pppoe-offline-users', offline);
                
                // Isolated from database
                const isolated = allUsers.filter(u => u.status === 'suspended').length;
                safeUpdateElement('pppoe-isolated-users', isolated);
            } else {
                // Fallback to database data
                const total = allUsers.length;
                const active = allUsers.filter(u => u.status === 'active').length;
                const offline = allUsers.filter(u => u.status === 'offline').length;
                const isolated = allUsers.filter(u => u.status === 'suspended').length;
                
                safeUpdateElement('pppoe-total-users', total);
                safeUpdateElement('pppoe-active-sessions', active);
                safeUpdateElement('pppoe-offline-users', offline);
                safeUpdateElement('pppoe-isolated-users', isolated);
            }
        } catch (error) {
            console.error('Failed to get live stats:', error);
            // Fallback to database data
            const total = allUsers.length;
            const active = allUsers.filter(u => u.status === 'active').length;
            const offline = allUsers.filter(u => u.status === 'offline').length;
            const isolated = allUsers.filter(u => u.status === 'suspended').length;
            
            safeUpdateElement('pppoe-total-users', total);
            safeUpdateElement('pppoe-active-sessions', active);
            safeUpdateElement('pppoe-offline-users', offline);
            safeUpdateElement('pppoe-isolated-users', isolated);
        }
    }
    
    // Filter table
    function filterTable() {
        const searchTerm = document.getElementById('pppoe-search')?.value.toLowerCase() || '';
        const statusFilter = document.getElementById('pppoe-status-filter')?.value || '';
        const routerFilter = document.getElementById('pppoe-router-filter')?.value || '';
        
        const rows = document.querySelectorAll('#pppoe-table-body tr');
        
        rows.forEach(row => {
            const username = row.dataset.username?.toLowerCase() || '';
            const status = row.dataset.status || '';
            const router = row.dataset.router || '';
            
            const matchSearch = username.includes(searchTerm);
            const matchStatus = !statusFilter || status === statusFilter;
            const matchRouter = !routerFilter || router === routerFilter;
            
            if (matchSearch && matchStatus && matchRouter) {
                row.classList.remove('hidden');
            } else {
                row.classList.add('hidden');
            }
        });
    }
    
    // Sync all routers
    async function syncAll() {
        try {
            const response = await api.get('/routers');
            const routers = response.data;
            
            if (routers.length === 0) {
                alert('No routers configured');
                return;
            }
            
            let synced = 0;
            for (const router of routers) {
                try {
                    await api.post(`/pppoe/sync/${router.name}`);
                    synced++;
                } catch (error) {
                    console.error(`Sync ${router.name} failed:`, error);
                }
            }
            
            alert(`Synced ${synced}/${routers.length} routers`);
            await loadPPPoEData();
        } catch (error) {
            alert('Sync failed: ' + error.message);
        }
    }
    
    // Isolate user
    async function isolateUser(username) {
        if (!confirm(`Isolate user ${username}?`)) return;
        
        try {
            await api.post(`/pppoe/isolate/${username}`);
            alert(`User ${username} isolated`);
            await loadPPPoEData();
        } catch (error) {
            alert('Isolation failed: ' + error.message);
        }
    }
    
    // Activate user
    async function activateUser(username) {
        if (!confirm(`Activate user ${username}?`)) return;
        
        try {
            await api.post(`/pppoe/activate/${username}`);
            alert(`User ${username} activated`);
            await loadPPPoEData();
        } catch (error) {
            alert('Activation failed: ' + error.message);
        }
    }
    
    // View user details
    async function viewDetails(username) {
        try {
            const response = await api.get(`/pppoe/user/${username}`);
            const user = response.data;
            
            const details = `
Username: ${user.username}
Router: ${user.router || 'N/A'}
Status: ${user.status}
IP Address: ${user.ip_addr || 'N/A'}
MAC Address: ${user.mac_addr || 'N/A'}
Package: ${user.package || 'N/A'}
Expired: ${user.expired || 'N/A'}
Last Online: ${user.last_online ? new Date(user.last_online).toLocaleString() : 'Never'}
            `.trim();
            
            alert(details);
        } catch (error) {
            alert('Failed to load details: ' + error.message);
        }
    }
    
    // Refresh data
    async function refresh() {
        await loadPPPoEData();
    }
    
    // Start auto-refresh
    function startAutoRefresh() {
        if (refreshInterval) {
            clearInterval(refreshInterval);
        }
        
        refreshInterval = setInterval(() => {
            loadPPPoEData();
        }, 5000); // 5 seconds
        
        console.log('✅ PPPoE auto-refresh started (5s interval)');
    }
    
    // Stop auto-refresh
    function stopAutoRefresh() {
        if (refreshInterval) {
            clearInterval(refreshInterval);
            refreshInterval = null;
            console.log('⏹️ PPPoE auto-refresh stopped');
        }
    }
    
    // Update refresh indicator
    function updateRefreshIndicator(success) {
        const indicator = document.getElementById('pppoe-refresh-indicator');
        if (indicator) {
            indicator.style.color = success ? '#27ae60' : '#e74c3c';
        }
    }
    
    // Safe DOM update
    function safeUpdateElement(id, value) {
        const element = document.getElementById(id);
        if (element) {
            element.textContent = value;
        }
    }
    
    // Export module functions
    window.PPPoEModule = {
        init,
        refresh,
        syncAll,
        isolateUser,
        activateUser,
        viewDetails,
        filterTable,
        startAutoRefresh,
        stopAutoRefresh
    };
    
    // Auto-initialize when DOM is ready
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
    
})();
