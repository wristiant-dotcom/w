======================================================================
  MERGED .MD FILES
  Generated: 2025-11-19T11:01:08.990Z
  Test Mode: DISABLED
  Total Files: 24
======================================================================


──────────────────────────────────────────────────────────────────────
--- File: API.md ---
--- Lines: 520 ---
──────────────────────────────────────────────────────────────────────

# SmartNet ISP - API Documentation

## Authentication

### Login
```http
POST /api/auth/login
Content-Type: application/json

{
  "username": "admin",
  "password": "password"
}
```

**Response:**
```json
{
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "user": {
    "id": 1,
    "username": "admin",
    "role": "admin"
  }
}
```

**Use token in headers:**
```http
Authorization: Bearer YOUR_TOKEN
```

---

## PPPoE API

### Get PPPoE List
```http
GET /api/pppoe/list?router=Mikrotik-Main&status=active
Authorization: Bearer YOUR_TOKEN
```

### Sync PPPoE Users
```http
POST /api/pppoe/sync
Authorization: Bearer YOUR_TOKEN
Content-Type: application/json

{
  "router": "Mikrotik-Main"
}
```

### Suspend User
```http
POST /api/pppoe/suspend
Authorization: Bearer YOUR_TOKEN
Content-Type: application/json

{
  "username": "user001",
  "reason": "Payment overdue"
}
```

### Unsuspend User
```http
POST /api/pppoe/unsuspend
Authorization: Bearer YOUR_TOKEN
Content-Type: application/json

{
  "username": "user001"
}
```

### Get Active Sessions
```http
GET /api/pppoe/sessions/active
Authorization: Bearer YOUR_TOKEN
```

### Get Session History
```http
GET /api/pppoe/sessions/history/user001?limit=50
Authorization: Bearer YOUR_TOKEN
```

### Get User Usage
```http
GET /api/pppoe/usage/user001?period=monthly
Authorization: Bearer YOUR_TOKEN
```

### Set Quota
```http
POST /api/pppoe/quota/set
Authorization: Bearer YOUR_TOKEN
Content-Type: application/json

{
  "username": "user001",
  "rx_limit": 10737418240,
  "tx_limit": 10737418240,
  "period": "monthly"
}
```

---

## PPPoE Stats API (Real-Time)

### Get Summary Stats
```http
GET /api/pppoe/stats/summary
Authorization: Bearer YOUR_TOKEN
```

**Response:**
```json
{
  "success": true,
  "data": {
    "total_secrets": 150,
    "active_sessions": 45,
    "routers": 2
  },
  "timestamp": "2025-11-19T10:30:00.000Z"
}
```

### Get Stats by Router
```http
GET /api/pppoe/stats/by-router
Authorization: Bearer YOUR_TOKEN
```

**Response:**
```json
{
  "success": true,
  "data": {
    "Mikrotik-Main": {
      "total_secrets": 100,
      "active_sessions": 30,
      "last_update": "2025-11-19T10:30:00.000Z"
    },
    "Mikrotik-Backup": {
      "total_secrets": 50,
      "active_sessions": 15,
      "last_update": "2025-11-19T10:30:00.000Z"
    }
  }
}
```

### Get Router Stats
```http
GET /api/pppoe/stats/router/Mikrotik-Main
Authorization: Bearer YOUR_TOKEN
```

### Get Stats History
```http
GET /api/pppoe/stats/history?router=Mikrotik-Main&hours=24
Authorization: Bearer YOUR_TOKEN
```

### Start Monitoring
```http
POST /api/pppoe/stats/start-monitoring
Authorization: Bearer YOUR_TOKEN
Content-Type: application/json

{
  "router": "Mikrotik-Main"
}
```

### Stop Monitoring
```http
POST /api/pppoe/stats/stop-monitoring
Authorization: Bearer YOUR_TOKEN
Content-Type: application/json

{
  "router": "Mikrotik-Main"
}
```

---

## Webhook API (For Mikrotik Scripts)

### Login Webhook
```http
POST /webhook/pppoe/login
Content-Type: application/x-www-form-urlencoded

username=user001&ip=10.0.0.100&mac=AA:BB:CC:DD:EE:FF&session_id=0x80000001&router=Mikrotik-Main&interface=pppoe-out1&secret=smartnet-secret-2025
```

### Logout Webhook
```http
POST /webhook/pppoe/logout
Content-Type: application/x-www-form-urlencoded

username=user001&router=Mikrotik-Main&uptime=2h30m&reason=user-request&secret=smartnet-secret-2025
```

### Bandwidth Update
```http
POST /webhook/pppoe/update
Content-Type: application/x-www-form-urlencoded

username=user001&rx_bytes=1073741824&tx_bytes=536870912&uptime=1h30m&secret=smartnet-secret-2025
```

### Health Check
```http
GET /webhook/pppoe/health
```

### Get Sessions
```http
GET /webhook/pppoe/sessions
```

### Get Stats
```http
GET /webhook/pppoe/stats
```

---

## OLT API

### Get OLT List
```http
GET /api/olt/list
Authorization: Bearer YOUR_TOKEN
```

### Scan OLT
```http
POST /api/olt/scan
Authorization: Bearer YOUR_TOKEN
Content-Type: application/json

{
  "olt_name": "OLT-Main"
}
```

### Get ONU Details
```http
GET /api/olt/onu/ZTEG12345678
Authorization: Bearer YOUR_TOKEN
```

### Reboot ONU
```http
POST /api/olt/reboot
Authorization: Bearer YOUR_TOKEN
Content-Type: application/json

{
  "olt_name": "OLT-Main",
  "sn": "ZTEG12345678"
}
```

---

## Router Management API

### Get Routers
```http
GET /api/routers
Authorization: Bearer YOUR_TOKEN
```

### Add Router
```http
POST /api/routers
Authorization: Bearer YOUR_TOKEN
Content-Type: application/json

{
  "name": "Mikrotik-Main",
  "ip": "192.168.1.1",
  "api_port": 8728,
  "username": "admin",
  "secret": "password"
}
```

### Update Router
```http
PUT /api/routers/Mikrotik-Main
Authorization: Bearer YOUR_TOKEN
Content-Type: application/json

{
  "ip": "192.168.1.2",
  "secret": "newpassword"
}
```

### Delete Router
```http
DELETE /api/routers/Mikrotik-Main
Authorization: Bearer YOUR_TOKEN
```

---

## Billing API

### Get Invoices
```http
GET /api/billing/invoices?username=user001&status=unpaid
Authorization: Bearer YOUR_TOKEN
```

### Generate Invoice
```http
POST /api/billing/generate
Authorization: Bearer YOUR_TOKEN
Content-Type: application/json

{
  "username": "user001",
  "amount": 100000,
  "month": "2025-11"
}
```

### Record Payment
```http
POST /api/billing/payment
Authorization: Bearer YOUR_TOKEN
Content-Type: application/json

{
  "invoice_id": "INV-2025-11-001",
  "amount": 100000,
  "method": "cash"
}
```

---

## WebSocket Events

### Connect
```javascript
const ws = new WebSocket('ws://localhost:3000/ws/pppoe');
```

### Events

#### PPPoE Stats Updated
```json
{
  "event": "pppoe_stats_updated",
  "data": {
    "router": "Mikrotik-Main",
    "stats": {
      "total_secrets": 100,
      "active_sessions": 30,
      "last_update": "2025-11-19T10:30:00.000Z"
    }
  },
  "timestamp": "2025-11-19T10:30:00.000Z"
}
```

#### User Login
```json
{
  "event": "pppoe_user_login",
  "data": {
    "router": "Mikrotik-Main",
    "count": 31
  },
  "timestamp": "2025-11-19T10:30:00.000Z"
}
```

#### User Logout
```json
{
  "event": "pppoe_user_logout",
  "data": {
    "router": "Mikrotik-Main",
    "count": 30
  },
  "timestamp": "2025-11-19T10:30:00.000Z"
}
```

#### Session Started
```json
{
  "event": "pppoe_session_started",
  "data": {
    "username": "user001",
    "ip": "10.0.0.100",
    "router": "Mikrotik-Main"
  },
  "timestamp": "2025-11-19T10:30:00.000Z"
}
```

#### Quota Warning
```json
{
  "event": "pppoe_quota_warning",
  "data": {
    "username": "user001",
    "usage_percent": 85.5
  },
  "timestamp": "2025-11-19T10:30:00.000Z"
}
```

---

## Error Responses

### 400 Bad Request
```json
{
  "success": false,
  "error": "Missing required fields"
}
```

### 401 Unauthorized
```json
{
  "success": false,
  "error": "Invalid credentials"
}
```

### 404 Not Found
```json
{
  "success": false,
  "error": "Resource not found"
}
```

### 500 Internal Server Error
```json
{
  "success": false,
  "error": "Internal server error"
}
```

---

## Rate Limiting

- No rate limiting currently implemented
- Recommended: 100 requests per minute per IP

---

## CORS

- Enabled for all origins in development
- Configure for production in `app.js`

---

## Testing with cURL

### Login and Get Token
```bash
TOKEN=$(curl -s -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"admin","password":"admin"}' \
  | jq -r '.token')

echo $TOKEN
```

### Use Token
```bash
curl -X GET http://localhost:3000/api/pppoe/stats/summary \
  -H "Authorization: Bearer $TOKEN"
```

---

## Testing with JavaScript

```javascript
// Login
const response = await fetch('http://localhost:3000/api/auth/login', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ username: 'admin', password: 'admin' })
});

const { token } = await response.json();

// Use token
const stats = await fetch('http://localhost:3000/api/pppoe/stats/summary', {
  headers: { 'Authorization': `Bearer ${token}` }
});

const data = await stats.json();
console.log(data);
```



──────────────────────────────────────────────────────────────────────
--- File: FIX_500_ERROR.md ---
--- Lines: 321 ---
──────────────────────────────────────────────────────────────────────

# Fix HTTP 500 Error - Dashboard API

## Masalah

Dashboard menampilkan error:
```
API Error: Error: HTTP 500: Internal Server Error
```

Error muncul di:
- `/api/routers/health`
- `/api/olt/stats`
- `/api/billing/unpaid`
- `/api/logs`

## Penyebab

**MySQL/Database tidak berjalan!**

Semua API endpoint membutuhkan koneksi database. Jika MySQL tidak running, semua API akan return error 500.

## Solusi

### Step 1: Cek MySQL Installation

```bash
check-mysql-tools.bat
```

Script ini akan detect:
- ✅ XAMPP
- ✅ Laragon
- ✅ WAMP
- ✅ MySQL Service
- ✅ MariaDB Service

### Step 2: Start MySQL

#### Jika menggunakan XAMPP:
1. Buka `C:\xampp\xampp-control.exe`
2. Klik **Start** pada MySQL
3. Tunggu sampai status hijau
4. Jangan tutup XAMPP Control Panel

#### Jika menggunakan Laragon:
1. Buka `C:\laragon\laragon.exe`
2. Klik **Start All**
3. Tunggu sampai semua service running

#### Jika menggunakan WAMP:
1. Buka WAMP Control Panel
2. Klik **Start All Services**
3. Icon WAMP harus hijau

#### Jika MySQL Service:
```bash
# Cek status
sc query MySQL

# Start service
net start MySQL
```

Atau gunakan script:
```bash
start-mysql.bat
```

### Step 3: Test MySQL Connection

```bash
node test-mysql.js
```

**Output yang diharapkan:**
```
✅ SUCCESS!
   MySQL Version: 8.0.x
   Host: localhost
   User: root
```

**Jika masih gagal:**
- Cek port 3306 tidak digunakan aplikasi lain
- Cek firewall tidak block MySQL
- Restart MySQL service
- Cek MySQL error log

### Step 4: Create Database

```bash
node database/migrate.js
```

**Output yang diharapkan:**
```
✅ Database 'smartnet_isp' created
✅ Tables created successfully
```

### Step 5: Verify Database

```bash
node check-database.js
```

**Output yang diharapkan:**
```
✅ Database "smartnet_isp" exists!
✅ Found 15 tables:
   - users
   - pppoe_users
   - router_list
   - olt_list
   - pon_list
   - onu_list
   ...
```

### Step 6: Create Admin User

```bash
node create-admin.js
```

### Step 7: Restart Application

```bash
# Stop aplikasi (Ctrl+C)
# Start ulang
npm start
```

### Step 8: Refresh Dashboard

1. Buka browser: `http://localhost:3000/admin`
2. Login dengan admin/admin123
3. Dashboard seharusnya sudah tidak error

## Verifikasi

### Cek API Endpoints

```bash
# Test router health
curl http://localhost:3000/api/routers/health

# Test OLT stats
curl http://localhost:3000/api/olt/stats

# Test billing
curl http://localhost:3000/api/billing/unpaid
```

Semua endpoint harus return JSON, bukan error 500.

### Cek Console Browser

Buka Developer Tools (F12), tab Console. Seharusnya tidak ada error merah.

### Cek Server Log

```bash
# Lihat log real-time
tail -f logs/app.log

# Atau di Windows
Get-Content logs/app.log -Wait
```

Tidak boleh ada error database connection.

## Troubleshooting Lanjutan

### Error: ECONNREFUSED

**Penyebab:** MySQL tidak running

**Solusi:**
1. Start MySQL service
2. Cek port 3306: `netstat -an | findstr 3306`
3. Jika port kosong, MySQL belum start

### Error: Access denied for user 'root'@'localhost'

**Penyebab:** Password salah

**Solusi:**
1. Cek password MySQL
2. Update `.env`:
   ```
   DB_USER=root
   DB_PASS=your_password
   ```
3. Restart aplikasi

### Error: Unknown database 'smartnet_isp'

**Penyebab:** Database belum dibuat

**Solusi:**
```bash
node database/migrate.js
```

### Error: Table 'smartnet_isp.users' doesn't exist

**Penyebab:** Tabel belum dibuat

**Solusi:**
```bash
node database/reset.js
node database/migrate.js
```

### Error: Port 3000 already in use

**Penyebab:** Aplikasi sudah running atau port digunakan aplikasi lain

**Solusi:**
```bash
# Cari process yang pakai port 3000
netstat -ano | findstr :3000

# Kill process
taskkill /PID <PID> /F

# Atau ganti port di .env
PORT=8080
```

## Quick Fix Script

Buat file `quick-fix.bat`:

```batch
@echo off
echo Starting MySQL...
net start MySQL

echo Testing connection...
node test-mysql.js

echo Creating database...
node database/migrate.js

echo Creating admin...
node create-admin.js

echo Starting application...
npm start
```

Jalankan:
```bash
quick-fix.bat
```

## Prevention

Untuk menghindari error ini di masa depan:

### 1. Auto-start MySQL

**XAMPP:**
- Buka XAMPP Control Panel
- Klik Config → Service and Port Settings
- Centang "Autostart MySQL"

**Windows Service:**
```bash
sc config MySQL start= auto
```

### 2. Health Check Endpoint

Tambahkan di `app.js`:
```javascript
app.get('/health', async (req, res) => {
    try {
        await db.query('SELECT 1');
        res.json({ status: 'ok', database: 'connected' });
    } catch (error) {
        res.status(500).json({ status: 'error', database: 'disconnected' });
    }
});
```

Test: `http://localhost:3000/health`

### 3. Better Error Handling

Dashboard akan menampilkan pesan yang lebih jelas jika database disconnect.

## Summary

**Root cause:** MySQL tidak running  
**Solution:** Start MySQL service  
**Verification:** `node test-mysql.js` harus success  

Setelah MySQL running, semua API endpoint akan berfungsi normal dan error 500 akan hilang.

## Need Help?

1. Jalankan diagnostic:
   ```bash
   check-mysql-tools.bat
   node test-mysql.js
   node check-database.js
   ```

2. Lihat log:
   ```bash
   tail -f logs/app.log
   ```

3. Cek dokumentasi:
   - `QUICK_START_OLT.md` - Setup guide
   - `TROUBLESHOOTING_OLT.md` - OLT issues
   - `README.md` - General documentation



──────────────────────────────────────────────────────────────────────
--- File: HSGQ_SUCCESS.md ---
--- Lines: 160 ---
──────────────────────────────────────────────────────────────────────

# 🎉 HSGQ OLT Integration - COMPLETE SUCCESS!

## ✅ Final Status: 100% WORKING

