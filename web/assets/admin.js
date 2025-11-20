const API_URL = 'http://localhost:3000/api';
const token = localStorage.getItem('token');
const headers = {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${token}`
};

// Check authentication
if (!api.isAuthenticated()) {
    window.location.href = '/login.html';
}

// Navigation
document.querySelectorAll('.sidebar a').forEach(link => {
    link.addEventListener('click', (e) => {
        if (link.getAttribute('href').startsWith('#')) {
            e.preventDefault();
            const view = link.getAttribute('href').substring(1);
            showView(view);
            
            document.querySelectorAll('.sidebar a').forEach(l => l.classList.remove('active'));
            link.classList.add('active');
        }
    });
});

function showView(viewName) {
    document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
    const view = document.getElementById(`${viewName}-view`);
    if (view) {
        view.classList.add('active');
        loadViewData(viewName);
    }
}

function loadViewData(viewName) {
    switch(viewName) {
        case 'dashboard': loadModule('dashboard'); break;
        case 'pppoe': loadModule('pppoe'); break;
        case 'olt': loadONU(); break;
        case 'fiber-map': 
            if (typeof loadFiberMap === 'function') {
                loadFiberMap(); 
            } else {
                console.warn('Fiber map not available');
            }
            break;
        case 'billing': loadBilling(); break;
        case 'settings': loadSettings(); break;
        case 'logs': loadLogs(); break;
    }
}

// Module Loader
async function loadModule(moduleName) {
    const container = document.getElementById(`${moduleName}-view`);
    if (!container) {
        console.error(`Container for ${moduleName} not found`);
        return;
    }
    
    try {
        // Load HTML
        const htmlRes = await fetch(`/modules/${moduleName}/index.html`);
        if (!htmlRes.ok) throw new Error(`Failed to load ${moduleName} HTML`);
        const html = await htmlRes.text();
        container.innerHTML = html;
        
        // Load CSS
        let styleLink = document.getElementById(`${moduleName}-style`);
        if (!styleLink) {
            styleLink = document.createElement('link');
            styleLink.id = `${moduleName}-style`;
            styleLink.rel = 'stylesheet';
            styleLink.href = `/modules/${moduleName}/style.css`;
            document.head.appendChild(styleLink);
        }
        
        // Load JS
        let script = document.getElementById(`${moduleName}-script`);
        if (script) {
            script.remove();
        }
        
        script = document.createElement('script');
        script.id = `${moduleName}-script`;
        script.src = `/modules/${moduleName}/logic.js?t=${Date.now()}`;
        document.body.appendChild(script);
        
        console.log(`✅ Module ${moduleName} loaded`);
    } catch (error) {
        console.error(`Failed to load module ${moduleName}:`, error);
        container.innerHTML = `<div class="error">Failed to load ${moduleName} module</div>`;
    }
}

// Dashboard and PPPoE are now loaded via module loader

// Legacy function for backward compatibility
async function loadPPPoE() {
    try {
        const response = await api.get('/pppoe/users');
        const users = response.data;
        
        const tbody = document.querySelector('#pppoe-table tbody');
        tbody.innerHTML = users.map(u => `
            <tr>
                <td>${u.username}</td>
                <td>${u.router || 'N/A'}</td>
                <td>${u.status}</td>
                <td>${u.ip_addr || 'N/A'}</td>
                <td>${u.package || 'N/A'}</td>
                <td>
                    <button class="btn-action btn-success" onclick="activateUser('${u.username}')">Activate</button>
                    <button class="btn-action btn-danger" onclick="isolateUser('${u.username}')">Isolate</button>
                </td>
            </tr>
        `).join('');
    } catch (error) {
        console.error('Load PPPoE error:', error);
    }
}

async function loadONU() {
    try {
        const response = await api.get('/onu/all');
        const onus = response.data;
        
        const tbody = document.querySelector('#onu-table tbody');
        tbody.innerHTML = onus.map(o => `
            <tr>
                <td>${o.sn}</td>
                <td>${o.olt_name}</td>
                <td>${o.pon_id}</td>
                <td>${o.signal} dBm</td>
                <td>${o.status}</td>
                <td>${o.pppoe_user || 'N/A'}</td>
            </tr>
        `).join('');
    } catch (error) {
        console.error('Load ONU error:', error);
    }
}

async function loadBilling() {
    try {
        const response = await api.get('/billing/unpaid');
        const invoices = response.data;
        
        const tbody = document.querySelector('#billing-table tbody');
        tbody.innerHTML = invoices.map(inv => `
            <tr>
                <td>${inv.invoice_id}</td>
                <td>${inv.username}</td>
                <td>Rp ${inv.amount.toLocaleString()}</td>
                <td>${inv.month}</td>
                <td>${inv.status}</td>
                <td>
                    <button class="btn-action btn-success" onclick="markPaid('${inv.invoice_id}')">Mark Paid</button>
                </td>
            </tr>
        `).join('');
    } catch (error) {
        console.error('Load billing error:', error);
    }
}

async function loadLogs() {
    try {
        const source = document.getElementById('log-source')?.value || '';
        const url = source ? `/logs?source=${source}` : `/logs`;
        const response = await api.get(url);
        const logs = response.data;
        
        const tbody = document.querySelector('#logs-table tbody');
        tbody.innerHTML = logs.map(log => `
            <tr>
                <td>${new Date(log.created_at).toLocaleString()}</td>
                <td>${log.source}</td>
                <td>${log.type}</td>
                <td>${log.message}</td>
            </tr>
        `).join('');
    } catch (error) {
        console.error('Load logs error:', error);
    }
}

async function syncPPPoE() {
    const router = prompt('Enter router name:');
    if (!router) return;
    
    try {
        const result = await api.post(`/pppoe/sync/${router}`);
        alert(`Synced ${result.data.count} users`);
        if (window.PPPoEModule) {
            PPPoEModule.refresh();
        } else {
            loadPPPoE();
        }
    } catch (error) {
        alert('Sync failed: ' + error.message);
    }
}

async function activateUser(username) {
    try {
        await api.post(`/pppoe/activate/${username}`);
        alert('User activated');
        loadPPPoE();
    } catch (error) {
        alert('Activation failed: ' + error.message);
    }
}

async function isolateUser(username) {
    if (!confirm(`Isolate user ${username}?`)) return;
    
    try {
        await api.post(`/pppoe/isolate/${username}`);
        alert('User isolated');
        loadPPPoE();
    } catch (error) {
        alert('Isolation failed: ' + error.message);
    }
}

async function scanOLT() {
    const olt = prompt('Enter OLT name:');
    if (!olt) return;
    
    try {
        const res = await fetch(`${API_URL}/olt/scan/${olt}`, { method: 'POST', headers });
        const result = await res.json();
        alert(`Scanned ${result.count} ONUs`);
        loadONU();
    } catch (error) {
        alert('Scan failed: ' + error.message);
    }
}

async function generateInvoices() {
    if (!confirm('Generate monthly invoices?')) return;
    
    try {
        const res = await fetch(`${API_URL}/billing/generate`, { method: 'POST', headers });
        const result = await res.json();
        alert(`Generated ${result.count} invoices`);
        loadBilling();
    } catch (error) {
        alert('Generation failed: ' + error.message);
    }
}

async function markPaid(invoiceId) {
    try {
        await api.post(`/billing/pay/${invoiceId}`, { method: 'manual' });
        alert('Invoice marked as paid');
        loadBilling();
    } catch (error) {
        alert('Failed: ' + error.message);
    }
}

function logout() {
    api.logout();
}

// Load dashboard module on init
loadModule('dashboard');


// ============ SETTINGS FUNCTIONS ============
async function loadSettings() {
    await loadRouters();
    await loadOLTs();
}

async function loadRouters() {
    try {
        const response = await api.get('/routers');
        const routers = response.data;
        
        const tbody = document.querySelector('#routers-table tbody');
        tbody.innerHTML = routers.map(r => `
            <tr>
                <td>${r.name}</td>
                <td>${r.ip}</td>
                <td>${r.api_port}</td>
                <td>${r.username || 'admin'}</td>
                <td><span class="status-badge status-${r.status}">${r.status}</span></td>
                <td>${r.last_update ? new Date(r.last_update).toLocaleString() : 'Never'}</td>
                <td>
                    <button class="btn-action btn-success" onclick="testRouter('${r.name}')">Test</button>
                    <button class="btn-action btn-danger" onclick="deleteRouter('${r.name}')">Delete</button>
                </td>
            </tr>
        `).join('');
    } catch (error) {
        console.error('Load routers error:', error);
    }
}

async function loadOLTs() {
    try {
        const response = await api.get('/olt/list');
        const olts = response.data;
        
        const tbody = document.querySelector('#olts-table tbody');
        tbody.innerHTML = olts.map(o => `
            <tr>
                <td>${o.olt_name}</td>
                <td>${o.vendor}</td>
                <td>${o.ip}</td>
                <td>${o.type.toUpperCase()}</td>
                <td><span class="status-badge status-${o.status}">${o.status}</span></td>
                <td>${o.last_scan ? new Date(o.last_scan).toLocaleString() : 'Never'}</td>
                <td>
                    <button class="btn-action btn-success" onclick="scanOLTNow('${o.olt_name}')">Scan</button>
                    <button class="btn-action btn-danger" onclick="deleteOLT('${o.olt_name}')">Delete</button>
                </td>
            </tr>
        `).join('');
    } catch (error) {
        console.error('Load OLTs error:', error);
    }
}

function showAddRouterModal() {
    document.getElementById('modal-add-router').style.display = 'block';
}

function showAddOLTModal() {
    document.getElementById('modal-add-olt').style.display = 'block';
}

function closeModal(modalId) {
    document.getElementById(modalId).style.display = 'none';
}

async function addRouter(event) {
    event.preventDefault();
    const form = event.target;
    const data = {
        name: form.name.value,
        ip: form.ip.value,
        api_port: form.api_port.value,
        username: form.username.value,
        secret: form.secret.value
    };
    
    try {
        await api.post('/routers', data);
        alert('Router added successfully!');
        closeModal('modal-add-router');
        form.reset();
        loadRouters();
    } catch (error) {
        alert('Failed: ' + error.message);
    }
}

async function addOLT(event) {
    event.preventDefault();
    const form = event.target;
    const data = {
        olt_name: form.olt_name.value,
        vendor: form.vendor.value,
        ip: form.ip.value,
        model: form.model.value,
        type: form.type.value,
        username: form.username.value,
        password: form.password.value
    };
    
    try {
        await api.post('/olt/add', data);
        alert('OLT added successfully!');
        closeModal('modal-add-olt');
        form.reset();
        loadOLTs();
    } catch (error) {
        alert('Failed: ' + error.message);
    }
}

async function testRouter(name) {
    try {
        const result = await api.post(`/routers/test/${name}`);
        
        if (result.success) {
            alert(`✅ Connection successful!\nUsers found: ${result.data.count}`);
        } else {
            alert(`❌ Connection failed: ${result.error}`);
        }
        loadRouters();
    } catch (error) {
        alert('Test failed: ' + error.message);
    }
}

async function deleteRouter(name) {
    if (!confirm(`Delete router ${name}?`)) return;
    
    try {
        const res = await fetch(`${API_URL}/routers/${name}`, { method: 'DELETE', headers });
        if (res.ok) {
            alert('Router deleted');
            loadRouters();
        }
    } catch (error) {
        alert('Delete failed: ' + error.message);
    }
}

async function scanOLTNow(oltName) {
    try {
        const result = await api.post(`/olt/scan/${oltName}`);
        alert(`Scanned ${result.data.count} ONUs from ${oltName}`);
        loadOLTs();
    } catch (error) {
        alert('Scan failed: ' + error.message);
    }
}

async function deleteOLT(oltName) {
    if (!confirm(`Delete OLT ${oltName}?`)) return;
    
    try {
        const res = await fetch(`${API_URL}/olt/${oltName}`, { method: 'DELETE', headers });
        if (res.ok) {
            alert('OLT deleted');
            loadOLTs();
        }
    } catch (error) {
        alert('Delete failed: ' + error.message);
    }
}

// Close modal when clicking outside
window.onclick = function(event) {
    if (event.target.classList.contains('modal')) {
        event.target.style.display = 'none';
    }
}


// ========== WHATSAPP BOT FUNCTIONS ==========
async function loadWhatsAppStatus() {
    try {
        const res = await fetch(`${API_URL}/whatsapp/status`, { headers });
        const data = await res.json();
        
        document.getElementById('wa-status').textContent = data.connected ? 'Connected' : 'Disconnected';
        document.getElementById('wa-status').className = `badge ${data.connected ? 'badge-success' : 'badge-danger'}`;
        document.getElementById('wa-phone').textContent = data.phone || '-';
        document.getElementById('wa-connected').textContent = data.connected ? 'Yes' : 'No';
    } catch (error) {
        console.error('Failed to load WhatsApp status:', error);
        document.getElementById('wa-status').textContent = 'Error';
        document.getElementById('wa-status').className = 'badge badge-danger';
    }
}

async function reconnectWhatsApp() {
    if (!confirm('Reconnect WhatsApp bot?')) return;
    
    try {
        const res = await fetch(`${API_URL}/whatsapp/reconnect`, { 
            method: 'POST',
            headers 
        });
        const data = await res.json();
        alert(data.message || 'WhatsApp reconnecting...');
        setTimeout(loadWhatsAppStatus, 2000);
    } catch (error) {
        alert('Failed to reconnect: ' + error.message);
    }
}

async function scanWhatsAppQR() {
    try {
        const res = await fetch(`${API_URL}/whatsapp/qr`, { headers });
        const data = await res.json();
        
        if (data.qr) {
            document.getElementById('wa-qr-container').style.display = 'block';
            document.getElementById('wa-qr-code').innerHTML = `<img src="${data.qr}" alt="QR Code" style="max-width:300px;">`;
        } else {
            alert('QR Code not available. Bot might be already connected.');
        }
    } catch (error) {
        alert('Failed to get QR code: ' + error.message);
    }
}

async function testWhatsAppMessage() {
    const phone = prompt('Enter phone number (with country code, e.g., 628123456789):');
    if (!phone) return;
    
    const message = prompt('Enter test message:', 'Hello from SmartNet ISP!');
    if (!message) return;
    
    try {
        const res = await fetch(`${API_URL}/whatsapp/send`, {
            method: 'POST',
            headers,
            body: JSON.stringify({ phone, message })
        });
        const data = await res.json();
        alert(data.success ? 'Message sent!' : 'Failed: ' + data.error);
    } catch (error) {
        alert('Failed to send message: ' + error.message);
    }
}

// Load WhatsApp status when settings view is shown
if (document.getElementById('settings-view')) {
    setInterval(() => {
        if (document.getElementById('settings-view').style.display !== 'none') {
            loadWhatsAppStatus();
        }
    }, 5000);
}
