// Fiber Map Module - Leaflet Version with Drag & Drop
(function() {
    'use strict';
    
    const API_URL = 'http://localhost:3000/api';
    const token = localStorage.getItem('token');
    const headers = {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
    };

    const mapElement = document.getElementById('fiber-map');
    
    // Check if map element exists
    if (!mapElement) {
        console.warn('Fiber map element not found');
        return;
    }

    let map = null;
    let onus = [];
    let markers = {};
    let selectedOnu = null;

    // Default center (Indonesia)
    const defaultCenter = [-6.2088, 106.8456]; // Jakarta
    const defaultZoom = 13;

    function initMap() {
        // Initialize Leaflet map
        map = L.map('fiber-map').setView(defaultCenter, defaultZoom);

        // Add OpenStreetMap tiles
        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
            attribution: '© OpenStreetMap contributors',
            maxZoom: 19
        }).addTo(map);

        console.log('Map initialized');
    }

    async function loadFiberMap() {
        try {
            console.log('Loading fiber map data...');
            const res = await fetch(`${API_URL}/onu/all`, { headers });
            
            if (!res.ok) {
                throw new Error(`HTTP ${res.status}: ${res.statusText}`);
            }
            
            const data = await res.json();
            console.log('Fiber map data received:', data);
            
            // Handle different response formats
            let onuList = [];
            if (Array.isArray(data)) {
                onuList = data;
            } else if (data.data && Array.isArray(data.data)) {
                onuList = data.data;
            } else if (data.onus && Array.isArray(data.onus)) {
                onuList = data.onus;
            }
            
            onus = onuList;
            console.log(`Loaded ${onus.length} ONUs`);
            
            if (onus.length === 0) {
                alert('No ONUs found. Add ONUs from OLT module first.');
                return;
            }
            
            // Clear existing markers
            Object.values(markers).forEach(marker => map.removeLayer(marker));
            markers = {};
            
            // Add markers for each ONU
            let hasValidLocation = false;
            onus.forEach((onu, idx) => {
                let lat, lng;
                
                if (onu.location_lat && onu.location_lng) {
                    lat = parseFloat(onu.location_lat);
                    lng = parseFloat(onu.location_lng);
                    hasValidLocation = true;
                } else {
                    // Auto-arrange around default center
                    const offset = 0.001;
                    const col = idx % 10;
                    const row = Math.floor(idx / 10);
                    lat = defaultCenter[0] + (row * offset);
                    lng = defaultCenter[1] + (col * offset);
                }
                
                addOnuMarker(onu, lat, lng);
            });
            
            // Fit map to show all markers
            if (hasValidLocation && Object.keys(markers).length > 0) {
                const group = L.featureGroup(Object.values(markers));
                map.fitBounds(group.getBounds().pad(0.1));
            }
            
        } catch (error) {
            console.error('Load fiber map error:', error);
            alert(`Error loading fiber map: ${error.message}`);
        }
    }

    function addOnuMarker(onu, lat, lng) {
        // Determine marker color based on status
        let color;
        if (onu.status === 'online') color = 'green';
        else if (onu.status === 'los' || onu.status === 'offline') color = 'red';
        else color = 'gray';
        
        // Create custom icon
        const icon = L.divIcon({
            className: 'custom-marker',
            html: `
                <div style="
                    background: ${color};
                    width: 24px;
                    height: 24px;
                    border-radius: 50%;
                    border: 3px solid white;
                    box-shadow: 0 2px 5px rgba(0,0,0,0.3);
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    color: white;
                    font-size: 10px;
                    font-weight: bold;
                ">
                    ${onu.sn ? onu.sn.substr(-2) : '??'}
                </div>
            `,
            iconSize: [24, 24],
            iconAnchor: [12, 12]
        });
        
        // Create marker
        const marker = L.marker([lat, lng], {
            icon: icon,
            draggable: true,
            title: onu.sn
        }).addTo(map);
        
        // Popup content
        const popupContent = `
            <div style="min-width: 200px;">
                <h4 style="margin: 0 0 10px 0; color: #333;">
                    📡 ${onu.sn || 'Unknown'}
                </h4>
                <div style="font-size: 13px; line-height: 1.6;">
                    <strong>Status:</strong> <span style="color: ${color};">●</span> ${onu.status || 'unknown'}<br>
                    <strong>OLT:</strong> ${onu.olt_name || 'N/A'}<br>
                    <strong>PON:</strong> ${onu.pon_id || 'N/A'}<br>
                    <strong>PPPoE:</strong> ${onu.pppoe_user || 'Not mapped'}<br>
                    <strong>ODP:</strong> ${onu.odp || '-'}<br>
                    <strong>ODC:</strong> ${onu.odc || '-'}<br>
                    <strong>Client:</strong> ${onu.client_name || '-'}<br>
                </div>
                <button onclick="editOnu('${onu.sn}')" style="
                    margin-top: 10px;
                    padding: 6px 12px;
                    background: #3498db;
                    color: white;
                    border: none;
                    border-radius: 4px;
                    cursor: pointer;
                    width: 100%;
                ">
                    ✏️ Edit Details
                </button>
            </div>
        `;
        
        marker.bindPopup(popupContent);
        
        // Handle drag end
        marker.on('dragend', async function(e) {
            const position = e.target.getLatLng();
            console.log(`ONU ${onu.sn} moved to:`, position);
            
            try {
                const res = await fetch(`${API_URL}/onu/location/${onu.sn}`, {
                    method: 'PUT',
                    headers,
                    body: JSON.stringify({
                        lat: position.lat,
                        lng: position.lng
                    })
                });
                
                if (res.ok) {
                    onu.location_lat = position.lat;
                    onu.location_lng = position.lng;
                    console.log(`✅ Location saved for ${onu.sn}`);
                } else {
                    alert('Failed to save location');
                }
            } catch (error) {
                console.error('Save location error:', error);
                alert('Error saving location: ' + error.message);
            }
        });
        
        markers[onu.sn] = marker;
    }

    window.editOnu = function(sn) {
        const onu = onus.find(o => o.sn === sn);
        if (!onu) return;
        
        selectedOnu = onu;
        showOnuEditModal(onu);
    };

    function showOnuEditModal(onu) {
        // Create modal if not exists
        let modal = document.getElementById('onu-edit-modal');
        if (!modal) {
            modal = document.createElement('div');
            modal.id = 'onu-edit-modal';
            modal.innerHTML = `
                <div class="modal-overlay" onclick="closeEditModal()"></div>
                <div class="modal-dialog">
                    <div class="modal-header">
                        <h3>✏️ Edit ONU Details</h3>
                        <button onclick="closeEditModal()" class="close-btn">×</button>
                    </div>
                    <div class="modal-body">
                        <div class="form-group">
                            <label>Serial Number:</label>
                            <input type="text" id="edit-sn" readonly>
                        </div>
                        <div class="form-group">
                            <label>ODP:</label>
                            <input type="text" id="edit-odp" placeholder="Enter ODP name">
                        </div>
                        <div class="form-group">
                            <label>ODC:</label>
                            <input type="text" id="edit-odc" placeholder="Enter ODC name">
                        </div>
                        <div class="form-group">
                            <label>Client Name:</label>
                            <input type="text" id="edit-client" placeholder="Enter client name">
                        </div>
                    </div>
                    <div class="modal-footer">
                        <button onclick="closeEditModal()" class="btn-secondary">Cancel</button>
                        <button onclick="saveOnuEdit()" class="btn-primary">💾 Save</button>
                    </div>
                </div>
            `;
            document.body.appendChild(modal);
            
            // Add styles
            const style = document.createElement('style');
            style.textContent = `
                #onu-edit-modal {
                    position: fixed;
                    top: 0;
                    left: 0;
                    width: 100%;
                    height: 100%;
                    z-index: 10000;
                    display: none;
                }
                #onu-edit-modal.show {
                    display: block;
                }
                .modal-overlay {
                    position: absolute;
                    top: 0;
                    left: 0;
                    width: 100%;
                    height: 100%;
                    background: rgba(0,0,0,0.5);
                }
                .modal-dialog {
                    position: absolute;
                    top: 50%;
                    left: 50%;
                    transform: translate(-50%, -50%);
                    background: white;
                    border-radius: 8px;
                    width: 90%;
                    max-width: 500px;
                    box-shadow: 0 4px 20px rgba(0,0,0,0.3);
                }
                .modal-header {
                    padding: 20px;
                    border-bottom: 1px solid #ddd;
                    display: flex;
                    justify-content: space-between;
                    align-items: center;
                }
                .modal-header h3 {
                    margin: 0;
                }
                .close-btn {
                    background: none;
                    border: none;
                    font-size: 28px;
                    cursor: pointer;
                    color: #999;
                }
                .modal-body {
                    padding: 20px;
                }
                .form-group {
                    margin-bottom: 15px;
                }
                .form-group label {
                    display: block;
                    margin-bottom: 5px;
                    font-weight: 600;
                    color: #666;
                }
                .form-group input {
                    width: 100%;
                    padding: 8px 12px;
                    border: 1px solid #ddd;
                    border-radius: 4px;
                    font-size: 14px;
                }
                .modal-footer {
                    padding: 15px 20px;
                    border-top: 1px solid #ddd;
                    display: flex;
                    justify-content: flex-end;
                    gap: 10px;
                }
                .btn-primary, .btn-secondary {
                    padding: 8px 20px;
                    border: none;
                    border-radius: 4px;
                    cursor: pointer;
                    font-size: 14px;
                    font-weight: 600;
                }
                .btn-primary {
                    background: #3498db;
                    color: white;
                }
                .btn-secondary {
                    background: #95a5a6;
                    color: white;
                }
            `;
            document.head.appendChild(style);
        }
        
        // Populate form
        document.getElementById('edit-sn').value = onu.sn;
        document.getElementById('edit-odp').value = onu.odp || '';
        document.getElementById('edit-odc').value = onu.odc || '';
        document.getElementById('edit-client').value = onu.client_name || '';
        
        // Show modal
        modal.classList.add('show');
    }

    window.closeEditModal = function() {
        document.getElementById('onu-edit-modal').classList.remove('show');
    };

    window.saveOnuEdit = async function() {
        if (!selectedOnu) return;
        
        const odp = document.getElementById('edit-odp').value;
        const odc = document.getElementById('edit-odc').value;
        const clientName = document.getElementById('edit-client').value;
        
        try {
            const res = await fetch(`${API_URL}/onu/update/${selectedOnu.sn}`, {
                method: 'PUT',
                headers,
                body: JSON.stringify({
                    odp,
                    odc,
                    client_name: clientName
                })
            });
            
            if (res.ok) {
                alert('✅ ONU details saved!');
                selectedOnu.odp = odp;
                selectedOnu.odc = odc;
                selectedOnu.client_name = clientName;
                closeEditModal();
                loadFiberMap(); // Reload
            } else {
                alert('❌ Failed to save');
            }
        } catch (error) {
            alert('Error: ' + error.message);
        }
    };

    // Initialize with delay to ensure DOM is ready
    function initialize() {
        console.log('Initializing fiber map...');
        
        if (typeof L === 'undefined') {
            console.error('❌ Leaflet library not loaded!');
            mapElement.innerHTML = '<div style="padding: 40px; text-align: center; color: red;">Error: Leaflet library not loaded. Please refresh the page.</div>';
            return;
        }
        
        if (!mapElement) {
            console.error('❌ Map element not found!');
            return;
        }
        
        try {
            initMap();
            loadFiberMap();
            
            // Expose to global
            window.loadFiberMap = loadFiberMap;
            
            // Auto refresh every 60 seconds
            setInterval(loadFiberMap, 60000);
            
            console.log('✅ Fiber map initialized successfully');
        } catch (error) {
            console.error('❌ Fiber map initialization error:', error);
            mapElement.innerHTML = `<div style="padding: 40px; text-align: center; color: red;">Error: ${error.message}</div>`;
        }
    }
    
    // Wait for DOM and Leaflet to be ready
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => {
            setTimeout(initialize, 500);
        });
    } else {
        setTimeout(initialize, 500);
    }

})();