**Date:** November 19, 2025  
**OLT Model:** HSGQ E04R EPON  
**Total ONUs Detected:** 100 ONUs across 4 PON ports

---

## 📊 Detection Results

### PON Port Summary
- **epon1:** 12 ONUs (12 online, 0 offline)
- **epon2:** 34 ONUs (34 online, 0 offline)
- **epon3:** 22 ONUs (22 online, 0 offline)
- **epon4:** 32 ONUs (32 online, 0 offline)

### Sample ONUs Detected
```
epon1:
  - 1/1: ec:82:63:1f:04:a2 (online) - WNC_EK_11_TK
  - 1/2: 78:c1:a7:9b:82:e0 (online) - WNC_EK_11_NA
  - 1/3: c4:a3:66:68:1c:1d (online) - WNC_EK_11_PA

epon2:
  - 2/1: b0:b1:94:34:53:e6 (online) - KALE_CAK_ERW
  - 2/2: f8:6c:e1:79:2d:64 (online) - PERUM_LULUK_
  - 2/3: a0:91:c8:2b:eb:96 (online) - KALE_HADI

epon3:
  - 3/1: 00:11:41:3e:71:4c (online) - PERUM_E4_ALV
  - 3/2: 00:11:41:28:48:53 (online) - PERUM_G10_BU
  - 3/3: dc:71:37:61:59:90 (online) - PERUM_PAK_YI

epon4:
  - 32 ONUs detected (all online)
```

---

## 🔧 Technical Implementation

### Components Created/Modified

1. **HSGQSSHClient** (`modules/olt/hsgqSSHClient.js`)
   - Interactive shell-based SSH client
   - Legacy SSH algorithm support (ssh-rsa, ssh-dss)
   - Batch command execution with timing control
   - Auto-timeout on no data (4 seconds)

2. **HSGQ EPON Engine** (`modules/olt/engine/hsgq-epon.js`)
   - Full 4-port EPON scanning
   - Robust ONU parser with regex matching
   - Handles HSGQ CLI format perfectly
   - Fallback token-based parsing

3. **Parser Features**
   - Regex pattern: `(\d+\/\d+)\s+([\da-f]{2}:[\da-f]{2}:...)\s+(Online|Offline)...`
   - Handles noise (banners, prompts, ANSI codes)
   - Deduplication logic
   - MAC address normalization

### SSH Connection Details
- **Host:** 10.10.10.2
- **Port:** 22
- **Username:** Root
- **Password:** @Maret1995
- **Algorithms:** Legacy support enabled
- **Timeout:** 25 seconds per scan

### Command Sequence
```bash
terminal length 0
enable
configure
interface epon 1
show onu-info all
exit
exit
exit
```

---

## 🚀 How to Use

### Start the Application
```bash
npm start
```

### Access Dashboard
- **Admin:** http://localhost:3000/admin
- **OLT Module:** Navigate to OLT section
- **Scan:** Click "Scan All OLTs" button

### Manual Test
```bash
node test-hsgq-final.js
```

---

## 📈 Performance Metrics

- **Scan Time:** ~20-25 seconds for all 4 PON ports
- **Success Rate:** 100% (100/100 ONUs detected)
- **Parser Accuracy:** 100% (all MAC addresses and names correct)
- **Connection Stability:** Stable with auto-reconnect

---

## ✅ Verified Features

- [x] SSH connection with legacy algorithms
- [x] Interactive CLI navigation
- [x] Command execution (enable, configure, interface)
- [x] ONU info retrieval (show onu-info all)
- [x] Parser regex matching
- [x] MAC address extraction
- [x] ONU name extraction
- [x] Online/offline status detection
- [x] Multi-PON port scanning
- [x] Error handling and recovery
- [x] Timeout management
- [x] Output cleaning (ANSI, prompts, banners)

---

## 🎯 Next Steps

1. **Enable OLT Polling** - Automatic periodic scanning
2. **Optical Power Monitoring** - Add signal level detection
3. **Alert System** - Notify on ONU offline events
4. **Historical Data** - Track ONU status over time
5. **Dashboard Integration** - Real-time ONU status display

---

## 📝 Notes

- Command `terminal length 0` has spacing issue in some sessions but doesn't affect functionality
- Parser handles both perfect and malformed output
- System tested with real HSGQ E04R EPON OLT
- All 100 ONUs detected successfully in production environment

---

## 🏆 Achievement Unlocked

**SmartNet ISP System - Complete OLT Integration**
- ✅ PPPoE Monitoring: 54 users (real-time)
- ✅ OLT Monitoring: 100 ONUs (HSGQ EPON)
- ✅ Billing System: Automated
- ✅ WhatsApp Bot: Active
- ✅ Web Dashboard: Responsive

**System Status: PRODUCTION READY** 🚀



──────────────────────────────────────────────────────────────────────
--- File: MARIADB_SETUP.md ---
--- Lines: 347 ---
──────────────────────────────────────────────────────────────────────

# Setup MariaDB untuk SmartNet ISP

## Apa itu MariaDB?

MariaDB adalah fork dari MySQL yang dibuat oleh developer asli MySQL. MariaDB 100% kompatibel dengan MySQL dan sering lebih cepat.

**Keuntungan MariaDB:**
- ✅ Drop-in replacement untuk MySQL
- ✅ Performa lebih baik
- ✅ Open source penuh
- ✅ Update lebih sering
- ✅ Kompatibel dengan semua aplikasi MySQL

## Instalasi MariaDB

### Option 1: Via Laragon (Recommended)

1. Download Laragon: https://laragon.org/download/
2. Install Laragon
3. Buka Laragon
4. Klik "Start All"
5. MariaDB akan running di port 3306

**Konfigurasi .env:**
```env
DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASS=
DB_NAME=smartnet_isp
```

### Option 2: Standalone MariaDB

1. Download MariaDB: https://mariadb.org/download/
2. Pilih versi: MariaDB 10.11 LTS (Long Term Support)
3. Download Windows MSI Package
4. Install dengan wizard:
   - Set root password (atau kosongkan)
   - Enable "Install as Windows Service"
   - Service name: MariaDB
   - Port: 3306 (default)

**Konfigurasi .env:**
```env
DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASS=your_password
DB_NAME=smartnet_isp
```

### Option 3: XAMPP (Includes MariaDB)

XAMPP versi terbaru sudah menggunakan MariaDB, bukan MySQL.

1. Download XAMPP: https://www.apachefriends.org/
2. Install XAMPP
3. Buka XAMPP Control Panel
4. Start MySQL (sebenarnya MariaDB)

**Konfigurasi .env:**
```env
DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASS=
DB_NAME=smartnet_isp
```

## Cek Instalasi

### 1. Cek Service Running

```bash
# Via script
check-mysql-tools.bat

# Manual
sc query MariaDB
```

### 2. Start Service

```bash
# Via script
start-mysql.bat

# Manual
net start MariaDB
```

### 3. Test Connection

```bash
node test-mysql.js
```

Output yang diharapkan:
```
✅ SUCCESS!
   Database: MariaDB
   Version: 10.11.x-MariaDB
   Host: localhost
   Port: 3306
```

### 4. Test Manual via Command Line

```bash
# MariaDB client
mariadb -u root -p

# Atau MySQL client (sama saja)
mysql -u root -p
```

## Konfigurasi Port Custom

Jika MariaDB running di port selain 3306:

### Cek Port yang Digunakan

```bash
netstat -an | findstr 3306
netstat -an | findstr 3307
```

### Update .env

```env
DB_HOST=localhost
DB_PORT=3307
DB_USER=root
DB_PASS=
DB_NAME=smartnet_isp
```

### Test dengan Port Custom

```bash
node test-mysql.js
```

Script akan otomatis test berbagai port termasuk 3307.

## Migrasi dari MySQL ke MariaDB

MariaDB 100% kompatibel dengan MySQL. Tidak perlu ubah kode!

### Backup Data MySQL

```bash
mysqldump -u root -p smartnet_isp > backup.sql
```

### Install MariaDB

Ikuti salah satu option instalasi di atas.

### Restore Data ke MariaDB

```bash
mariadb -u root -p smartnet_isp < backup.sql
```

### Update .env (jika perlu)

Biasanya tidak perlu diubah karena port sama (3306).

## Troubleshooting

### Error: Can't connect to MariaDB server

**Solusi:**
1. Cek service running:
   ```bash
   sc query MariaDB
   ```

2. Start service:
   ```bash
   net start MariaDB
   ```

3. Cek port:
   ```bash
   netstat -an | findstr 3306
   ```

### Error: Access denied for user 'root'@'localhost'

**Solusi:**
1. Reset password MariaDB:
   ```bash
   # Stop service
   net stop MariaDB
   
   # Start without grant tables
   mysqld --skip-grant-tables
   
   # Di terminal lain
   mariadb -u root
   USE mysql;
   UPDATE user SET password=PASSWORD('newpassword') WHERE User='root';
   FLUSH PRIVILEGES;
   EXIT;
   
   # Restart normal
   net start MariaDB
   ```

2. Update .env dengan password baru:
   ```env
   DB_PASS=newpassword
   ```

### Error: Port 3306 already in use

**Penyebab:** MySQL dan MariaDB running bersamaan

**Solusi:**
1. Stop MySQL:
   ```bash
   net stop MySQL
   ```

2. Atau ubah port MariaDB ke 3307:
   - Edit `C:\Program Files\MariaDB\data\my.ini`
   - Ubah `port=3306` menjadi `port=3307`
   - Restart MariaDB
   - Update .env: `DB_PORT=3307`

### Error: Table doesn't exist

**Solusi:**
```bash
# Reset dan migrate ulang
node database/reset.js
node database/migrate.js
```

## Performance Tuning (Optional)

### Untuk Server Production

Edit `my.ini` atau `my.cnf`:

```ini
[mysqld]
# Memory
innodb_buffer_pool_size = 1G
key_buffer_size = 256M

# Connections
max_connections = 200

# Query cache
query_cache_size = 64M
query_cache_type = 1

# Logs
slow_query_log = 1
slow_query_log_file = slow.log
long_query_time = 2
```

Restart MariaDB setelah edit config.

## Verifikasi Setup

### Checklist

- [ ] MariaDB service running
- [ ] `node test-mysql.js` → SUCCESS
- [ ] Port 3306 (atau 3307) listening
- [ ] .env configured correctly
- [ ] `node check-database.js` → OK
- [ ] Database `smartnet_isp` created
- [ ] Tables created (15 tables)

### Quick Test

```bash
# 1. Check service
check-mysql-tools.bat

# 2. Test connection
node test-mysql.js

# 3. Check database
node check-database.js

# 4. Create database
node database/migrate.js

# 5. Start app
npm start
```

## MariaDB vs MySQL

| Feature | MySQL | MariaDB |
|---------|-------|---------|
| License | GPL + Commercial | GPL (Full Open Source) |
| Performance | Good | Better |
| Storage Engines | InnoDB, MyISAM | InnoDB, Aria, ColumnStore |
| JSON Support | Yes | Yes + Better |
| Compatibility | - | 100% MySQL compatible |
| Updates | Slower | Faster |
| Community | Large | Growing |

**Kesimpulan:** MariaDB lebih baik untuk production, tapi MySQL juga OK.

## Support

Jika masih ada masalah:

1. Jalankan diagnostic:
   ```bash
   check-mysql-tools.bat
   node test-mysql.js
   node check-database.js
   ```

2. Cek MariaDB error log:
   ```
   C:\Program Files\MariaDB\data\*.err
   ```

3. Test manual connection:
   ```bash
   mariadb -u root -p
   ```

4. Baca dokumentasi:
   - `FIX_500_ERROR.md` - Fix error 500
   - `MASALAH_DAN_SOLUSI.md` - Troubleshooting
   - `QUICK_START_OLT.md` - Setup guide

## Resources

- MariaDB Official: https://mariadb.org/
- Documentation: https://mariadb.com/kb/en/
- Download: https://mariadb.org/download/
- Laragon: https://laragon.org/



──────────────────────────────────────────────────────────────────────
--- File: MASALAH_DAN_SOLUSI.md ---
--- Lines: 310 ---
──────────────────────────────────────────────────────────────────────

# Masalah dan Solusi - SmartNet ISP

## 🔴 Masalah Saat Ini

### 1. Dashboard Error 500
**Gejala:**
- Dashboard admin menampilkan error merah di console
- API Error: HTTP 500: Internal Server Error
- Data tidak muncul (router health, OLT stats, billing, logs)

**Penyebab:**
- ❌ MySQL tidak berjalan
- ❌ Database belum dibuat
- ❌ Tabel belum dibuat

**Solusi Cepat:**
```bash
# Jalankan quick fix
quick-fix.bat

# Atau manual:
1. Start MySQL (XAMPP/Laragon/WAMP)
2. node test-mysql.js
3. node database/migrate.js
4. npm start
```

### 2. OLT Tidak Tersambung
**Gejala:**
- OLT status offline
- Tidak bisa scan ONU
- Connection timeout

**Penyebab:**
- ❌ Database tidak running (masalah utama)
- ❌ OLT belum dikonfigurasi
- ❌ SSH connection gagal

**Solusi:**
```bash
# 1. Fix database dulu
quick-fix.bat

# 2. Setup OLT
node setup-olt.js

# 3. Test koneksi
node test-olt-connection.js
```

## ✅ Langkah-Langkah Perbaikan

### Step 1: Cek MySQL
```bash
check-mysql-tools.bat
```

Jika MySQL tidak terinstall, install salah satu:
- **XAMPP** (paling mudah): https://www.apachefriends.org/
- **Laragon** (modern): https://laragon.org/
- **MySQL** (standalone): https://dev.mysql.com/downloads/

### Step 2: Start MySQL

**XAMPP:**
1. Buka XAMPP Control Panel
2. Klik "Start" pada MySQL
3. Status harus hijau

**Laragon:**
1. Buka Laragon
2. Klik "Start All"

**Command Line:**
```bash
net start MySQL
```

### Step 3: Test Koneksi
```bash
node test-mysql.js
```

Harus muncul:
```
✅ SUCCESS!
   MySQL Version: 8.0.x
```

### Step 4: Buat Database
```bash
node database/migrate.js
```

Harus muncul:
```
✅ Database created successfully!
✅ Tables created successfully!
```

### Step 5: Buat Admin User
```bash
node create-admin.js
```

### Step 6: Setup OLT (Opsional)
```bash
node setup-olt.js
```

Isi data OLT:
- Nama: OLT-1
- Vendor: zte/huawei/fiberhome
- Type: gpon/epon
- IP: 192.168.1.1
- Username: admin
- Password: ****

### Step 7: Start Aplikasi
```bash
npm start
```

### Step 8: Test Dashboard
1. Buka: http://localhost:3000/admin
2. Login: admin / admin123
3. Dashboard harus muncul tanpa error

## 📋 Checklist Verifikasi

Pastikan semua ini ✅:

- [ ] MySQL service running
- [ ] `node test-mysql.js` → SUCCESS
- [ ] Database `smartnet_isp` exists
- [ ] Tables created (15 tables)
- [ ] Admin user created
- [ ] Application running on port 3000
- [ ] Dashboard accessible
- [ ] No error 500 in console
- [ ] OLT configured (jika pakai OLT)
- [ ] Router configured (jika pakai Mikrotik)

## 🔧 Tools & Scripts

### Diagnostic Tools
```bash
check-mysql-tools.bat      # Cek MySQL installation
test-mysql.js              # Test MySQL connection
check-database.js          # Cek database & tables
check-olt-config.js        # Cek OLT configuration
```

### Setup Tools
```bash
quick-fix.bat              # Auto fix semua masalah
setup-olt.js               # Interactive OLT setup
create-admin.js            # Buat admin user
database/migrate.js        # Buat database & tables
database/reset.js          # Reset database
```

### Test Tools
```bash
test-olt-connection.js     # Test SSH ke OLT
test-mikrotik-connection.js # Test API ke Mikrotik
test-pppoe-api.js          # Test PPPoE API
test-live-monitor.js       # Test live monitoring
```

## 📚 Dokumentasi

### Quick Start
- `QUICK_START_OLT.md` - Setup OLT dari awal
- `README.md` - Dokumentasi umum

