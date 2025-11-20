// OLT Module Logic
(function() {
    'use strict';

    let currentOLT = null;
    let currentPON = null;
    let ontData = [];
    let ws = null;
    let map = null;
    let markers = {};

    // Helper: Ensure element exists
    function ensureElement(id) {
        let el = document.getElementById(id);
        if (!el) {
            el = document.createElement('div');
            el.id = id;
            console.warn(`Element ${id} not found, created placeholder`);
        }
        return el;
    }

    // Initialize module
    async function init() {
        console.log('🚀 OLT Module initializing...');
        
        setupEventListeners();
        await loadOLTList();
        await loadStats();
        initWebSocket();
        initMap();
        
        console.log('✅ OLT Module ready');
    }

    // Setup event listeners
    function setupEventListeners() {
        const oltList = ensureElement('oltList');
        const ponList = ensureElement('ponList');
        const statusFilter = ensureElement('statusFilter');
        const searchOnt = ensureElement('searchOnt');
        const scanBtn = ensureElement('scanBtn');
        const refreshBtn = ensureElement('refreshBtn');

        oltList.addEventListener('change', onOLTChange);
        ponList.addEventListener('change', onPONChange);
        statusFilter.addEventListener('change', filterTable);
        searchOnt.addEventListener('input', filterTable);
        scanBtn.addEventListener('click', scanAllOLTs);
        refreshBtn.addEventListener('click', refreshData);
    }

    // Load OLT list
    async function loadOLTList() {
        try {
            const response = await api('/api/olt/list');
            if (response.success) {
                const oltList = ensureElement('oltList');
                oltList.innerHTML = '<option value="">-- Select OLT --</option>';
                
                response.data.forEach(olt => {
                    const option = document.createElement('option');
                    option.value = olt.olt_name;
                    option.textContent = `${olt.olt_name} (${olt.vendor} - ${olt.type})`;
                    oltList.appendChild(option);
                });
            }
        } catch (error) {
            console.error('Failed to load OLT list:', error);
            showNotification('Failed to load OLT list', 'error');
        }
    }

    // Load statistics
    async function loadStats() {
        try {
            const response = await api('/api/olt/stats');
            if (response.success) {
                updateStats(response.data);
            }
        } catch (error) {
            console.error('Failed to load stats:', error);
        }
    }

    // Update stats display
    function updateStats(stats) {
        ensureElement('statTotal').textContent = stats.total || 0;
        ensureElement('statOnline').textContent = stats.online || 0;
        ensureElement('statOffline').textContent = stats.offline || 0;
        ensureElement('statWarning').textContent = stats.warning || 0;
    }

    // OLT selection changed
    async function onOLTChange(e) {
        currentOLT = e.target.value;
        if (!currentOLT) {
            clearTable();
            return;
        }

        await loadOLTTree(currentOLT);
    }

    // Load OLT tree
    async function loadOLTTree(oltName) {
        try {
            showLoading();
            const response = await api(`/api/olt/${oltName}/tree`);
            
            if (response.success) {
                const tree = response.data;
                populatePONList(tree.pon);
                ontData = flattenTree(tree);
                renderTable(ontData);
                updateMapMarkers(ontData);
            }
        } catch (error) {
            console.error('Failed to load OLT tree:', error);
            showNotification('Failed to load OLT data', 'error');
        } finally {
            hideLoading();
        }
    }

    // Populate PON list
    function populatePONList(pons) {
        const ponList = ensureElement('ponList');
        ponList.innerHTML = '<option value="">-- All PONs --</option>';
        
        pons.forEach(pon => {
            const option = document.createElement('option');
            option.value = pon.pon_id;
            option.textContent = `PON ${pon.pon_id} (${pon.online}/${pon.total_ont})`;
            ponList.appendChild(option);
        });
    }

    // Flatten tree to ONT array
    function flattenTree(tree) {
        const onts = [];
        tree.pon.forEach(pon => {
            pon.onts.forEach(ont => {
                onts.push({
                    ...ont,
                    olt_name: tree.olt_name,
                    pon_id: pon.pon_id
                });
            });
        });
        return onts;
    }

    // PON selection changed
    function onPONChange(e) {
        currentPON = e.target.value;
        filterTable();
    }

    // Filter table
    function filterTable() {
        const statusFilter = ensureElement('statusFilter').value;
        const searchTerm = ensureElement('searchOnt').value.toLowerCase();
        
        let filtered = ontData;

        // Filter by PON
        if (currentPON) {
            filtered = filtered.filter(ont => ont.pon_id === currentPON);
        }

        // Filter by status
        if (statusFilter) {
            filtered = filtered.filter(ont => ont.status === statusFilter);
        }

        // Filter by search
        if (searchTerm) {
            filtered = filtered.filter(ont => 
                (ont.sn && ont.sn.toLowerCase().includes(searchTerm)) ||
                (ont.mac && ont.mac.toLowerCase().includes(searchTerm)) ||
                (ont.pppoe && ont.pppoe.toLowerCase().includes(searchTerm))
            );
        }

        renderTable(filtered);
    }

    // Render table
    function renderTable(data) {
        const tbody = ensureElement('ontTable').querySelector('tbody');
        if (!tbody) return;

        if (data.length === 0) {
            tbody.innerHTML = '<tr><td colspan="9" class="text-center text-muted">No ONTs found</td></tr>';
            return;
        }

        tbody.innerHTML = data.map(ont => `
            <tr>
                <td><strong>${ont.sn || ont.mac || 'N/A'}</strong></td>
                <td><span class="status-badge status-${ont.status}">${ont.status}</span></td>
                <td>${renderSignal(ont.signal)}</td>
                <td><small>${ont.rx_power || '-'} / ${ont.tx_power || '-'}</small></td>
                <td>${ont.pon_id}</td>
                <td>${ont.pppoe || '-'}</td>
                <td>${ont.odp || '-'}</td>
                <td>${ont.odc || '-'}</td>
                <td>
                    <button class="btn btn-sm btn-info" onclick="viewONT('${ont.sn}')">👁️</button>
                    <button class="btn btn-sm btn-success" onclick="setLocation('${ont.sn}')">📍</button>
                </td>
            </tr>
        `).join('');
    }

    // Render signal indicator
    function renderSignal(signal) {
        if (!signal) return '<span class="text-muted">-</span>';
        
        const value = parseFloat(signal);
        let level = 'critical';
        let width = 0;
        
        if (value >= -23) {
            level = 'good';
            width = 100;
        } else if (value >= -27) {
            level = 'warning';
            width = 60;
        } else {
            level = 'critical';
            width = 30;
        }

        return `
            <div class="signal-indicator">
                <span>${value.toFixed(1)} dBm</span>
                <div class="signal-bar">
                    <div class="signal-fill signal-${level}" style="width: ${width}%"></div>
                </div>
            </div>
        `;
    }

    // Clear table
    function clearTable() {
        const tbody = ensureElement('ontTable').querySelector('tbody');
        if (tbody) {
            tbody.innerHTML = '<tr><td colspan="9" class="text-center">Select an OLT to view ONTs</td></tr>';
        }
        
        const ponList = ensureElement('ponList');
        ponList.innerHTML = '<option value="">-- All PONs --</option>';
    }

    // Scan all OLTs
    async function scanAllOLTs() {
        try {
            const oltList = ensureElement('oltList');
            const options = Array.from(oltList.options).filter(o => o.value);
            
            if (options.length === 0) {
                showNotification('No OLTs configured', 'warning');
                return;
            }

            showNotification('Scanning all OLTs...', 'info');
            
            for (const option of options) {
                try {
                    await api(`/api/olt/scan/${option.value}`, { method: 'POST' });
                } catch (err) {
                    console.error(`Scan failed for ${option.value}:`, err);
                }
            }
            
            showNotification('Scan started for all OLTs', 'success');
        } catch (error) {
            console.error('Failed to scan OLTs:', error);
            showNotification('Failed to start scan', 'error');
        }
    }

    // Refresh data
    async function refreshData() {
        if (currentOLT) {
            await loadOLTTree(currentOLT);
        }
        await loadStats();
        showNotification('Data refreshed', 'success');
    }

    // Initialize WebSocket
    function initWebSocket() {
        const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
        const wsUrl = `${protocol}//${window.location.host}/ws/olt`;
        
        try {
            ws = new WebSocket(wsUrl);
            
            ws.onopen = () => {
                console.log('✅ OLT WebSocket connected');
            };
            
            ws.onmessage = (event) => {
                try {
                    const message = JSON.parse(event.data);
                    handleWSMessage(message);
                } catch (err) {
                    console.error('WS message parse error:', err);
                }
            };
            
            ws.onerror = (error) => {
                console.error('OLT WebSocket error:', error);
            };
            
            ws.onclose = () => {
                console.log('OLT WebSocket closed, reconnecting...');
                setTimeout(initWebSocket, 5000);
            };
        } catch (error) {
            console.error('Failed to initialize WebSocket:', error);
        }
    }

    // Handle WebSocket messages
    function handleWSMessage(message) {
        const { event, data } = message;
        
        switch (event) {
            case 'olt_scan_complete':
                if (data.oltName === currentOLT) {
                    loadOLTTree(currentOLT);
                }
                showNotification(`Scan complete: ${data.oltName}`, 'success');
                break;
                
            case 'stats_update':
                updateStats(data);
                break;
                
            case 'ont_alert':
                showNotification(`⚠️ ONT Alert: ${data.sn} - ${data.message}`, 'warning');
                break;
                
            case 'onu_updated':
                if (currentOLT) {
                    loadOLTTree(currentOLT);
                }
                break;
        }
    }

    // Initialize map
    function initMap() {
        const mapEl = ensureElement('ontMap');
        
        // Check if Leaflet is available
        if (typeof L === 'undefined') {
            mapEl.innerHTML = '<div style="padding: 20px; text-align: center;">Map library not loaded</div>';
            return;
        }

        try {
            map = L.map('ontMap').setView([-6.2088, 106.8456], 13);
            
            L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
                attribution: '© OpenStreetMap contributors'
            }).addTo(map);
            
            console.log('✅ Map initialized');
        } catch (error) {
            console.error('Failed to initialize map:', error);
            mapEl.innerHTML = '<div style="padding: 20px; text-align: center;">Map initialization failed</div>';
        }
    }

    // Update map markers
    function updateMapMarkers(onts) {
        if (!map) return;

        // Clear existing markers
        Object.values(markers).forEach(marker => map.removeLayer(marker));
        markers = {};

        // Add new markers
        onts.forEach(ont => {
            if (ont.location_lat && ont.location_lng) {
                const marker = L.marker([ont.location_lat, ont.location_lng])
                    .bindPopup(`
                        <strong>${ont.sn}</strong><br>
                        Status: ${ont.status}<br>
                        Signal: ${ont.signal} dBm<br>
                        ODP: ${ont.odp || 'N/A'}<br>
                        ODC: ${ont.odc || 'N/A'}
                    `)
                    .addTo(map);
                
                markers[ont.sn] = marker;
            }
        });
    }

    // View ONT details
    window.viewONT = async function(sn) {
        const ont = ontData.find(o => o.sn === sn);
        if (!ont) return;

        const modal = ensureElement('ontModal');
        const modalBody = ensureElement('ontModalBody');
        
        modalBody.innerHTML = `
            <div class="ont-details">
                <h4>${ont.sn}</h4>
                <table class="table">
                    <tr><td><strong>Status:</strong></td><td><span class="status-badge status-${ont.status}">${ont.status}</span></td></tr>
                    <tr><td><strong>Signal:</strong></td><td>${ont.signal || 'N/A'} dBm</td></tr>
                    <tr><td><strong>RX Power:</strong></td><td>${ont.rx_power || 'N/A'} dBm</td></tr>
                    <tr><td><strong>TX Power:</strong></td><td>${ont.tx_power || 'N/A'} dBm</td></tr>
                    <tr><td><strong>PON:</strong></td><td>${ont.pon_id}</td></tr>
                    <tr><td><strong>OLT:</strong></td><td>${ont.olt_name}</td></tr>
                    <tr><td><strong>PPPoE:</strong></td><td>${ont.pppoe || 'N/A'}</td></tr>
                    <tr><td><strong>ODP:</strong></td><td>${ont.odp || 'N/A'}</td></tr>
                    <tr><td><strong>ODC:</strong></td><td>${ont.odc || 'N/A'}</td></tr>
                    <tr><td><strong>Uptime:</strong></td><td>${ont.uptime || 'N/A'}</td></tr>
                </table>
            </div>
        `;
        
        modal.style.display = 'flex';
        
        // Close on click outside
        modal.onclick = (e) => {
            if (e.target === modal) {
                modal.style.display = 'none';
            }
        };
        
        // Close button
        modal.querySelector('.modal-close').onclick = () => {
            modal.style.display = 'none';
        };
    };

    // Set ONT location
    window.setLocation = async function(sn) {
        const lat = prompt('Enter Latitude:');
        const lng = prompt('Enter Longitude:');
        const odp = prompt('Enter ODP:');
        const odc = prompt('Enter ODC:');
        
        if (!lat || !lng) return;

        try {
            const response = await api(`/api/onu/location/${sn}`, {
                method: 'PUT',
                body: JSON.stringify({ lat: parseFloat(lat), lng: parseFloat(lng), odp, odc })
            });
            
            if (response.success) {
                showNotification('Location updated successfully', 'success');
                await refreshData();
            }
        } catch (error) {
            console.error('Failed to update location:', error);
            showNotification('Failed to update location', 'error');
        }
    };

    // Close ONT modal
    window.closeOntModal = function() {
        ensureElement('ontModal').style.display = 'none';
    };

    // Show loading
    function showLoading() {
        // Could add a loading overlay
    }

    // Hide loading
    function hideLoading() {
        // Remove loading overlay
    }

    // Show notification
    function showNotification(message, type = 'info') {
        console.log(`[${type.toUpperCase()}] ${message}`);
        // Could integrate with a toast notification system
        if (window.showToast) {
            window.showToast(message, type);
        }
    }

    // API wrapper
    async function api(url, options = {}) {
        const token = localStorage.getItem('token');
        const defaultOptions = {
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            }
        };
        
        const response = await fetch(url, { ...defaultOptions, ...options });
        return await response.json();
    }

    // Initialize on load
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
