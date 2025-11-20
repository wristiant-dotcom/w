# 🗺️ Panduan Navigasi SmartNet ISP

## Struktur URL & Jalur Halaman

### 📍 Halaman Utama

| URL | Halaman | Deskripsi |
|-----|---------|-----------|
| `http://localhost:3000/` | Beranda | Halaman utama dengan menu navigasi ke semua fitur |
| `http://localhost:3000/login.html` | Login | Halaman login untuk admin dan pelanggan |
| `http://localhost:3000/admin` | Admin Dashboard | Dashboard admin utama dengan sidebar menu |
| `http://localhost:3000/customer` | Portal Pelanggan | Portal untuk akses pelanggan |
| `http://localhost:3000/sitemap.html` | Peta Situs | Daftar lengkap semua halaman sistem |

---

## 📡 OLT Management

### Dashboard & Monitoring

**OLT Dashboard Enhanced** (Fitur Terbaru - Recommended!)
- **URL**: `http://localhost:3000/olt-dashboard-enhanced.html`
- **Fitur**:
  - ✅ Real-time monitoring dengan WebSocket
  - ✅ Charts interaktif (signal distribution, status overview)
  - ✅ Search & filtering canggih
  - ✅ Export ke CSV
  - ✅ Alert panel real-time
  - ✅ Responsive design (mobile-friendly)
- **Akses dari**:
  - Beranda → OLT Management → Dashboard Enhanced
  - Admin Dashboard → Sidebar → 📡 Enhanced Dashboard
  - Langsung: `/olt-dashboard-enhanced.html`

**CLI Import Tool**
- **URL**: `http://localhost:3000/olt-import.html`
- **Fungsi**: Import data ONU langsung dari output CLI OLT (HSGQ EPON)
- **Cara pakai**:
  1. SSH ke OLT
  2. Jalankan: `show onu-info all` dan `show optical-rssi 1-4`
  3. Copy output
  4. Paste di form import
  5. Klik Import
- **Akses dari**:
  - Beranda → OLT Management → Import CLI
  - Admin Dashboard → Sidebar → 📥 CLI Import Tool
  - Langsung: `/olt-import.html`

**OLT Basic View** (Legacy)
- **URL**: `http://localhost:3000/admin#olt`
- **Deskripsi**: View dasar OLT di dalam admin dashboard
- **Akses dari**: Admin Dashboard → Sidebar → 🌐 OLT/ONU

---

## 👥 PPPoE Management

| URL | Halaman | Fitur |
|-----|---------|-------|
| `/admin#pppoe` | PPPoE Users | Kelola users PPPoE, lihat status koneksi |
| `/pppoe-summary.html` | PPPoE Summary | Statistik dan ringkasan PPPoE |
| `/admin#logs` | Login History | Riwayat login user PPPoE |

**Cara Akses**:
- Dari Beranda → PPPoE Management
- Dari Admin Dashboard → Sidebar → 👥 PPPoE Users

---

## 🗺️ Network & Monitoring

**Fiber Network Map**
- **URL**: `http://localhost:3000/admin#fiber-map`
- **Fitur**: 
  - Peta interaktif lokasi ONU
  - Drag & drop marker untuk set lokasi
  - Color coding: hijau (online), merah (offline), abu (unknown)
- **Akses dari**: Admin Dashboard → Sidebar → 🗺️ Fiber Map

**Dashboard Monitoring**
- **URL**: `http://localhost:3000/admin#dashboard`
- **Fitur**: Dashboard monitoring utama
- **Akses dari**: Admin Dashboard → Sidebar → 📊 Dashboard

---

## 💰 Billing & Invoicing

**Billing Management**
- **URL**: `http://localhost:3000/admin#billing`
- **Fitur**:
  - Generate invoice bulanan
  - Kelola status pembayaran
  - Lihat riwayat billing
- **Akses dari**: Admin Dashboard → Sidebar → 💰 Billing

---

## ⚙️ Settings & Configuration

| URL | Halaman | Deskripsi |
|-----|---------|-----------|
| `/admin#settings` | System Settings | Pengaturan sistem |
| `/settings.html` | Settings Page | Halaman settings terpisah |

---

## 🔌 API Endpoints

Untuk integrasi dan automasi:

### OLT API
```
POST   /api/olt/import-cli              - Import data CLI OLT
GET    /api/olt/tree/:oltName            - Ambil struktur tree OLT
POST   /api/olt/scan/:oltName            - Trigger scan manual
GET    /api/olt/signal-history/:sn      - Riwayat signal ONU
GET    /api/olt/alerts                   - Daftar alert aktif
POST   /api/olt/alerts/:id/acknowledge   - Acknowledge alert
GET    /api/olt/stats                    - Statistik dashboard
GET    /api/olt/list                     - List semua OLT
```

### PPPoE API
```
GET    /api/pppoe/users                  - List users PPPoE
GET    /api/pppoe/stats                  - Statistik PPPoE
GET    /api/pppoe/history                - Riwayat login
```

---

## 🎯 Quick Access (Jalur Cepat)

### Dari Beranda (`/`)
1. Klik "📊 Admin Dashboard" → Masuk ke admin
2. Klik section card yang diinginkan
3. Atau klik "🗺️ Lihat Peta Situs Lengkap" di footer