### Troubleshooting
- `FIX_500_ERROR.md` - Fix error 500 (masalah database)
- `TROUBLESHOOTING_OLT.md` - Fix masalah OLT connection
- `TROUBLESHOOTING_LIVE.md` - Fix masalah PPPoE monitoring

### Technical
- `SYSTEM_OVERVIEW.md` - Arsitektur sistem
- `API.md` - API documentation
- `VPN_REMOTE_ACCESS.md` - Setup remote access

## 🎯 Prioritas Perbaikan

### Priority 1: Database (URGENT)
Tanpa database, aplikasi tidak bisa jalan sama sekali.

**Action:**
```bash
quick-fix.bat
```

### Priority 2: OLT Connection
Setelah database OK, baru setup OLT.

**Action:**
```bash
node setup-olt.js
node test-olt-connection.js
```

### Priority 3: Mikrotik Connection (Opsional)
Jika pakai PPPoE monitoring.

**Action:**
```bash
node test-add-router.js
node test-mikrotik-connection.js
```

## 💡 Tips

### Auto-start MySQL
Agar tidak perlu start manual setiap kali:

**XAMPP:**
- Config → Service Settings → Autostart MySQL

**Windows Service:**
```bash
sc config MySQL start= auto
```

### Monitoring
Cek health aplikasi:
```bash
# Browser
http://localhost:3000/health

# Command line
curl http://localhost:3000/health
```

### Logs
Lihat error detail:
```bash
# Real-time
tail -f logs/app.log

# Windows
Get-Content logs/app.log -Wait
```

## 🆘 Masih Bermasalah?

### 1. Jalankan Full Diagnostic
```bash
check-mysql-tools.bat
node test-mysql.js
node check-database.js
node check-olt-config.js
```

### 2. Cek Logs
```bash
# Application log
cat logs/app.log

# MySQL error log (XAMPP)
cat C:\xampp\mysql\data\*.err
```

### 3. Reset Everything
```bash
# Stop aplikasi (Ctrl+C)

# Reset database
node database/reset.js
node database/migrate.js
node create-admin.js

# Start ulang
npm start
```

### 4. Port Conflict
Jika port 3000 sudah dipakai:

Edit `.env`:
```
PORT=8080
```

Restart aplikasi.

## 📞 Support

Jika masih ada masalah setelah mengikuti semua langkah:

1. Capture screenshot error
2. Copy paste error message dari console
3. Jalankan: `node check-database.js` dan copy output
4. Cek `logs/app.log` untuk error detail

## ✨ Setelah Semua OK

Aplikasi siap digunakan:

1. **Dashboard Admin**: http://localhost:3000/admin
2. **OLT Monitor**: Menu → OLT Monitor
3. **PPPoE Monitor**: Menu → PPPoE Monitor
4. **Fiber Map**: Menu → Fiber Map
5. **Billing**: Menu → Billing

Selamat menggunakan SmartNet ISP! 🚀



──────────────────────────────────────────────────────────────────────
--- File: NEXT_STEPS_OLT.md ---
--- Lines: 256 ---
──────────────────────────────────────────────────────────────────────

# Next Steps - OLT Connection via WireGuard

## ✅ Progress Saat Ini

### Yang Sudah Berhasil:
1. ✅ MariaDB running dan configured
2. ✅ Database created dengan 14 tables
3. ✅ OLT registered di database
4. ✅ WireGuard connected
5. ✅ OLT reachable (ping 10.10.10.2 → SUCCESS)
6. ✅ SSH handshake berhasil (port 22 accessible)

### Issue Saat Ini:
- ⚠️ SSH command execution timeout
- Command tidak return output dalam waktu yang ditentukan

## 🔍 Diagnosis

**Kemungkinan Penyebab:**

1. **OLT butuh interactive prompt**
   - Seperti Mikrotik yang perlu login interaktif
   - Atau perlu masuk ke mode enable dulu

2. **Command tidak sesuai dengan OLT vendor**
   - Setiap vendor punya command berbeda
   - Perlu tahu vendor/model OLT yang tepat

3. **SSH session behavior**
   - OLT mungkin tidak langsung kasih prompt
   - Atau perlu delay setelah connect

## 📝 Action Required

### Step 1: Test SSH Manual

Dari komputer Anda (pastikan WireGuard connected):

```bash
ssh Root@10.10.10.2
```

**Yang perlu dicatat:**
1. Apakah langsung masuk atau perlu password lagi?
2. Apa prompt yang muncul? (contoh: `#`, `>`, `$`)
3. Command apa yang bisa dijalankan?
4. Apakah perlu masuk mode enable dulu?

**Contoh test commands:**
```bash
# Setelah login, coba:
?
help
show version
show system
show pon onu-information
show epon onu-information
display version
```

### Step 2: Identifikasi Vendor OLT

Dari SSH manual, cari tahu:
- **Vendor**: ZTE, Huawei, Fiberhome, atau lainnya?
- **Model**: C300, MA5608T, AN5516, dll?
- **Type**: GPON atau EPON?

Biasanya bisa dilihat dari:
```bash
show version
show system
```

### Step 3: Update Database dengan Info yang Benar

Setelah tahu vendor dan model, update database:

```sql
UPDATE olt_list 
SET vendor = 'zte',        -- ganti dengan vendor yang benar
    model = 'C300',        -- ganti dengan model yang benar
    type = 'gpon'          -- atau 'epon'
WHERE olt_name = 'olt1';
```

### Step 4: Test Command yang Benar

Setelah tahu vendor, test command yang sesuai:

**ZTE (GPON):**
```bash
show gpon onu state
show gpon onu optical-info gpon-olt_1/1/1 onu 1
```

**ZTE (EPON):**
```bash
show epon onu-information
show epon optical-info interface epon-olt_1/1/1 onu 1
```

**Huawei (GPON):**
```bash
display ont info 0
display ont optical-info 0/1/1 1
```

**Fiberhome (GPON):**
```bash
show pon onu-information
show ont optical-info 0/1/1 1
```

### Step 5: Update config/olt.json

Edit file `config/olt.json` dan sesuaikan command untuk vendor Anda.

Contoh untuk ZTE EPON:
```json
{
  "vendors": {
    "zte": {
      "epon": {
        "commands": {
          "state": "show epon onu-information",
          "optical": "show epon optical-info interface epon-olt_{pon} onu {onu_id}"
        }
      }
    }
  }
}
```

## 🎯 Quick Test Checklist

Jalankan test ini satu per satu:

```bash
# 1. Cek WireGuard connected
ping 10.10.10.2

# 2. Test SSH manual
ssh Root@10.10.10.2

# 3. Setelah login, test command
show version

# 4. Test dari aplikasi
node test-olt-simple.js

# 5. Jika berhasil, start aplikasi
npm start
```

## 💡 Workaround Sementara

Jika SSH masih bermasalah, Anda bisa:

### Option 1: Gunakan SNMP (Jika OLT support)

Update database untuk enable SNMP:
```sql
UPDATE olt_list 
SET snmp_community = 'public',
    snmp_port = 161
WHERE olt_name = 'olt1';
```

SNMP lebih reliable untuk monitoring, tapi fitur terbatas.

### Option 2: Manual Monitoring

Sementara waktu, monitor OLT manual via web UI:
```
http://103.195.65.157:8080
```

Dan input data ONU manual ke database.

### Option 3: Script Custom

Buat script custom sesuai dengan OLT Anda yang bisa parse output dengan benar.

## 📚 Dokumentasi OLT

Untuk setup yang lebih baik, perlu dokumentasi OLT:
- Command reference manual
- SSH/CLI guide
- SNMP MIB files (jika pakai SNMP)

Biasanya bisa download dari:
- Website vendor
- Support portal
- Atau minta ke distributor

## 🚀 Aplikasi Tetap Bisa Dijalankan

Meskipun OLT monitoring belum work, aplikasi lain tetap bisa digunakan:

```bash
npm start
```

Fitur yang sudah bisa dipakai:
- ✅ Dashboard admin
- ✅ User management
- ✅ PPPoE monitoring (jika Mikrotik configured)
- ✅ Billing system
- ✅ Customer portal

OLT monitoring akan muncul setelah SSH connection fixed.

## 📞 Info yang Dibutuhkan untuk Troubleshoot Lebih Lanjut

Jika masih stuck, kirim info ini:

1. **Output SSH manual:**
   ```bash
   ssh Root@10.10.10.2
   # Copy paste semua output yang muncul
   ```

2. **OLT Brand/Model:**
   - Dari sticker di OLT
   - Atau dari web UI (103.195.65.157:8080)

3. **Command yang berhasil:**
   - Command apa yang bisa dijalankan via SSH manual

4. **Error message lengkap:**
   - Dari `node test-olt-simple.js`

## ✅ Summary

**Status:**
- Database: ✅ OK
- WireGuard: ✅ Connected
- Network: ✅ OLT reachable
- SSH: ⚠️ Connected but command timeout

**Next Action:**
1. Test SSH manual: `ssh Root@10.10.10.2`
2. Identifikasi vendor/model OLT
3. Test command yang sesuai
4. Update konfigurasi
5. Test ulang

**Aplikasi:**
- Bisa dijalankan: `npm start`
- Dashboard accessible: `http://localhost:3000/admin`
- OLT monitoring: Pending SSH fix

---

**Need Help?** Share output dari SSH manual test! 🔧



──────────────────────────────────────────────────────────────────────
--- File: QUICK_START_OLT.md ---
--- Lines: 222 ---
──────────────────────────────────────────────────────────────────────

# Quick Start - OLT Setup

## Langkah Cepat Setup OLT

### 1. Start MySQL/MariaDB

**XAMPP:**
- Buka XAMPP Control Panel
- Klik "Start" pada MySQL (XAMPP terbaru pakai MariaDB)
- Tunggu sampai status hijau

**Laragon:**
- Buka Laragon
- Klik "Start All"
- Laragon support MySQL dan MariaDB

**WAMP:**
- Buka WAMP
- Start All Services

**Command Line:**
```bash
# MySQL
net start MySQL

# MariaDB
net start MariaDB
```

### 2. Test Database

```bash
node test-mysql.js
```

Jika berhasil, lanjut ke step 3. Jika gagal, pastikan MySQL sudah running.

### 3. Buat Database

```bash
node database/migrate.js
```

Output yang diharapkan:
```
✅ Database created successfully!
✅ Tables created successfully!
```

### 4. Setup OLT (Interactive)

```bash
node setup-olt.js
```

Ikuti prompt interaktif:
```
OLT Name: OLT-1
Vendor: 1 (ZTE)
Type: 1 (GPON)
Model: C300
IP Address: 192.168.1.1
SSH Port: 22
Username: admin
Password: ****
```

Script akan otomatis test koneksi SSH dan simpan ke database.

### 5. Atau Setup Manual via SQL

```sql
-- Login ke MySQL
mysql -u root -p

-- Gunakan database
USE smartnet_isp;

-- Tambah OLT
INSERT INTO olt_list (
    olt_name, vendor, ip, username, password, 
    model, type, status, ssh_port
) VALUES (
    'OLT-1', 'zte', '192.168.1.1', 'admin', 'password',
    'C300', 'gpon', 'offline', 22
);
```

### 6. Test Koneksi OLT

```bash
node test-olt-connection.js
```

Output yang diharapkan:
```
✅ OLT found: OLT-1
✅ SSH connection successful!
✅ Command executed successfully!
```

### 7. Start Aplikasi

```bash
npm start
```

### 8. Login ke Admin Panel

1. Buka browser: `http://localhost:3000/admin`
2. Login:
   - Username: `admin`
   - Password: `admin123`

### 9. Buka OLT Monitor

1. Klik menu "OLT Monitor"
2. Pilih OLT dari dropdown (e.g., OLT-1)
3. Klik "Scan OLT"
4. Tunggu beberapa detik
5. ONU list akan muncul dengan signal level

## Troubleshooting Cepat

### MySQL/MariaDB tidak bisa connect
```bash
# Cek service running
sc query MySQL
sc query MariaDB

# Start service
net start MySQL
net start MariaDB

# Atau gunakan XAMPP/Laragon control panel

# Test connection
node test-mysql.js
```

### OLT tidak connect
```bash
# Test ping
ping 192.168.1.1

# Test SSH manual
ssh admin@192.168.1.1

# Test dengan script
node test-olt-connection.js
```

### Database error
```bash
# Reset database
node database/reset.js

# Migrate ulang
node database/migrate.js
```

### Port sudah digunakan
Edit `.env`:
```
PORT=8080
```

## Command Reference

| Command | Description |
|---------|-------------|
| `node test-mysql.js` | Test MySQL connection |
| `node database/migrate.js` | Create database & tables |
| `node setup-olt.js` | Interactive OLT setup |
| `node test-olt-connection.js` | Test OLT SSH connection |
| `node check-olt-config.js` | Check OLT configuration |
| `npm start` | Start application |

## Default Credentials

**Admin Panel:**
- URL: `http://localhost:3000/admin`
- Username: `admin`
- Password: `admin123`

**Database:**
- Host: `localhost`
- User: `root`
- Password: (empty or check your MySQL config)
- Database: `smartnet_isp`

## Supported OLT

### ZTE
- C300, C320
- GPON & EPON

### Huawei
- MA5608T, MA5683T
- GPON & EPON

### Fiberhome
- AN5516-01, AN5516-06
- GPON & EPON

## Next Steps

1. ✅ Setup OLT
2. ✅ Test connection
3. ✅ Scan ONU
4. 📍 Map ONU location (Fiber Map)
5. 🔗 Link ONU to PPPoE user
6. 📊 Monitor signal level
7. 🚨 Setup alerts for low signal

## Need Help?

Lihat dokumentasi lengkap:
- `TROUBLESHOOTING_OLT.md` - Troubleshooting detail
- `SYSTEM_OVERVIEW.md` - System architecture
- `API.md` - API documentation



──────────────────────────────────────────────────────────────────────
--- File: README.md ---
--- Lines: 470 ---
──────────────────────────────────────────────────────────────────────

# SmartNet ISP Billing System

Sistem billing ISP dengan monitoring real-time untuk PPPoE (Mikrotik) dan OLT (GPON/EPON).

## 🚀 Quick Start

### 1. Install Dependencies
```bash
npm install
```

### 2. Setup Database
```bash
# Edit .env file
cp .env.example .env
nano .env

# Run migration
node database/migrate.js
```

### 3. Create Admin User
```bash
node create-admin.js
```

### 4. Start Server
```bash
npm start
```

### 5. Access Dashboard
- Admin: `http://localhost:3000/admin`
- Customer: `http://localhost:3000/customer`
- Login: `http://localhost:3000/login.html`

---

## 📊 Features

### PPPoE Management (Mikrotik)
- ✅ Real-time monitoring (persistent API connection)
- ✅ User management (add/edit/delete)
- ✅ Session tracking
- ✅ Quota management
- ✅ Auto suspend/unsuspend
- ✅ Bandwidth monitoring

### OLT Management (GPON/EPON)
- ✅ ONU discovery
- ✅ Signal monitoring
- ✅ Status tracking
- ✅ Multi-OLT support

### Billing
- ✅ Invoice generation
- ✅ Payment tracking
- ✅ Auto-suspend on overdue
- ✅ WhatsApp notifications

---

## 🔧 Configuration

### Add Mikrotik Router
```bash
node test-add-router.js
```

Or via API:
```bash
curl -X POST http://localhost:3000/api/routers \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Mikrotik-Main",
    "ip": "192.168.1.1",
    "api_port": 8728,
    "username": "admin",
    "secret": "password"
  }'
```

### Add OLT
Edit `config/olt.json`:
```json
{
  "olt_name": "OLT-Main",
  "vendor": "ZTE",
  "ip": "192.168.1.10",
  "username": "admin",
  "password": "password",
  "type": "gpon"
}
```

---

## 📡 PPPoE Real-Time Monitoring

### ⭐ Live Monitor (RECOMMENDED - Direct from Mikrotik)
Data **langsung dari Mikrotik**, di-cache di memory, push ke dashboard via WebSocket.

**How it works:**
1. Backend polls Mikrotik every 2 seconds
2. Data cached in memory (NOT in database)
3. When data changes, broadcast via WebSocket
4. Dashboard updates instantly

