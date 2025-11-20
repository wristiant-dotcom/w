const API_URL = 'http://localhost:3000/api';
let token = localStorage.getItem('token');
let user = JSON.parse(localStorage.getItem('user'));

if (!token || !user) {
    window.location.href = '/login.html';
}

const headers = {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${token}`
};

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
        case 'info': loadInfo(); break;
        case 'billing': loadBilling(); break;
    }
}

async function loadInfo() {
    try {
        const res = await fetch(`${API_URL}/pppoe/user/${user.username}`, { headers });
        const pppoe = await res.json();
        
        document.getElementById('pppoe-username').textContent = pppoe.username;
        document.getElementById('pppoe-package').textContent = pppoe.package || 'N/A';
        document.getElementById('pppoe-status').textContent = pppoe.status;
        document.getElementById('pppoe-ip').textContent = pppoe.ip_addr || 'Offline';
        document.getElementById('pppoe-expired').textContent = pppoe.expired || 'N/A';
        
        if (pppoe.ont_sn) {
            document.getElementById('onu-sn').textContent = pppoe.ont_sn;
        }
    } catch (error) {
        console.error('Load info error:', error);
    }
}

async function loadBilling() {
    try {
        const res = await fetch(`${API_URL}/billing/user/${user.username}`, { headers });
        const invoices = await res.json();
        
        const tbody = document.querySelector('#customer-billing-table tbody');
        tbody.innerHTML = invoices.map(inv => `
            <tr>
                <td>${inv.invoice_id}</td>
                <td>Rp ${inv.amount.toLocaleString()}</td>
                <td>${inv.month}</td>
                <td>${inv.status}</td>
            </tr>
        `).join('');
    } catch (error) {
        console.error('Load billing error:', error);
    }
}

function logout() {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    window.location.href = '/login.html';
}

loadInfo();