### Dari Admin Dashboard (`/admin`)
1. Gunakan **sidebar kiri** untuk navigasi utama
2. Untuk OLT:
   - Klik "🌐 OLT/ONU" di sidebar
   - Lihat "Quick Access Buttons" di atas
   - Klik "📊 OLT Dashboard Enhanced" (recommended)
3. Atau klik sub-menu di bawah OLT/ONU:
   - 📡 Enhanced Dashboard
   - 📥 CLI Import Tool

### Dari OLT Dashboard Enhanced
- Klik "🏠 Admin Dashboard" di header untuk kembali
- Klik "📥 Import CLI" untuk import data
- Breadcrumb di atas: Home › Admin › OLT Dashboard

### Dari OLT Import Tool
- Klik "🏠 Admin Dashboard" untuk ke admin
- Klik "📊 OLT Dashboard" untuk ke dashboard
- Breadcrumb di atas: Home › Admin › OLT Dashboard › CLI Import

---

## 📱 Navigasi Mobile

Semua halaman responsive untuk mobile:
- Dashboard Enhanced: Auto-resize charts dan tabel
- Import Tool: Form tetap mudah digunakan
- Admin Dashboard: Sidebar collapse otomatis

---

## 🔍 Tips Navigasi

### 1. Gunakan Breadcrumb
Setiap halaman punya breadcrumb di atas:
```
Home › Admin › OLT Dashboard › ...
```
Klik untuk navigasi balik.

### 2. Bookmark Halaman Penting
```
⭐ http://localhost:3000/olt-dashboard-enhanced.html
⭐ http://localhost:3000/olt-import.html
⭐ http://localhost:3000/admin
```

### 3. Gunakan Sitemap
Jika bingung, buka: `http://localhost:3000/sitemap.html`

### 4. Quick Menu di Admin
Di halaman Admin → OLT/ONU, ada **Quick Access Buttons** di atas tabel.

---

## 🗂️ Struktur File HTML

```
web/
├── index.html                      # Beranda utama
├── login.html                      # Login page
├── sitemap.html                    # Peta situs
├── settings.html                   # Settings
├── pppoe-summary.html              # PPPoE summary
├── olt-dashboard-enhanced.html     # ⭐ OLT Dashboard (NEW)
├── olt-import.html                 # ⭐ CLI Import Tool (NEW)
├── olt-dashboard.html              # OLT Dashboard (Legacy)
├── admin/
│   └── index.html                  # Admin dashboard
└── customer/
    └── index.html                  # Customer portal
```

---

## 🎨 Identifikasi Visual

### Warna & Icon
- 📡 **Biru (#007AFF)**: OLT & Network
- 👥 **Hijau (#28a745)**: PPPoE Users
- 💰 **Kuning (#ffc107)**: Billing
- ⚙️ **Abu (#6c757d)**: Settings
- 🗺️ **Teal (#17a2b8)**: Maps

### Button Style
- **Primary (Biru)**: Aksi utama
- **Success (Hijau)**: Import, Save
- **Secondary (Abu)**: Cancel, Back

---

## 📖 Dokumentasi Terkait

Baca juga:
- `QUICK_START_OLT.md` - Setup OLT Dashboard
- `OLT_DASHBOARD_UPGRADE.md` - Fitur lengkap OLT
- `QUICK_REFERENCE.md` - Referensi cepat
- `DEPLOYMENT_SUCCESS.md` - Status deployment

---

## ❓ Troubleshooting Navigasi

### "Tidak bisa akses halaman"
- ✅ Pastikan server berjalan: `node app.js`
- ✅ Cek URL: harus `localhost:3000` atau `127.0.0.1:3000`
- ✅ Cek port tidak digunakan aplikasi lain

### "Link tidak jalan"
- ✅ Refresh halaman (F5)
- ✅ Clear browser cache (Ctrl+Shift+Delete)
- ✅ Coba browser lain

### "Dashboard kosong"
- ✅ Import data OLT dulu via CLI Import Tool
- ✅ Atau konfigurasi OLT dengan SSH credentials untuk auto-scan

### "Tidak ada menu OLT Enhanced di admin"
- ✅ Scroll sidebar ke bawah
- ✅ Atau klik "🌐 OLT/ONU" lalu lihat Quick Access buttons

---

## 🚀 Workflow Umum

### Setup Pertama Kali
```
1. Buka http://localhost:3000/
2. Klik "Admin Dashboard"
3. Login (jika perlu)
4. Klik "OLT/ONU" di sidebar
5. Klik "📊 OLT Dashboard Enhanced"
6. Jika kosong, klik "📥 Import CLI"
7. Import data OLT
8. Kembali ke Dashboard untuk monitoring
```

### Daily Monitoring
```
1. Langsung ke: http://localhost:3000/olt-dashboard-enhanced.html
2. Lihat stats cards (Total, Online, Offline, Warnings)
3. Check charts (signal distribution)
4. Gunakan search untuk cari ONU spesifik
5. Filter by status/PON/signal jika perlu
6. Export CSV untuk laporan
```

### Import Data Baru
```
1. SSH ke OLT
2. Run: show onu-info all & show optical-rssi 1-4
3. Copy output
4. Buka: http://localhost:3000/olt-import.html
5. Paste & import
6. Lihat hasilnya di Dashboard Enhanced
```

---

**Update Terakhir**: 2025-11-20  
**Versi Sistem**: 1.0.0  
**Status**: ✅ All Pages Accessible