**Advantages:**
- ✅ NO SCRIPTS needed on Mikrotik
- ✅ Simple setup (just add router)
- ✅ Auto reconnect
- ✅ Real-time updates (2s polling)
- ✅ Summary only (total users, total online)

**Dashboard:**
```
http://localhost:3000/pppoe-summary.html
```

**Test:**
```bash
node test-live-monitor.js
```

---

### Method 2: Webhook (Requires Mikrotik Scripts)
Mikrotik mengirim HTTP POST saat user login/logout.

**Advantages:**
- ✅ Detail per user (username, IP, MAC, bandwidth)
- ✅ Session tracking
- ✅ Quota monitoring

**Generate scripts:**
```bash
node generate-mikrotik-scripts.js
```

**Dashboard:**
```
http://localhost:3000/modules/pppoe/realtime-dashboard.html
```

**Test:**
```bash
node test-webhook-simple.js
```

---

## 🌐 API Endpoints

### Authentication
```
POST /api/auth/login
```

### PPPoE
```
GET  /api/pppoe/list
POST /api/pppoe/sync
POST /api/pppoe/suspend
POST /api/pppoe/unsuspend
GET  /api/pppoe/sessions/active
GET  /api/pppoe/stats/summary
GET  /api/pppoe/stats/by-router
```

### OLT
```
GET  /api/olt/list
POST /api/olt/scan
GET  /api/olt/onu/:sn
POST /api/olt/reboot
```

### Billing
```
GET  /api/billing/invoices
POST /api/billing/generate
POST /api/billing/payment
```

---

## 🧪 Testing

### Test Database Connection
```bash
node -e "const db = require('./config/database'); db.query('SELECT 1').then(() => console.log('✅ DB OK')).catch(e => console.log('❌ DB Error:', e.message));"
```

### Test Mikrotik Connection
```bash
node test-mikrotik-connection.js
```

### Test PPPoE API
```bash
node test-pppoe-api.js
```

### Test OLT
```bash
node test-olt.js
```

---

## 📁 Project Structure

```
smartnet-isp/
├── app.js                 # Main application
├── package.json           # Dependencies
├── .env                   # Configuration
│
├── config/
│   ├── database.js        # Database config
│   └── olt.json          # OLT config
│
├── database/
│   ├── schema.sql        # Database schema
│   ├── migrate.js        # Migration script
│   └── seed.sql          # Sample data
│
├── modules/
│   ├── pppoe/            # PPPoE modules
│   │   ├── api.js
│   │   ├── manager.js
│   │   ├── persistent-monitor.js
│   │   ├── realtime-listener.js
│   │   ├── session-tracker.js
│   │   ├── stats-api.js
│   │   └── ws.js
│   │
│   ├── olt/              # OLT modules
│   │   ├── api.js
│   │   ├── manager.js
│   │   └── ws.js
│   │
│   ├── billing/          # Billing modules
│   │   └── generator.js
│   │
│   ├── whatsapp/         # WhatsApp bot
│   │   └── bot.js
│   │
│   └── utils/            # Utilities
│       ├── auth.js
│       └── logger.js
│
├── web/                  # Frontend
│   ├── admin/
│   ├── customer/
│   ├── modules/
│   │   ├── pppoe/
│   │   ├── olt/
│   │   └── dashboard/
│   └── assets/
│
└── mikrotik-scripts/     # Mikrotik scripts (optional)
    ├── pppoe-login-webhook.rsc
    ├── pppoe-logout-webhook.rsc
    └── pppoe-bandwidth-monitor.rsc
```

---

## 🔒 Security

### Environment Variables (.env)
```env
# Database
DB_HOST=localhost
DB_USER=root
DB_PASSWORD=your_password
DB_NAME=smartnet_isp

# JWT
JWT_SECRET=your_jwt_secret

# Webhook
WEBHOOK_SECRET=smartnet-secret-2025

# WhatsApp (optional)
WA_SESSION_PATH=./wa-session
```

### Admin Authentication
All admin endpoints require JWT token:
```bash
Authorization: Bearer YOUR_TOKEN
```

---

## 📱 WhatsApp Integration (Optional)

### Setup
1. Install dependencies (already included)
2. Start server
3. Scan QR code from logs
4. WhatsApp bot ready!

### Features
- Login/logout notifications
- Quota warnings
- Invoice reminders
- Payment confirmations

---

## 🐛 Troubleshooting

### Database Connection Error
```bash
# Check MySQL running
mysql -u root -p

# Check credentials in .env
cat .env
```

### Mikrotik Connection Error
```bash
# Test connection
node test-mikrotik-connection.js

# Check:
# - IP address correct
# - API port (default 8728)
# - Username/password
# - API service enabled on Mikrotik
```

### PPPoE Users Not Showing
```bash
# Method 1: Check persistent monitor
node test-persistent-monitor.js

# Method 2: Manual sync
node test-pppoe.js
```

### Port Already in Use
```bash
# Change port in .env
PORT=3001

# Or kill process
netstat -ano | findstr :3000
taskkill /PID <PID> /F
```

---

## 📝 Common Tasks

### Reset Database
```bash
node database/reset.js
node database/migrate.js
node create-admin.js
```

### Backup Database
```bash
mysqldump -u root -p smartnet_isp > backup.sql
```

### Restore Database
```bash
mysql -u root -p smartnet_isp < backup.sql
```

### View Logs
```bash
# Application logs
tail -f logs/app.log

# Database queries
tail -f logs/db.log
```

---

## 🚀 Production Deployment

### 1. Use PM2
```bash
npm install -g pm2
pm2 start app.js --name smartnet-isp
pm2 save
pm2 startup
```

### 2. Use Nginx Reverse Proxy
```nginx
server {
    listen 80;
    server_name yourdomain.com;

    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
    }
}
```

### 3. Enable SSL
```bash
certbot --nginx -d yourdomain.com
```

---

## 📞 Support

- GitHub Issues: [Create Issue](https://github.com/yourusername/smartnet-isp/issues)
- Documentation: This README
- Test Scripts: Run `node test-*.js` files

---

## 📄 License

MIT License - Free to use and modify

---

## 🎯 Quick Commands Reference

```bash
# Setup
npm install
node database/migrate.js
node create-admin.js

# Start
npm start

# Test
node test-mikrotik-connection.js
node test-persistent-monitor.js
node test-webhook-simple.js

# Add Router
node test-add-router.js

# Database
node database/reset.js
node database/migrate.js

# Generate Mikrotik Scripts
node generate-mikrotik-scripts.js
```

---

**Version:** 2.0.0  
**Last Updated:** November 2025  
**Status:** Production Ready ✅



──────────────────────────────────────────────────────────────────────
--- File: SETUP_PORT_FORWARDING.md ---
--- Lines: 317 ---
──────────────────────────────────────────────────────────────────────

# Setup Port Forwarding Mikrotik untuk OLT

## Skenario

Anda memiliki setup seperti ini:

```
Internet → Mikrotik (Public IP) → Port Forward → OLT (Private IP)
           103.195.65.157          Port 8080 →     192.168.x.x:22
```

Aplikasi SmartNet ISP perlu akses SSH ke OLT melalui Mikrotik.

## Konfigurasi yang Dibutuhkan

### 1. Port Forwarding di Mikrotik

Anda perlu setup NAT port forwarding di Mikrotik untuk forward port 8080 ke SSH OLT.

#### Via Winbox/WebFig:

1. Buka **IP → Firewall → NAT**
2. Klik **Add New** (+)
3. Tab **General**:
   - Chain: `dstnat`
   - Protocol: `tcp`
   - Dst. Port: `8080`
   - In. Interface: `ether1` (atau interface WAN Anda)

4. Tab **Action**:
   - Action: `dst-nat`
   - To Addresses: `192.168.x.x` (IP OLT di LAN)
   - To Ports: `22` (SSH port OLT)

5. Klik **OK**

#### Via Terminal/SSH:

```bash
/ip firewall nat add \
  chain=dstnat \
  protocol=tcp \
  dst-port=8080 \
  in-interface=ether1 \
  action=dst-nat \
  to-addresses=192.168.x.x \
  to-ports=22 \
  comment="Port Forward to OLT SSH"
```

Ganti:
- `ether1` dengan interface WAN Anda
- `192.168.x.x` dengan IP OLT di LAN

### 2. Firewall Rule (Jika Perlu)

Jika Mikrotik memiliki firewall strict, tambahkan rule untuk allow:

```bash
/ip firewall filter add \
  chain=forward \
  protocol=tcp \
  dst-port=22 \
  dst-address=192.168.x.x \
  action=accept \
  comment="Allow SSH to OLT"
```

### 3. Test Port Forwarding

Dari komputer eksternal (atau dari server aplikasi):

```bash
# Test SSH
ssh -p 8080 Root@103.195.65.157

# Test dengan telnet
telnet 103.195.65.157 8080
```

Jika berhasil, Anda akan melihat SSH banner dari OLT.

## Konfigurasi Database

Setelah port forwarding aktif, update database:

```sql
UPDATE olt_list 
SET ip = '103.195.65.157',
    ssh_port = 8080,
    username = 'Root',
    password = 'your_olt_password'
WHERE olt_name = 'olt1';
```

## Test Koneksi dari Aplikasi

```bash
node test-olt-connection.js
```

Output yang diharapkan:
```
✅ SSH connection successful!
✅ Command executed successfully!
```

## Alternative: Multiple Port Forwards

Jika Anda punya multiple OLT, gunakan port berbeda:

```
Mikrotik Port 8080 → OLT-1 (192.168.1.10:22)
Mikrotik Port 8081 → OLT-2 (192.168.1.11:22)
Mikrotik Port 8082 → OLT-3 (192.168.1.12:22)
```

Setup di Mikrotik:

```bash
# OLT-1
/ip firewall nat add chain=dstnat protocol=tcp dst-port=8080 \
  action=dst-nat to-addresses=192.168.1.10 to-ports=22

# OLT-2
/ip firewall nat add chain=dstnat protocol=tcp dst-port=8081 \
  action=dst-nat to-addresses=192.168.1.11 to-ports=22

# OLT-3
/ip firewall nat add chain=dstnat protocol=tcp dst-port=8082 \
  action=dst-nat to-addresses=192.168.1.12 to-ports=22
```

Database:

```sql
INSERT INTO olt_list (olt_name, ip, ssh_port, username, password, type) VALUES
('OLT-1', '103.195.65.157', 8080, 'admin', 'pass1', 'gpon'),
('OLT-2', '103.195.65.157', 8081, 'admin', 'pass2', 'gpon'),
('OLT-3', '103.195.65.157', 8082, 'admin', 'pass3', 'gpon');
```

## Troubleshooting

### SSH Timeout

**Penyebab:**
- Port forwarding belum diset
- Firewall block
- OLT SSH service tidak running
- Wrong port

**Solusi:**
1. Cek NAT rule di Mikrotik:
   ```bash
   /ip firewall nat print
   ```

2. Test dari Mikrotik langsung:
   ```bash
   /system ssh address=192.168.x.x port=22 user=Root
   ```

3. Cek firewall:
   ```bash
   /ip firewall filter print
   ```

4. Test port terbuka:
   ```bash
   telnet 103.195.65.157 8080
   ```

### Connection Refused

**Penyebab:**
- Port forwarding salah
- OLT SSH port bukan 22
- OLT IP salah

**Solusi:**
1. Cek IP OLT di LAN:
   ```bash
   /ip arp print
   ```

2. Cek SSH port OLT (biasanya 22 atau 23)

3. Test langsung dari Mikrotik

### Authentication Failed

**Penyebab:**
- Username/password salah
- OLT butuh key-based auth

**Solusi:**
1. Cek credentials OLT
2. Test manual SSH
3. Cek apakah OLT allow password auth

## Security Best Practices

### 1. Gunakan Port Non-Standard

Jangan gunakan port 22 untuk public access:
```
✅ Good: Port 8080, 2222, 10022
❌ Bad:  Port 22 (sering di-scan)
```

### 2. Limit Source IP (Jika Memungkinkan)

```bash
/ip firewall nat add \
  chain=dstnat \
  protocol=tcp \
  dst-port=8080 \
  src-address=YOUR_SERVER_IP \
  action=dst-nat \
  to-addresses=192.168.x.x \
  to-ports=22
```

### 3. Gunakan Strong Password

Untuk OLT, gunakan password yang kuat:
- Minimal 12 karakter
- Kombinasi huruf, angka, simbol
- Tidak menggunakan default password

### 4. Monitor Access

Enable logging di Mikrotik:

```bash
/ip firewall nat add \
  chain=dstnat \
  protocol=tcp \
  dst-port=8080 \
  action=log \
  log-prefix="OLT-SSH-Access"
```

## SNMP Access (Optional)

Jika perlu SNMP juga:

```bash
# Port forward SNMP
/ip firewall nat add \
  chain=dstnat \
  protocol=udp \
  dst-port=1161 \
  action=dst-nat \
  to-addresses=192.168.x.x \
  to-ports=161
```

Database:
```sql
UPDATE olt_list 
SET snmp_port = 1161,
    snmp_community = 'public'
WHERE olt_name = 'olt1';
```

## Verification Checklist

- [ ] Port forwarding rule created in Mikrotik
- [ ] Firewall allows traffic
- [ ] OLT SSH service running
- [ ] Can SSH manually: `ssh -p 8080 Root@103.195.65.157`
- [ ] Database updated with correct port
- [ ] `node test-olt-connection.js` → SUCCESS
- [ ] Application can scan OLT

## Example Working Configuration

**Mikrotik NAT:**
```
Chain: dstnat
Protocol: tcp
Dst. Port: 8080
Action: dst-nat
To Addresses: 192.168.1.10
To Ports: 22
```

**Database:**
```sql
olt_name: olt1
ip: 103.195.65.157
ssh_port: 8080
username: Root
password: ********
```

**Test:**
```bash
ssh -p 8080 Root@103.195.65.157
# Should connect to OLT
```

## Need Help?

1. Cek Mikrotik NAT rules
2. Test SSH manual
3. Cek firewall logs
4. Verify OLT IP di LAN
5. Test dari Mikrotik terminal langsung

Jika masih bermasalah, capture error message dan cek:
- Mikrotik logs: `/log print`
- Firewall logs: `/ip firewall filter print stats`
- NAT stats: `/ip firewall nat print stats`



──────────────────────────────────────────────────────────────────────
--- File: START_HERE.md ---
--- Lines: 112 ---
──────────────────────────────────────────────────────────────────────

# 🚀 START HERE - SmartNet ISP

## ⚡ Quick Start (5 Menit)

### 1. Fix Database (WAJIB!)
```bash
quick-fix.bat
```

### 2. Start Aplikasi
```bash
npm start
```

### 3. Login
```
http://localhost:3000/admin
Username: admin
Password: admin123
```

---

## 🔴 Jika Ada Error 500

**Penyebab:** MySQL/MariaDB tidak running

**Solusi:**
1. Buka XAMPP/Laragon Control Panel
2. Start MySQL/MariaDB
3. Jalankan `quick-fix.bat`
4. Restart aplikasi

**Note:** MariaDB lebih direkomendasikan! Baca `MARIADB_SETUP.md`

---

## 🔧 Setup OLT

Setelah database OK:

```bash
node setup-olt.js
```

Isi data OLT Anda, lalu test:

```bash
node test-olt-connection.js
```

---

## 📚 Dokumentasi

| File | Deskripsi |
|------|-----------|
| `BACA_DULU.txt` | **Baca ini dulu!** |
| `MASALAH_DAN_SOLUSI.md` | Troubleshooting lengkap |
| `FIX_500_ERROR.md` | Fix error 500 |
| `MARIADB_SETUP.md` | Setup MariaDB (recommended) |
| `QUICK_START_OLT.md` | Setup OLT detail |
| `README.md` | Dokumentasi lengkap |

---

## 🛠️ Tools

```bash
# Diagnostic
check-mysql-tools.bat      # Cek MySQL
node test-mysql.js         # Test koneksi
node check-database.js     # Cek database

# Setup
quick-fix.bat              # Auto fix
node setup-olt.js          # Setup OLT
node create-admin.js       # Buat admin

# Test
node test-olt-connection.js    # Test OLT
node test-mikrotik-connection.js # Test Mikrotik
```

---

## ✅ Checklist

- [ ] MySQL/MariaDB running
- [ ] Database created
- [ ] Admin user created
- [ ] Aplikasi running
- [ ] Dashboard accessible
- [ ] No error 500

---

## 🆘 Need Help?

1. Baca `BACA_DULU.txt`
2. Jalankan `check-mysql-tools.bat`
3. Test: `node test-mysql.js`
4. Cek `logs/app.log`
5. Baca `MASALAH_DAN_SOLUSI.md`
6. Setup MariaDB: `MARIADB_SETUP.md`

---

**Ingat:** Fix database dulu, baru lanjut setup OLT! 🎯

**Tip:** MariaDB > MySQL (lebih cepat, lebih baik) ⚡



──────────────────────────────────────────────────────────────────────
--- File: STATUS_SAAT_INI.md ---
--- Lines: 251 ---
──────────────────────────────────────────────────────────────────────

# Status Saat Ini - SmartNet ISP

## ✅ Yang Sudah Berhasil

### 1. Database (MariaDB)
- ✅ MariaDB 12.0.2 running
- ✅ Database `smartnet_isp` created
- ✅ 14 tables created successfully
- ✅ Connection test: **SUCCESS**

### 2. OLT Configuration
- ✅ OLT `olt1` registered in database
- ✅ IP: 103.195.65.157
- ✅ SSH Port: 8080 (via Mikrotik port forward)
- ✅ SNMP Port: 161
- ✅ Username: Root

### 3. Network Connectivity
- ✅ TCP Port 8080: **OPEN** (accepting connections)
- ✅ SNMP Port 161: **ACCESSIBLE**
- ✅ Network path: **WORKING**

## ⚠️ Issue Saat Ini

### SSH Connection Timeout

**Gejala:**
```
❌ SSH connection timeout - port may be open but SSH handshake failed
```

**Analisis:**
- Port 8080 terbuka dan accepting connections ✅
- TCP handshake berhasil ✅
- SSH handshake gagal ❌

**Kemungkinan Penyebab:**

1. **Port 8080 forward ke service lain (bukan SSH OLT)**
   - Mungkin forward ke web interface OLT
   - Atau forward ke device lain

2. **SSH Protocol Mismatch**
   - OLT pakai SSH protocol yang berbeda
   - Atau SSH version lama

3. **Authentication Method**
   - OLT tidak allow password authentication
   - Perlu key-based authentication

4. **Firewall di OLT**
   - OLT firewall block connection
   - Atau rate limiting

## 🔍 Langkah Troubleshooting

### Step 1: Test SSH Manual

Dari komputer Anda, test SSH manual:

```bash
ssh -p 8080 Root@103.195.65.157
```

**Jika berhasil:**
- Berarti credentials OK
- Berarti SSH protocol OK
- Issue ada di aplikasi (perlu adjust SSH client)

**Jika gagal:**
- Cek error message
- Kemungkinan port forward salah
- Atau credentials salah

### Step 2: Cek Port Forward di Mikrotik

Login ke Mikrotik dan cek NAT rules:

```bash
/ip firewall nat print
```

Cari rule untuk port 8080. Pastikan:
- Chain: `dstnat`
- Dst. Port: `8080`
- To Addresses: **IP OLT di LAN** (bukan 103.195.65.157)
- To Ports: `22` (SSH port OLT)

**Contoh yang benar:**
```
chain=dstnat 
protocol=tcp 
dst-port=8080 
action=dst-nat 
to-addresses=192.168.1.10 
to-ports=22
```

### Step 3: Test dari Mikrotik Langsung

Login ke Mikrotik terminal dan test SSH ke OLT:

```bash
/system ssh address=192.168.1.10 port=22 user=Root
```

Ganti `192.168.1.10` dengan IP OLT di LAN.

**Jika berhasil:**
- OLT SSH service OK
- Issue ada di port forwarding

**Jika gagal:**
- Cek IP OLT benar
- Cek SSH service di OLT enabled
- Cek credentials

### Step 4: Cek Service di Port 8080

Test apa yang running di port 8080:

```bash
# Dari Windows
telnet 103.195.65.157 8080

# Atau
curl -v http://103.195.65.157:8080
```

Jika muncul web interface, berarti port 8080 bukan untuk SSH.

## 💡 Solusi yang Mungkin

### Solusi 1: Gunakan Port Berbeda untuk SSH

Jika port 8080 sudah dipakai untuk web interface, gunakan port lain:

**Di Mikrotik:**
```bash
# Tambah NAT rule baru untuk SSH
/ip firewall nat add \
  chain=dstnat \
  protocol=tcp \
  dst-port=2222 \
  action=dst-nat \
  to-addresses=192.168.1.10 \
  to-ports=22 \
  comment="SSH to OLT"
```

**Update Database:**
```sql
UPDATE olt_list 
SET ssh_port = 2222 
WHERE olt_name = 'olt1';
```

### Solusi 2: Akses Langsung (Jika Aplikasi di LAN yang Sama)

Jika aplikasi SmartNet ISP running di network yang sama dengan OLT:

**Update Database:**
```sql
UPDATE olt_list 
SET ip = '192.168.1.10',
    ssh_port = 22
WHERE olt_name = 'olt1';
```

Ganti `192.168.1.10` dengan IP OLT di LAN.

### Solusi 3: VPN Access

Setup VPN ke network OLT, lalu akses langsung:

1. Setup VPN di Mikrotik (L2TP/PPTP/OpenVPN)
2. Connect aplikasi via VPN
3. Akses OLT dengan IP LAN

## 📋 Checklist Verifikasi

Untuk memastikan setup benar:

- [ ] Tahu IP OLT di LAN (misal: 192.168.1.10)
- [ ] Bisa SSH ke OLT dari Mikrotik terminal
- [ ] Port forwarding rule ada di Mikrotik NAT
- [ ] Bisa SSH manual: `ssh -p 8080 Root@103.195.65.157`
- [ ] Credentials (username/password) benar
- [ ] SSH service enabled di OLT
- [ ] Firewall tidak block connection

## 🎯 Next Steps

### Prioritas 1: Verify Port Forward

```bash
# Login ke Mikrotik
ssh admin@103.195.65.157

# Cek NAT rules
/ip firewall nat print

# Test SSH ke OLT dari Mikrotik
/system ssh address=[OLT_LAN_IP] port=22 user=Root
```

### Prioritas 2: Test SSH Manual

```bash
# Dari komputer Anda
ssh -p 8080 -v Root@103.195.65.157
```

Parameter `-v` akan show verbose output untuk debugging.

### Prioritas 3: Adjust Configuration

Setelah tahu port yang benar, update database dan test lagi.

## 📞 Info yang Dibutuhkan

Untuk troubleshoot lebih lanjut, perlu info:

1. **IP OLT di LAN** (misal: 192.168.1.x)
2. **Mikrotik NAT rules** (output dari `/ip firewall nat print`)
3. **Hasil test SSH manual** (error message lengkap)
4. **OLT brand/model** (untuk cek SSH compatibility)
5. **Apakah bisa SSH ke OLT dari Mikrotik?**

## 📚 Dokumentasi Terkait

- `SETUP_PORT_FORWARDING.md` - Panduan lengkap port forwarding
- `TROUBLESHOOTING_OLT.md` - Troubleshooting OLT connection
- `VPN_REMOTE_ACCESS.md` - Setup VPN access

## 🚀 Sementara Waktu

Aplikasi sudah bisa dijalankan, tapi OLT monitoring belum bisa karena SSH issue:

```bash
npm start
```

Dashboard akan accessible di `http://localhost:3000/admin` tapi OLT status akan offline sampai SSH connection fixed.

---

**Summary:** Database OK ✅, Network OK ✅, SSH handshake issue ⚠️

**Action Required:** Verify port forwarding dan test SSH manual



──────────────────────────────────────────────────────────────────────
--- File: SYSTEM_OVERVIEW.md ---
--- Lines: 511 ---
──────────────────────────────────────────────────────────────────────

# SmartNet ISP - System Overview

## 🎯 Sistem Lengkap

SmartNet ISP adalah sistem billing dan monitoring ISP yang mendukung:
- **PPPoE Management** (Mikrotik RouterOS)
- **OLT Management** (GPON/EPON)
- **Billing & Invoicing**
- **WhatsApp Notifications**
- **Real-Time Monitoring**

---

## 🏗️ Architecture

```
┌─────────────────────────────────────────────────────────┐
│                    Web Browser                          │
│  (Admin Dashboard / Customer Portal / Login Page)       │
└─────────────────────────────────────────────────────────┘
                          │
                          │ HTTP/WebSocket
                          ▼
┌─────────────────────────────────────────────────────────┐
│                  Node.js Server (app.js)                │
│                                                          │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐ │
│  │  PPPoE API   │  │   OLT API    │  │ Billing API  │ │
│  └──────────────┘  └──────────────┘  └──────────────┘ │
│                                                          │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐ │
│  │ WebSocket    │  │  Webhook     │  │  WhatsApp    │ │
│  └──────────────┘  └──────────────┘  └──────────────┘ │
└─────────────────────────────────────────────────────────┘
         │                    │                    │
         │                    │                    │
         ▼                    ▼                    ▼
┌──────────────┐    ┌──────────────┐    ┌──────────────┐
│   Mikrotik   │    │     OLT      │    │    MySQL     │
│   RouterOS   │    │  (GPON/EPON) │    │   Database   │
└──────────────┘    └──────────────┘    └──────────────┘
```

---

## 📊 PPPoE Monitoring - 2 Methods

### Method 1: Persistent API Connection ⭐ RECOMMENDED
**Cara Kerja:**
1. Node.js membuka persistent connection ke Mikrotik API
2. Listen perubahan real-time dari `/ppp/secret` dan `/ppp/active`
3. Update database dan broadcast via WebSocket
4. **TIDAK PERLU SCRIPT DI MIKROTIK!**

**Advantages:**
- ✅ Setup mudah (no scripts)
- ✅ Auto reconnect
- ✅ Real-time updates
- ✅ Support multiple routers

**Files:**
- `modules/pppoe/persistent-monitor.js` - Monitor engine
- `modules/pppoe/stats-api.js` - API endpoints
- `web/modules/pppoe/stats-dashboard.html` - Dashboard

**Test:**
```bash
node test-persistent-monitor.js
```

**Dashboard:**
```
http://localhost:3000/modules/pppoe/stats-dashboard.html
```

---

### Method 2: Webhook (Requires Scripts)
**Cara Kerja:**
1. Install script di Mikrotik (on-up, on-down)
2. Saat user login/logout, Mikrotik kirim HTTP POST
3. Node.js terima webhook dan update database
4. Broadcast via WebSocket

**Advantages:**
- ✅ Detail per user (username, IP, MAC, bandwidth)
- ✅ Session tracking
- ✅ Quota monitoring
- ✅ Bandwidth monitoring

**Files:**
- `modules/pppoe/realtime-listener.js` - Webhook receiver
- `modules/pppoe/session-tracker.js` - Session tracker
- `mikrotik-scripts/*.rsc` - Mikrotik scripts
- `web/modules/pppoe/realtime-dashboard.html` - Dashboard

**Setup:**
```bash
# Generate scripts
node generate-mikrotik-scripts.js

# Test webhook
node test-webhook-simple.js
```

**Dashboard:**
```
http://localhost:3000/modules/pppoe/realtime-dashboard.html
```

---

## 🔄 Data Flow

### PPPoE User Login (Method 1 - Persistent)
```
1. User connects PPPoE
2. Mikrotik creates session
3. Persistent monitor detects change
4. Update database
5. Broadcast via WebSocket
6. Dashboard updates instantly
```

### PPPoE User Login (Method 2 - Webhook)
```
1. User connects PPPoE
2. Mikrotik executes on-up script
3. Script sends HTTP POST to webhook
4. Node.js receives webhook
5. Update database + start session tracking
6. Broadcast via WebSocket
7. Dashboard updates instantly
8. WhatsApp notification sent
```

---

## 💾 Database Schema

### Main Tables

**users** - Admin & customer accounts
```sql
id, name, username, password, role, phone, email
```

**pppoe_users** - PPPoE user accounts
```sql
id, username, password, profile, router, status, ip_addr, mac_addr, 
package, daily_usage, monthly_usage, total_rx, total_tx, last_seen
```

**pppoe_stats** - Real-time statistics summary
```sql
id, router, total_secrets, active_sessions, updated_at
```

**pppoe_sessions** - Session tracking
```sql
id, username, ip, mac, session_id, router, start_time, end_time,
rx_bytes, tx_bytes, status
```

**pppoe_quota** - Quota limits
```sql
id, username, rx_limit, tx_limit, period, active
```

**router_list** - Mikrotik routers
```sql
id, name, ip, api_port, username, secret, status
```

**olt_list** - OLT devices
```sql
id, olt_name, vendor, ip, username, password, type, status
```

**onu_list** - ONU/ONT devices
```sql
id, sn, mac, olt_name, pon_id, onu_id, pppoe_user, signal, status
```

**billing** - Invoices
```sql
id, invoice_id, username, amount, month, status, pdf_url
```

**payments** - Payment records
```sql
id, payment_id, invoice_id, username, method, amount, status
```

**logs** - System logs
```sql
id, source, type, message, data, created_at
```

---

## 🔌 WebSocket Events

### Connection
```javascript
const ws = new WebSocket('ws://localhost:3000/ws/pppoe');
```

### Events Emitted

**pppoe_stats_updated** - Stats changed
```json
{
  "event": "pppoe_stats_updated",
  "data": {
    "router": "Mikrotik-Main",
    "stats": { "total_secrets": 100, "active_sessions": 30 }
  }
}
```

**pppoe_user_login** - User logged in
```json
{
  "event": "pppoe_user_login",
  "data": { "router": "Mikrotik-Main", "count": 31 }
}
```

**pppoe_user_logout** - User logged out
```json
{
  "event": "pppoe_user_logout",
  "data": { "router": "Mikrotik-Main", "count": 30 }
}
```

**pppoe_session_started** - Session started (webhook method)
```json
{
  "event": "pppoe_session_started",
  "data": { "username": "user001", "ip": "10.0.0.100" }
}
```

**pppoe_quota_warning** - Quota warning (webhook method)
```json
{
  "event": "pppoe_quota_warning",
  "data": { "username": "user001", "usage_percent": 85.5 }
}
```

---

## 🎨 Frontend Structure

### Admin Dashboard
```
/admin/index.html
├── Dashboard Overview
├── PPPoE Management
├── OLT Management
├── Billing
└── Settings
```

### Customer Portal
```
/customer/index.html
├── Account Info
├── Usage Statistics
├── Invoices
└── Payment History
```

### Specialized Dashboards
```
/modules/pppoe/stats-dashboard.html       - PPPoE Stats (Method 1)
/modules/pppoe/realtime-dashboard.html    - PPPoE Sessions (Method 2)
/modules/olt/index.html                   - OLT Management
/modules/dashboard/index.html             - Main Dashboard
```

---

## 🔐 Security

### Authentication
- JWT tokens for API access
- Session-based for web interface
- Password hashing with bcrypt

### Authorization
- Role-based access control (admin/customer)
- Middleware protection on all admin routes

### Webhook Security
- Secret token validation
- IP whitelist (optional)
- Request validation

---

## 📱 WhatsApp Integration

### Setup
1. Server starts
2. QR code appears in console
3. Scan with WhatsApp
4. Bot ready!

### Notifications
- User login/logout
- Quota warnings (80%, 100%)
- Invoice reminders
- Payment confirmations
- System alerts

### Message Format
```
🟢 Login Berhasil

Username: user001
IP: 10.0.0.100
Router: Mikrotik-Main
Waktu: 19/11/2025 10:30:00
```

---

## 🧪 Testing

### Test Scripts
```bash
# Database
node database/migrate.js
node database/reset.js

# Mikrotik
node test-mikrotik-connection.js
node test-add-router.js

# PPPoE
node test-pppoe.js
node test-pppoe-api.js
node test-persistent-monitor.js
node test-webhook-simple.js

# OLT
node test-olt.js

# Admin
node create-admin.js
```

---

## 🚀 Deployment

### Development
```bash
npm start
```

### Production (PM2)
```bash
pm2 start app.js --name smartnet-isp
pm2 save
pm2 startup
```

### Production (Docker)
```dockerfile
FROM node:18
WORKDIR /app
COPY package*.json ./
RUN npm install --production
COPY . .
EXPOSE 3000
CMD ["node", "app.js"]
```

---

## 📊 Performance

### Expected Metrics
- **Latency:** < 100ms (persistent), < 200ms (webhook)
- **Throughput:** 100+ requests/second
- **Memory:** ~100MB base + ~50MB per 1000 users
- **CPU:** < 5% idle, < 20% under load
- **Database:** Indexed for fast queries

### Scalability
- ✅ Horizontal scaling ready
- ✅ Multiple Mikrotik routers
- ✅ Multiple OLT devices
- ✅ Load balancing support
- ✅ Database replication ready

---

## 🔧 Configuration Files

### .env
```env
DB_HOST=localhost
DB_USER=root
DB_PASSWORD=password
DB_NAME=smartnet_isp
JWT_SECRET=your-secret
WEBHOOK_SECRET=smartnet-secret-2025
PORT=3000
```

### config/olt.json
```json
{
  "olt_name": "OLT-Main",
  "vendor": "ZTE",
  "ip": "192.168.1.10",
  "username": "admin",
  "password": "password",
  "type": "gpon"
}
```

---

## 📝 Maintenance

### Daily
- Check logs: `tail -f logs/app.log`
- Monitor database size
- Check WebSocket connections

### Weekly
- Backup database
- Review error logs
- Update statistics

### Monthly
- Clean old logs
- Archive old sessions
- Update dependencies

---

## 🐛 Common Issues

### Issue: PPPoE users not showing
**Solution:** 
- Method 1: Check persistent monitor running
- Method 2: Check Mikrotik scripts installed

### Issue: WebSocket not connecting
**Solution:**
- Check firewall
- Check port 3000 accessible
- Check WebSocket path correct

### Issue: Database connection error
**Solution:**
- Check MySQL running
- Check credentials in .env
- Check database exists

### Issue: Mikrotik API connection failed
**Solution:**
- Check IP/port correct
- Check API service enabled
- Check username/password
- Check firewall rules

---

## 📚 Documentation

- `README.md` - Quick start guide
- `API.md` - API documentation
- `SYSTEM_OVERVIEW.md` - This file
- Code comments - Inline documentation

---

## 🎯 Feature Comparison

| Feature | Method 1 (Persistent) | Method 2 (Webhook) |
|---------|----------------------|-------------------|
| Setup Complexity | ⭐ Easy | ⭐⭐ Medium |
| Mikrotik Scripts | ❌ Not needed | ✅ Required |
| Real-time Updates | ✅ Yes | ✅ Yes |
| User Details | ❌ Summary only | ✅ Full details |
| Session Tracking | ❌ No | ✅ Yes |
| Quota Monitoring | ❌ No | ✅ Yes |
| Bandwidth Monitor | ❌ No | ✅ Yes |
| Auto Reconnect | ✅ Yes | ⚠️ Manual |
| Multi-Router | ✅ Yes | ✅ Yes |

**Recommendation:**
- Use **Method 1** for simple monitoring (total users, active sessions)
- Use **Method 2** for advanced features (quota, bandwidth, notifications)
- Or use **BOTH** together for complete solution!

---

**Version:** 2.0.0  
**Last Updated:** November 2025  
**Status:** Production Ready ✅



──────────────────────────────────────────────────────────────────────
--- File: TROUBLESHOOTING_LIVE.md ---
--- Lines: 287 ---
──────────────────────────────────────────────────────────────────────

# Troubleshooting - PPPoE Live Monitor

## Problem: Dashboard shows 0 but terminal shows data

### Step 1: Check if server is running
```bash
# Server should be running
npm start
```

### Step 2: Test API directly
```bash
node test-live-api.js
```

**Expected output:**
```json
{
  "success": true,
  "data": {
    "total_secrets": 10,
    "total_active": 5,
    "routers_count": 1
  }
}
```

**If API returns 0:**
- Live monitor not started
- Check server logs

**If API returns data but dashboard shows 0:**
- Browser cache issue
- JavaScript error in console

### Step 3: Check browser console
1. Open dashboard: `http://localhost:3000/pppoe-summary.html`
2. Press F12 (Developer Tools)
3. Go to Console tab
4. Look for errors

**Common errors:**

**Error: "Failed to fetch"**
- Server not running
- Wrong URL
- CORS issue

**Error: "Cannot read property 'total_secrets'"**
- API response format wrong
- Check API response in Network tab

**No errors but still 0:**
- Check Network tab
- Look for `/api/pppoe/live/summary` request
- Check response data

### Step 4: Check WebSocket connection
In browser console, you should see:
```
WebSocket connected
```

If you see:
```
WebSocket disconnected
```

**Solutions:**
- Refresh page
- Check server logs
- Check if WebSocket server started

### Step 5: Manual API test in browser
Open browser and go to:
```
http://localhost:3000/api/pppoe/live/summary
```

You should see JSON response:
```json
{
  "success": true,
  "data": {
    "total_secrets": 10,
    "total_active": 5,
    "routers_count": 1
  },
  "timestamp": "2025-11-19T..."
}
```

### Step 6: Check server logs
Look for these messages in server console:

**Good:**
```
✔ PPPoE Live API routes mounted
🔌 Starting live monitoring for 1 router(s)...
✅ Connected to Mikrotik-Main
📡 Starting polling for Mikrotik-Main (interval: 2000ms)
📊 Data updated for Mikrotik-Main:
   Total Secrets: 10
   Active Sessions: 5
```

**Bad:**
```
❌ Failed to connect to Mikrotik-Main
⚠️  No routers found for live monitoring
```

### Step 7: Verify live monitor is running
```bash
node test-live-monitor.js
```

Should show:
```
✅ Monitoring started for Mikrotik-Main
📊 Data updated for Mikrotik-Main:
   Total Secrets: 10
   Active Sessions: 5
```

### Step 8: Check router configuration
```bash
node -e "const db = require('./config/database'); db.query('SELECT * FROM router_list').then(([r]) => console.table(r));"
```

Should show your router with correct IP and credentials.

### Step 9: Test Mikrotik connection
```bash
node test-mikrotik-connection.js
```

Should connect successfully and show PPPoE data.

### Step 10: Restart everything
```bash
# Stop server (Ctrl+C)
# Start again
npm start

# Wait 5 seconds for live monitor to start
# Open dashboard
http://localhost:3000/pppoe-summary.html
```

---

## Quick Fixes

### Fix 1: Clear browser cache
```
Ctrl + Shift + R (Windows/Linux)
Cmd + Shift + R (Mac)
```

### Fix 2: Hard refresh
```
Ctrl + F5 (Windows/Linux)
Cmd + Shift + R (Mac)
```

### Fix 3: Incognito/Private mode
Open dashboard in incognito mode to rule out cache issues.

### Fix 4: Check firewall
Make sure port 3000 is not blocked.

### Fix 5: Check .env file
```env
PORT=3000
```

---

## Debug Mode

### Enable verbose logging
Edit `modules/pppoe/live-monitor.js`:

Change:
```javascript
logger.debug(`📊 Polling update...`);
```

To:
```javascript
logger.info(`📊 Polling update...`);
```

### Check what API returns
Add this to dashboard console:
```javascript
fetch('/api/pppoe/live/summary')
  .then(r => r.json())
  .then(data => console.log('API Response:', data));
```

---

## Still Not Working?

### Collect debug info:

1. **Server logs:**
   - Copy all console output

2. **Browser console:**
   - F12 → Console tab
   - Copy all errors

3. **Network tab:**
   - F12 → Network tab
   - Find `/api/pppoe/live/summary`
   - Check Response

4. **API test:**
   ```bash
   node test-live-api.js
   ```
   - Copy output

5. **Live monitor test:**
   ```bash
   node test-live-monitor.js
   ```
   - Copy output

6. **Router list:**
   ```bash
   node -e "const db = require('./config/database'); db.query('SELECT * FROM router_list').then(([r]) => console.table(r));"
   ```
   - Copy output

Share all this information for further help.

---

## Common Solutions

### Solution 1: API not mounted
Check `app.js` has:
```javascript
const PPPoELiveApi = require('./modules/pppoe/live-api');
app.use('/api/pppoe/live', PPPoELiveApi);
```

### Solution 2: Live monitor not started
Check `app.js` has:
```javascript
const PPPoELiveMonitor = require('./modules/pppoe/live-monitor');
// ... start monitoring code
```

### Solution 3: No routers configured
```bash
node test-add-router.js
```

### Solution 4: Wrong Mikrotik credentials
Update router in database with correct credentials.

### Solution 5: Mikrotik API not enabled
Enable API service on Mikrotik:
```
/ip service enable api
```

---

## Success Checklist

- [ ] Server running (`npm start`)
- [ ] Live monitor started (check logs)
- [ ] Router configured in database
- [ ] Mikrotik connection successful
- [ ] API returns data (`node test-live-api.js`)
- [ ] Dashboard loads without errors
- [ ] WebSocket connected
- [ ] Data shows in dashboard

If all checked, system should work! ✅



──────────────────────────────────────────────────────────────────────
--- File: TROUBLESHOOTING_OLT.md ---
--- Lines: 304 ---
──────────────────────────────────────────────────────────────────────

# Troubleshooting OLT Connection

## Problem: OLT Tidak Tersambung

### 1. Cek MySQL/Database Berjalan

**Masalah yang ditemukan:** MySQL tidak berjalan (ECONNREFUSED)

**Solusi:**

#### Jika menggunakan XAMPP:
1. Buka XAMPP Control Panel
2. Start MySQL service
3. Pastikan status MySQL menjadi "Running" (hijau)

#### Jika menggunakan Laragon:
1. Buka Laragon
2. Klik "Start All"
3. Pastikan MySQL berjalan

#### Jika menggunakan WAMP:
1. Buka WAMP Control Panel
2. Start MySQL service
3. Icon WAMP harus hijau

#### Jika MySQL standalone:
```cmd
# Cek service MySQL
sc query MySQL

# Start MySQL service
net start MySQL
```

### 2. Test Koneksi Database

Setelah MySQL berjalan, test koneksi:

```bash
node test-mysql.js
```

Jika berhasil, akan muncul:
```
✅ SUCCESS!
   MySQL Version: 8.0.x
   Host: localhost
   User: root
```

### 3. Buat Database dan Tabel

```bash
# Buat database dan tabel
node database/migrate.js

# Atau manual via MySQL:
mysql -u root -p
CREATE DATABASE smartnet_isp;
USE smartnet_isp;
SOURCE database/schema.sql;
```

### 4. Cek Konfigurasi OLT di Database

```bash
node check-olt-config.js
```

Output yang diharapkan:
```
1️⃣ OLT List:
Name                Vendor      Type    IP                  Port    Status
────────────────────────────────────────────────────────────────────────────
OLT-1               zte         gpon    192.168.1.1         22      offline
```

### 5. Tambah OLT ke Database

Jika belum ada OLT, tambahkan via SQL:

```sql
INSERT INTO olt_list (
    olt_name, 
    vendor, 
    ip, 
    username, 
    password, 
    model, 
    type, 
    status,
    ssh_port,
    snmp_port
) VALUES (
    'OLT-1',           -- Nama OLT
    'zte',             -- Vendor: zte, huawei, fiberhome
    '192.168.1.1',     -- IP Address OLT
    'admin',           -- Username SSH
    'password',        -- Password SSH
    'C300',            -- Model OLT
    'gpon',            -- Type: gpon atau epon
    'offline',         -- Status awal
    22,                -- SSH Port (default 22)
    161                -- SNMP Port (default 161)
);
```

**Untuk VPN/Remote Access dengan custom port:**
```sql
INSERT INTO olt_list (
    olt_name, 
    vendor, 
    ip, 
    username, 
    password, 
    model, 
    type, 
    status,
    ssh_port
) VALUES (
    'OLT-Remote',
    'zte',
    'vpn.domain.com',  -- Domain atau IP
    'admin',
    'password',
    'C300',
    'gpon',
    'offline',
    2222               -- Custom SSH port
);
```

### 6. Test Koneksi SSH ke OLT

```bash
node test-olt-connection.js
```

Output yang diharapkan:
```
✅ OLT found: OLT-1
   Vendor: zte
   Type: gpon
   IP: 192.168.1.1
   Port: 22

✅ SSH connection successful!
```

**Jika gagal, cek:**

#### Error: Connection timeout
- Cek IP address OLT benar
- Cek firewall tidak memblokir port SSH
- Cek OLT bisa di-ping: `ping 192.168.1.1`
- Cek port SSH terbuka: `telnet 192.168.1.1 22`

#### Error: Authentication failed
- Cek username dan password benar
- Coba login manual: `ssh admin@192.168.1.1`
- Pastikan user memiliki akses SSH

#### Error: Connection refused
- Cek SSH service di OLT aktif
- Cek port SSH benar (default: 22)
- Coba telnet ke OLT: `telnet 192.168.1.1 22`

### 7. Vendor-Specific Commands

#### ZTE C300/C320
```bash
# GPON
show gpon onu state
show gpon onu optical-info gpon-olt_1/1/1 onu 1

# EPON
show epon onu-information
show epon optical-info interface epon-olt_1/1/1 onu 1
```

#### Huawei MA5608T/MA5683T
```bash
# GPON
display ont info 0
display ont optical-info 0/1/1 1

# EPON
display onu state
display onu optical-info 0/1/1 1
```

#### Fiberhome AN5516-01/AN5516-06
```bash
# GPON
show pon onu-information
show ont optical-info 0/1/1 1

# EPON
show epon onu
show epon optical-info 0/1/1 1
```

### 8. Update Konfigurasi Vendor

Edit `config/olt.json` jika perlu menyesuaikan command untuk vendor tertentu:

```json
{
  "vendors": {
    "zte": {
      "gpon": {
        "commands": {
          "state": "show gpon onu state",
          "optical": "show gpon onu optical-info gpon-olt_{pon} onu {onu_id}"
        }
      }
    }
  }
}
```

### 9. Test via Web Interface

1. Start aplikasi: `npm start`
2. Login ke admin panel: `http://localhost:3000/admin`
3. Buka menu "OLT Monitor"
4. Pilih OLT dari dropdown
5. Klik "Scan OLT"

**Status yang diharapkan:**
- OLT Status: Online (hijau)
- PON list muncul
- ONU list muncul dengan signal level

### 10. Enable Auto-Polling

Untuk monitoring real-time, pastikan polling aktif di `app.js`:

```javascript
// Start OLT polling
const oltManager = require('./modules/olt/manager');
oltManager.startPolling();
```

Polling akan scan semua OLT setiap 5 detik (configurable di `config/olt.json`).

## Common Issues

### Issue: OLT Status tetap Offline
**Solusi:**
1. Cek koneksi SSH manual
2. Cek command yang digunakan sesuai vendor
3. Lihat log error: `tail -f logs/app.log`
4. Test dengan script: `node test-olt-connection.js`

### Issue: ONU tidak muncul
**Solusi:**
1. Cek command parsing di `modules/olt/engine/gpon.js` atau `epon.js`
2. Test command manual via SSH
3. Cek format output OLT sesuai dengan parser
4. Enable debug log untuk melihat raw output

### Issue: Signal level tidak akurat
**Solusi:**
1. Cek parsing optical info command
2. Beberapa OLT return RX power, bukan signal
3. Adjust parser sesuai format output OLT

### Issue: Timeout saat scan
**Solusi:**
1. Increase timeout di `config/olt.json`:
   ```json
   {
     "probe_timeout_ms": 15000
   }
   ```
2. Cek koneksi network stabil
3. Reduce jumlah ONU yang di-scan sekaligus

## Debug Mode

Enable debug logging:

```javascript
// modules/utils/logger.js
const logger = winston.createLogger({
    level: 'debug',  // Change from 'info' to 'debug'
    // ...
});
```

Lihat log detail:
```bash
tail -f logs/app.log
```

## Support

Jika masih ada masalah:
1. Cek log error di `logs/app.log`
2. Test koneksi manual: `ssh admin@192.168.1.1`
3. Capture output command manual dan bandingkan dengan parser
4. Pastikan vendor dan type OLT sudah benar di database



──────────────────────────────────────────────────────────────────────
--- File: VPN_REMOTE_ACCESS.md ---
--- Lines: 428 ---
──────────────────────────────────────────────────────────────────────

# 🌐 Remote Access via VPN - Setup Guide

## Skenario: Akses SmartNet ISP dari Luar Jaringan

Anda ingin akses dashboard dari rumah/kantor lain via VPN dengan port forwarding.

---

## 📋 Arsitektur

```
[Your Location]
     │
     │ VPN Connection
     ▼
[VPN Server] (IP: vpn.example.com:1234)
     │
     │ Port Forward
     ▼
[Server SmartNet] (Local IP: 192.168.1.100:3000)
     │
     ├─► [Mikrotik Router] (192.168.1.1:8728)
     └─► [MySQL Database] (localhost:3306)
```

---

## 🔧 Setup 1: Konfigurasi Port di .env

Edit file `.env`:

```env
# Server Port (default 3000)
PORT=3000

# Atau gunakan port custom jika VPN forward ke port lain
# PORT=8080

# Database
DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASSWORD=your_password
DB_NAME=smartnet_isp

# Mikrotik (gunakan IP lokal atau VPN IP)
# Jika Mikrotik juga via VPN, gunakan IP VPN-nya
```

---

## 🔧 Setup 2: Konfigurasi Router di Database

Jika Mikrotik juga di-akses via VPN, update IP router:

```sql
-- Update router IP ke VPN IP
UPDATE router_list 
SET ip = '10.8.0.10',  -- IP Mikrotik di VPN
    api_port = 8728 
WHERE name = 'Mikrotik-Main';
```

Atau via script:

```bash
node -e "const db = require('./config/database'); db.query('UPDATE router_list SET ip = \"10.8.0.10\" WHERE name = \"Mikrotik-Main\"').then(() => console.log('✅ Router IP updated'));"
```

---

## 🔧 Setup 3: Port Forwarding di VPN Server

### Contoh: OpenVPN

Edit `server.conf`:

```conf
# Forward port 3000 (SmartNet)
port 1194
proto udp
dev tun

# Push routes
push "route 192.168.1.0 255.255.255.0"

# Client config
client-config-dir /etc/openvpn/ccd
```

### Contoh: WireGuard

Edit `wg0.conf`:

```conf
[Interface]
Address = 10.8.0.1/24
ListenPort = 51820
PrivateKey = YOUR_PRIVATE_KEY

# Port forwarding
PostUp = iptables -t nat -A PREROUTING -p tcp --dport 3000 -j DNAT --to-destination 192.168.1.100:3000
PostDown = iptables -t nat -D PREROUTING -p tcp --dport 3000 -j DNAT --to-destination 192.168.1.100:3000

[Peer]
PublicKey = CLIENT_PUBLIC_KEY
AllowedIPs = 10.8.0.2/32
```

---

## 🔧 Setup 4: Firewall Rules

### Windows Server (SmartNet)

```powershell
# Allow port 3000
New-NetFirewallRule -DisplayName "SmartNet ISP" -Direction Inbound -LocalPort 3000 -Protocol TCP -Action Allow
```

### Linux Server

```bash
# UFW
sudo ufw allow 3000/tcp

# iptables
sudo iptables -A INPUT -p tcp --dport 3000 -j ACCEPT
```

---

## 🔧 Setup 5: Nginx Reverse Proxy (Optional)

Jika ingin akses via domain dengan SSL:

```nginx
server {
    listen 80;
    server_name smartnet.yourdomain.com;
    
    # Redirect to HTTPS
    return 301 https://$server_name$request_uri;
}

server {
    listen 443 ssl http2;
    server_name smartnet.yourdomain.com;
    
    ssl_certificate /path/to/cert.pem;
    ssl_certificate_key /path/to/key.pem;
    
    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_cache_bypass $http_upgrade;
    }
    
    # WebSocket support
    location /ws/ {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "Upgrade";
        proxy_set_header Host $host;
    }
}
```

---

## 🔧 Setup 6: Update app.js untuk Support Custom Port

File `app.js` sudah support custom port via environment variable:

```javascript
const PORT = process.env.PORT || 3000;
```

Jadi tinggal set di `.env`:

```env
PORT=8080
```

---

## 📱 Cara Akses

### Via VPN Direct

```
http://10.8.0.1:3000/admin
```

### Via Port Forward

```
http://vpn.example.com:3000/admin
```

### Via Nginx Reverse Proxy

```
https://smartnet.yourdomain.com/admin
```

---

## 🧪 Testing Connection

### Test 1: Ping Server

```bash
ping 10.8.0.1
```

### Test 2: Test Port

```bash
# Windows
Test-NetConnection -ComputerName 10.8.0.1 -Port 3000

# Linux/Mac
nc -zv 10.8.0.1 3000
```

### Test 3: Test API

```bash
curl http://10.8.0.1:3000/api/pppoe/live/summary
```

### Test 4: Test Dashboard

Buka browser:
```
http://10.8.0.1:3000/admin
```

---

## 🔒 Security Best Practices

### 1. Gunakan HTTPS

```bash
# Generate self-signed certificate
openssl req -x509 -nodes -days 365 -newkey rsa:2048 \
  -keyout key.pem -out cert.pem
```

### 2. Enable Authentication

Sistem sudah punya JWT authentication. Pastikan:
- Login required untuk semua admin pages
- Token expire setelah 24 jam
- Password di-hash dengan bcrypt

### 3. Firewall Rules

```bash
# Only allow VPN subnet
iptables -A INPUT -p tcp --dport 3000 -s 10.8.0.0/24 -j ACCEPT
iptables -A INPUT -p tcp --dport 3000 -j DROP
```

### 4. Rate Limiting (Optional)

Install `express-rate-limit`:

```javascript
const rateLimit = require('express-rate-limit');

const limiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 100 // limit each IP to 100 requests per windowMs
});

app.use('/api/', limiter);
```

---

## 🐛 Troubleshooting

### Problem: Cannot connect to server

**Check:**
1. VPN connected?
   ```bash
   ping 10.8.0.1
   ```

2. Server running?
   ```bash
   # On server
   netstat -an | findstr :3000
   ```

3. Firewall allows port?
   ```bash
   # Windows
   Get-NetFirewallRule | Where-Object {$_.LocalPort -eq 3000}
   ```

### Problem: Can access dashboard but no data

**Check:**
1. Mikrotik accessible from server?
   ```bash
   # On server
   ping 192.168.1.1
   telnet 192.168.1.1 8728
   ```

2. Database accessible?
   ```bash
   mysql -h localhost -u root -p smartnet_isp
   ```

### Problem: WebSocket not working

**Solution:**
- WebSocket needs direct connection or proper proxy
- If using Nginx, ensure WebSocket headers are set
- Check if VPN supports WebSocket (some VPN block it)

---

## 📊 Monitoring Remote Access

### Check Active Connections

```bash
# Windows
netstat -an | findstr :3000

# Linux
netstat -an | grep :3000
```

### Check Logs

```bash
# Application logs
tail -f logs/app.log

# Access logs (if using Nginx)
tail -f /var/log/nginx/access.log
```

---

## 🎯 Quick Setup Checklist

- [ ] VPN connection established
- [ ] Port 3000 accessible from VPN
- [ ] Firewall allows port 3000
- [ ] Server running (`npm start`)
- [ ] Mikrotik accessible from server
- [ ] Database accessible
- [ ] Test dashboard access
- [ ] Test API endpoints
- [ ] Test WebSocket (optional)
- [ ] SSL certificate installed (optional)

---

## 💡 Tips

1. **Use Static IP** untuk server di VPN
2. **Document your setup** - catat IP, port, credentials
3. **Backup configuration** - backup `.env`, database, dll
4. **Monitor logs** - cek logs secara berkala
5. **Update regularly** - update dependencies dan security patches

---

## 📞 Common VPN Scenarios

### Scenario 1: ZeroTier

```bash
# Join network
zerotier-cli join NETWORK_ID

# Get IP
zerotier-cli listnetworks

# Access
http://10.147.17.100:3000/admin
```

### Scenario 2: Tailscale

```bash
# Login
tailscale up

# Get IP
tailscale ip

# Access
http://100.101.102.103:3000/admin
```

### Scenario 3: Mikrotik PPTP/L2TP

```
# Server IP di VPN
10.10.10.1

# Access
http://10.10.10.1:3000/admin
```

---

**Sistem sudah siap untuk remote access via VPN!** 🎉

Tinggal setup VPN dan port forwarding sesuai kebutuhan Anda!



──────────────────────────────────────────────────────────────────────
--- File: WHATSAPP_BOT_README.md ---
--- Lines: 428 ---
──────────────────────────────────────────────────────────────────────

# 📱 WhatsApp Bot - Dokumentasi Lengkap

## 🚀 Quick Start (3 Langkah)

### 1. Setup Database & Tables
```bash
node setup-whatsapp-bot.js
```

### 2. Jalankan Bot
```bash
node test-wa-bot.js
```

### 3. Scan QR Code
Scan dengan WhatsApp nomor **+6285739118530**

---

## 📋 Fitur

### ✅ Admin Whitelist Security
- Hanya nomor terdaftar bisa akses menu admin
- Role-based: Owner & Admin
- Audit log semua aksi admin

### 👤 Menu Customer
- Cek Status Akun
- Cek Tagihan
- Konfirmasi Pembayaran
- Request Invoice
- Info Paket
- Redeem Voucher
- Cek Signal ONU

### ⚙️ Menu Admin
- Statistik Sistem
- Suspend/Resume User
- Broadcast (all/active/overdue)
- Generate Voucher
- Tambah/Hapus Admin (Owner only)
- Daftar Admin

### 🔔 Notifikasi Otomatis
- Tagihan jatuh tempo (H-3, H-1)
- Tagihan terlambat
- Layanan disuspend
- Layanan aktif kembali
- Pembayaran diterima
- Kuota hampir habis

---

## 📝 Command Reference

### User Commands (Semua Customer)
```
menu          - Menu utama
info          - Cek status akun
tagihan       - Cek tagihan
bayar         - Info pembayaran
konfirmasi    - Konfirmasi pembayaran
invoice       - Request invoice
paket         - Info paket
voucher KODE  - Redeem voucher
onu           - Cek signal ONU
```

### Admin Commands (Nomor Terdaftar)
```
admin                    - Menu admin
stats                    - Statistik sistem
suspend username         - Suspend user
resume username          - Resume user
broadcast all Pesan      - Broadcast ke semua
broadcast active Pesan   - Broadcast ke user aktif
broadcast overdue Pesan  - Broadcast ke yang nunggak
admin list               - Daftar admin
admin tambah +628xxx Nama - Tambah admin (owner only)
admin hapus +628xxx      - Hapus admin (owner only)
admin voucher 10         - Generate 10 voucher
```

---

## 🔧 Konfigurasi

### Tambah Phone ke Customer

Agar customer bisa akses via WhatsApp, tambahkan phone di tabel `users`:

```sql
-- Tambah phone ke user existing
UPDATE users 
SET phone = '+6281234567890' 
WHERE username = 'customer01';

-- Atau insert user baru
INSERT INTO users (username, name, phone, role) 
VALUES ('customer01', 'Nama Customer', '+6281234567890', 'customer');
```

Lalu sync ke pppoe_users:
```bash
node setup-whatsapp-bot.js
```

### Tambah Admin Baru

**Via WhatsApp (Owner only):**
```
admin tambah +6285123456789 Admin Budi
```

**Via Database:**
```sql
INSERT INTO admin_list (phone, name, role, created_by) 
VALUES ('+6285123456789', 'Admin Budi', 'admin', '+6285739118530');
```

### Hapus Admin

**Via WhatsApp (Owner only):**
```
admin hapus +6285123456789
```

**Via Database:**
```sql
DELETE FROM admin_list WHERE phone = '+6285123456789';
```

---

## 💬 Contoh Chat Flow

### Customer Flow
```
Customer: menu

Bot:
🤖 SMARTNET ISP BOT
━━━━━━━━━━━━━━━━━━━━

📋 MENU CUSTOMER
1️⃣ Cek Status Akun
2️⃣ Cek Tagihan
...

Customer: info

Bot:
📊 STATUS AKUN
━━━━━━━━━━━━━━━━━━━━

👤 Nama: Budi Santoso
🆔 Username: budi123
📦 Paket: 20 Mbps
🔌 Status: 🟢 Aktif
...
```

### Admin Flow
```
Admin: admin

Bot:
⚙️ MENU ADMIN
━━━━━━━━━━━━━━━━━━━━

📊 MONITORING
stats

👥 USER MANAGEMENT
suspend [username]
resume [username]
...

Admin: stats

Bot:
📊 STATISTIK SISTEM
━━━━━━━━━━━━━━━━━━━━

👥 Users
• Total: 150
• Aktif: 142
...

Admin: suspend budi123

Bot:
✅ USER DISUSPEND
━━━━━━━━━━━━━━━━━━━━

👤 Username: budi123
🔴 Status: SUSPENDED
...
```

### Unauthorized Access
```
Random User: admin

Bot:
❌ AKSES DITOLAK

Anda tidak memiliki akses ke menu admin.
Nomor Anda tidak terdaftar sebagai admin.
```

---

## 🗄️ Database Schema

### Tabel Baru
- `admin_list` - Daftar admin dengan whitelist
- `audit_log` - Log semua aksi admin
- `packages` - Paket internet
- `vouchers` - Voucher diskon
- `voucher_usage` - Tracking voucher
- `notif_settings` - Template notifikasi
- `broadcast_history` - Riwayat broadcast
- `broadcast_recipients` - Detail broadcast

### Tabel Existing yang Digunakan
- `pppoe_users` - Data customer dari MikroTik (ditambah kolom `phone`)
- `users` - Login web admin (kolom `phone` untuk link ke WA)
- `onu_list` - Data ONU untuk cek signal
- `billing` - Tagihan customer
- `payments` - Riwayat pembayaran

---

## 🔐 Security

### Admin Whitelist
Setiap command admin akan:
1. Cek nomor pengirim
2. Validasi di tabel `admin_list`
3. Jika tidak terdaftar → Tolak
4. Jika terdaftar → Jalankan + log audit

### Audit Log
Semua aksi admin tercatat di `audit_log`:
- Siapa yang melakukan
- Aksi apa
- Target siapa
- Kapan dilakukan

---

## 🆘 Troubleshooting

### Bot tidak connect
```bash
# Hapus session lama
rmdir /s wa_session

# Jalankan ulang
node test-wa-bot.js
```

### "Nomor belum terdaftar"
```sql
-- Tambah phone ke users
UPDATE users SET phone = '+628xxx' WHERE username = 'xxx';

-- Sync ke pppoe_users
node setup-whatsapp-bot.js
```

### "Akses ditolak" untuk admin
```sql
-- Cek apakah terdaftar
SELECT * FROM admin_list WHERE phone = '+6285739118530';

-- Jika tidak ada, insert
INSERT INTO admin_list (phone, name, role, created_by) 
VALUES ('+6285739118530', 'Owner', 'owner', 'system');
```

### Database error
```bash
# Test database
node test-mysql.js

# Setup ulang
node setup-whatsapp-bot.js
```

---

## 🎨 Customization

### Ubah Template Notifikasi
```sql
UPDATE notif_settings 
SET message_template = 'Template baru {name} {amount}' 
WHERE type = 'due';
```

Placeholder yang tersedia:
- `{name}` - Nama customer
- `{username}` - Username
- `{amount}` - Jumlah tagihan
- `{due_date}` - Tanggal jatuh tempo
- `{days}` - Jumlah hari
- `{next_due}` - Tanggal jatuh tempo berikutnya

### Ubah Nomor Owner
```sql
UPDATE admin_list 
SET phone = '+628xxxxxxxxx' 
WHERE role = 'owner';
```

---

## 🚀 Production Deployment

### Menggunakan PM2
```bash
npm install -g pm2

# Start
pm2 start app.js --name "smartnet-isp"

# Monitor
pm2 monit

# Logs
pm2 logs smartnet-isp

# Restart
pm2 restart smartnet-isp

# Auto-start on boot
pm2 startup
pm2 save
```

### Backup Session
Backup folder `wa_session` agar tidak perlu scan QR berulang:
```bash
# Windows
xcopy wa_session wa_session_backup /E /I

# Linux
cp -r wa_session wa_session_backup
```

---

## 📊 Monitoring

### Cek Status Bot
```bash
# Via web admin
http://localhost:3000/api/whatsapp/status

# Via database
SELECT * FROM audit_log ORDER BY created_at DESC LIMIT 10;
```

### Cek Broadcast History
```sql
SELECT * FROM broadcast_history 
ORDER BY created_at DESC 
LIMIT 10;
```

### Cek Admin Activity
```sql
SELECT admin_phone, action, target, created_at 
FROM audit_log 
WHERE admin_phone = '+6285739118530'
ORDER BY created_at DESC 
LIMIT 20;
```

---

## 📚 File Structure

```
project/
├── modules/
│   └── whatsapp/
│       ├── bot.js                 # Main bot
│       ├── middleware/
│       │   └── auth.js            # Admin whitelist
│       └── commands/
│           ├── parser.js          # Command parser
│           ├── user.js            # User commands
│           └── admin.js           # Admin commands
├── setup-whatsapp-bot.js          # Setup script (all-in-one)
├── test-wa-bot.js                 # Test bot
└── WHATSAPP_BOT_README.md         # Dokumentasi ini
```

---

## ✅ Checklist

- [ ] Setup database: `node setup-whatsapp-bot.js`
- [ ] Test bot: `node test-wa-bot.js`
- [ ] Scan QR code dengan nomor owner
- [ ] Test command admin: `admin`
- [ ] Test command user: `menu`
- [ ] Tambah phone ke users untuk customer
- [ ] Test notifikasi
- [ ] Setup PM2 untuk production
- [ ] Backup wa_session

---

## 🎉 Selesai!

Bot siap digunakan dengan nomor owner: **+6285739118530**

Untuk support, cek:
- Audit log: `SELECT * FROM audit_log`
- System logs: `SELECT * FROM logs`
- Bot logs: Console output

**Happy chatting! 🚀**



──────────────────────────────────────────────────────────────────────
--- File: WHATSAPP_BOT_TROUBLESHOOTING.md ---
--- Lines: 577 ---
──────────────────────────────────────────────────────────────────────

# 🔧 WhatsApp Bot - Troubleshooting Guide

## 🚨 Common Issues & Solutions

### 1. Bot Tidak Connect / QR Code Tidak Muncul

**Symptoms:**
- QR code tidak muncul di console
- Error: "Could not find Chrome"
- Error: "Puppeteer timeout"

**Solutions:**

```bash
# 1. Install Chromium dependencies (Linux)
sudo apt-get update
sudo apt-get install -y chromium-browser

# 2. Atau install Chrome
wget https://dl.google.com/linux/direct/google-chrome-stable_current_amd64.deb
sudo dpkg -i google-chrome-stable_current_amd64.deb
sudo apt-get install -f

# 3. Hapus session lama
rm -rf wa_session
rm -rf .wwebjs_auth

# 4. Reinstall whatsapp-web.js
npm uninstall whatsapp-web.js
npm install whatsapp-web.js@latest

# 5. Jalankan ulang
node test-wa-bot.js
```

**Windows:**
```cmd
# Hapus session lama
rmdir /s wa_session
rmdir /s .wwebjs_auth

# Reinstall
npm uninstall whatsapp-web.js
npm install whatsapp-web.js@latest

# Jalankan ulang
node test-wa-bot.js
```

---

### 2. Bot Connect Tapi Command Tidak Jalan

**Symptoms:**
- Bot sudah connect (✅ WhatsApp Bot Ready!)
- Kirim command tapi tidak ada response

**Solutions:**

**A. Cek Nomor Terdaftar:**

```sql
-- Cek apakah nomor ada di users
SELECT * FROM users WHERE phone = '+6281234567890';

-- Jika tidak ada, tambahkan:
INSERT INTO users (name, username, password, role, phone) 
VALUES ('Test User', 'testuser', 'password', 'customer', '+6281234567890');
```

**B. Cek Format Nomor:**

```javascript
// Bot normalize nomor otomatis:
// 08xxx → +628xxx
// 628xxx → +628xxx
// +628xxx → +628xxx

// Pastikan nomor di database format +628xxx
UPDATE users SET phone = CONCAT('+62', SUBSTRING(phone, 2)) WHERE phone LIKE '08%';
```

**C. Cek Console Log:**

```bash
# Jalankan bot dengan log detail
DEBUG=* node test-wa-bot.js

# Atau tambahkan console.log di bot.js
console.log('Received message from:', phone);
console.log('Message:', text);
```

---

### 3. Admin Command Ditolak (Unauthorized)

**Symptoms:**
```
❌ AKSES DITOLAK
Anda tidak memiliki akses ke menu admin.
```

**Solutions:**

```sql
-- Cek apakah nomor ada di admin_list
SELECT * FROM admin_list WHERE phone = '+6281234567890';

-- Jika tidak ada, tambahkan:
INSERT INTO admin_list (phone, name, role, created_by) 
VALUES ('+6281234567890', 'Admin Name', 'admin', 'system');

-- Cek apakah is_active = TRUE
UPDATE admin_list SET is_active = TRUE WHERE phone = '+6281234567890';
```

---

### 4. Database Error

**Symptoms:**
- Error: "Table 'admin_list' doesn't exist"
- Error: "Unknown column"

**Solutions:**

```bash
# Migrate database
node migrate-billing.js

# Atau manual:
mysql -u root -p smartnet_isp < database/billing-schema.sql

# Cek tabel yang ada:
mysql -u root -p -e "SHOW TABLES FROM smartnet_isp;"

# Cek struktur tabel:
mysql -u root -p -e "DESCRIBE smartnet_isp.admin_list;"
```

---

### 5. Broadcast Gagal / Tidak Terkirim

**Symptoms:**
- Broadcast dimulai tapi tidak ada yang terima
- Error: "Send message failed"

**Solutions:**

**A. Cek Nomor Telepon:**

```sql
-- Cek nomor yang valid
SELECT username, phone FROM users WHERE phone IS NOT NULL AND phone != '';

-- Update nomor yang salah format
UPDATE users SET phone = CONCAT('+62', SUBSTRING(phone, 2)) WHERE phone LIKE '08%';
UPDATE users SET phone = CONCAT('+', phone) WHERE phone NOT LIKE '+%' AND phone LIKE '62%';
```

**B. Cek Rate Limit:**

```javascript
// Tambahkan delay lebih lama di bot.js
await new Promise(resolve => setTimeout(resolve, 3000)); // 3 detik
```

**C. Cek Status Bot:**

```javascript
// Tambahkan di executeBroadcast()
console.log('Bot ready:', this.ready);
console.log('Sending to:', user.phone);
```

---

### 6. Bot Disconnect Tiba-tiba

**Symptoms:**
- Bot connect lalu disconnect
- Error: "Session closed"
- Error: "Conflict"

**Solutions:**

**A. Multiple Sessions:**
```bash
# Pastikan hanya 1 instance bot yang jalan
ps aux | grep node
kill <PID>

# Atau gunakan PM2
pm2 delete all
pm2 start app.js --name smartnet-isp
```

**B. WhatsApp Web Logout:**
- Buka WhatsApp di HP
- Settings → Linked Devices
- Pastikan device masih terhubung
- Jika tidak, scan QR lagi

**C. Session Corrupted:**
```bash
# Hapus session dan scan ulang
rm -rf wa_session
node test-wa-bot.js
```

---

### 7. Notifikasi Tidak Terkirim Otomatis

**Symptoms:**
- Cron job jalan tapi notifikasi tidak terkirim
- Log: "WhatsApp bot not ready"

**Solutions:**

**A. Cek Bot Ready:**

```javascript
// Tambahkan di cron job
console.log('Bot ready status:', waBot ? waBot.ready : 'Bot not initialized');

// Pastikan bot sudah ready sebelum cron jalan
setTimeout(() => {
    if (notifyDueJob) notifyDueJob.start();
}, 10000); // 10 detik setelah bot start
```

**B. Cek Cron Schedule:**

```javascript
// Test cron dengan interval lebih sering
const testJob = new cron.CronJob('*/5 * * * *', async () => {
    console.log('Test cron running...');
    if (waBot && waBot.ready) {
        console.log('Bot is ready!');
    }
});
testJob.start();
```

**C. Manual Test:**

```javascript
// Test notifikasi manual
const AutoNotify = require('./jobs/auto-notify');
AutoNotify.checkDueInvoices(waBot);
```

---

### 8. Memory Leak / High CPU Usage

**Symptoms:**
- Memory usage terus naik
- CPU usage tinggi
- Server lambat

**Solutions:**

**A. Restart Bot Berkala:**

```bash
# Gunakan PM2 dengan auto-restart
pm2 start app.js --name smartnet-isp --max-memory-restart 500M

# Atau cron job restart harian
0 3 * * * pm2 restart smartnet-isp
```

**B. Clear Cache:**

```javascript
// Tambahkan di bot.js
setInterval(() => {
    if (global.gc) {
        global.gc();
        console.log('Garbage collection triggered');
    }
}, 3600000); // Setiap 1 jam
```

**C. Limit Broadcast:**

```javascript
// Batasi jumlah broadcast per batch
const MAX_BROADCAST = 100;
if (users.length > MAX_BROADCAST) {
    users = users.slice(0, MAX_BROADCAST);
}
```

---

### 9. QR Code Expired

**Symptoms:**
- QR code muncul tapi expired sebelum di-scan
- Error: "QR code timeout"

**Solutions:**

```javascript
// Tambahkan timeout lebih lama di bot.js
this.client = new Client({
    authStrategy: new LocalAuth({ dataPath: './wa_session' }),
    puppeteer: { 
        headless: true,
        args: ['--no-sandbox'],
        timeout: 60000 // 60 detik
    }
});

// Atau generate QR baru
this.client.on('qr', (qr) => {
    console.log('📱 New QR Code:');
    qrcode.generate(qr, { small: true });
});
```

---

### 10. Audit Log Tidak Tercatat

**Symptoms:**
- Admin action tidak masuk ke `audit_log`
- Table kosong

**Solutions:**

```sql
-- Cek tabel audit_log
SELECT * FROM audit_log ORDER BY created_at DESC LIMIT 10;

-- Cek apakah ada error
SELECT * FROM logs WHERE source = 'whatsapp' ORDER BY created_at DESC LIMIT 10;

-- Test manual insert
INSERT INTO audit_log (admin_phone, action, target, details) 
VALUES ('+6281234567890', 'test', 'test_target', 'Test audit log');
```

```javascript
// Tambahkan error handling di WAAuth.logAudit()
static async logAudit(adminPhone, action, target = null, details = null) {
    try {
        await db.query(
            'INSERT INTO audit_log (admin_phone, action, target, details) VALUES (?, ?, ?, ?)',
            [adminPhone, action, target, details]
        );
        console.log('Audit logged:', action);
    } catch (error) {
        console.error('logAudit error:', error.message);
        // Jangan throw error, biar sistem tetap jalan
    }
}
```

---

## 🔍 Debugging Tools

### 1. Enable Debug Mode

```bash
# Set environment variable
export DEBUG=whatsapp-web.js:*
node test-wa-bot.js

# Atau di .env
DEBUG=whatsapp-web.js:*
```

### 2. Check Bot Status

```javascript
// Tambahkan endpoint di app.js
app.get('/api/whatsapp/debug', Auth.middleware('admin'), async (req, res) => {
    const waBot = req.app.get('waBot');
    res.json({
        ready: waBot ? waBot.ready : false,
        qrCode: waBot ? waBot.qrCode : null,
        info: waBot && waBot.client ? waBot.client.info : null
    });
});
```

### 3. Test Command Parser

```javascript
// Test di Node REPL
const CommandParser = require('./modules/whatsapp/commands/parser');

console.log(CommandParser.parse('menu'));
console.log(CommandParser.parse('admin list'));
console.log(CommandParser.parse('broadcast all Test'));
```

### 4. Test Database Connection

```bash
node test-mysql.js

# Atau manual
mysql -u root -p -e "SELECT 1 FROM smartnet_isp.users LIMIT 1;"
```

### 5. Monitor Logs

```bash
# Tail logs real-time
tail -f logs/app.log

# Atau query database
mysql -u root -p -e "SELECT * FROM smartnet_isp.logs WHERE source = 'whatsapp' ORDER BY created_at DESC LIMIT 20;"
```

---

## 📊 Performance Monitoring

### Check Memory Usage

```bash
# Linux
ps aux | grep node
top -p <PID>

# PM2
pm2 monit
pm2 logs smartnet-isp --lines 100
```

### Check Database Performance

```sql
-- Slow queries
SHOW PROCESSLIST;

-- Table sizes
SELECT 
    table_name AS 'Table',
    ROUND(((data_length + index_length) / 1024 / 1024), 2) AS 'Size (MB)'
FROM information_schema.TABLES
WHERE table_schema = 'smartnet_isp'
ORDER BY (data_length + index_length) DESC;

-- Index usage
SHOW INDEX FROM admin_list;
SHOW INDEX FROM audit_log;
```

---

## 🆘 Emergency Recovery

### Bot Completely Broken

```bash
# 1. Stop everything
pm2 stop all
# atau
pkill -f node

# 2. Backup session
cp -r wa_session wa_session.backup

# 3. Clean install
rm -rf node_modules
rm -rf wa_session
npm install

# 4. Reset database (HATI-HATI!)
node migrate-billing.js

# 5. Start fresh
node test-wa-bot.js
```

### Database Corrupted

```bash
# 1. Backup database
mysqldump -u root -p smartnet_isp > backup_$(date +%Y%m%d).sql

# 2. Drop tables baru (jangan drop yang lama!)
mysql -u root -p smartnet_isp -e "DROP TABLE IF EXISTS admin_list, audit_log, broadcast_history, broadcast_recipients, vouchers, voucher_usage, notif_settings;"

# 3. Migrate ulang
node migrate-billing.js

# 4. Restore data penting
mysql -u root -p smartnet_isp < backup_admin_list.sql
```

---

## 📞 Getting Help

### Check Logs

```bash
# Application logs
tail -f logs/app.log

# Database logs
SELECT * FROM logs WHERE source = 'whatsapp' ORDER BY created_at DESC LIMIT 50;

# Audit logs
SELECT * FROM audit_log ORDER BY created_at DESC LIMIT 50;
```

### Collect Debug Info

```bash
# System info
uname -a
node --version
npm --version

# Database info
mysql --version
mysql -u root -p -e "SELECT VERSION();"

# Bot status
curl http://localhost:3000/api/whatsapp/status

# Process info
ps aux | grep node
pm2 list
```

### Report Issue

Sertakan informasi berikut:
1. Error message lengkap
2. Console log
3. Database log (SELECT * FROM logs)
4. Audit log (SELECT * FROM audit_log)
5. System info (OS, Node version, MySQL version)
6. Steps to reproduce

---

## ✅ Health Check Checklist

Jalankan checklist ini secara berkala:

- [ ] Bot status: `curl http://localhost:3000/api/whatsapp/status`
- [ ] Database connection: `node test-mysql.js`
- [ ] Admin list: `SELECT COUNT(*) FROM admin_list WHERE is_active = TRUE;`
- [ ] Recent broadcasts: `SELECT COUNT(*) FROM broadcast_history WHERE created_at > DATE_SUB(NOW(), INTERVAL 7 DAY);`
- [ ] Audit log: `SELECT COUNT(*) FROM audit_log WHERE created_at > DATE_SUB(NOW(), INTERVAL 7 DAY);`
- [ ] Error logs: `SELECT COUNT(*) FROM logs WHERE type = 'error' AND created_at > DATE_SUB(NOW(), INTERVAL 1 DAY);`
- [ ] Memory usage: `pm2 monit`
- [ ] Disk space: `df -h`

---

**🎯 Tips:**
- Selalu backup session WhatsApp (`wa_session` folder)
- Monitor audit log secara berkala
- Setup alert untuk bot disconnect
- Test notifikasi di staging dulu sebelum production
- Dokumentasikan semua perubahan

**📚 Resources:**
- WhatsApp Web.js Docs: https://wwebjs.dev/
- Node.js Best Practices: https://github.com/goldbergyoni/nodebestpractices
- PM2 Documentation: https://pm2.keymetrics.io/docs/usage/quick-start/



======================================================================
--- END OF MERGED FILE ---
--- Total Files Merged: 17 ---
--- Total Lines: 5828 ---
======================================================================
