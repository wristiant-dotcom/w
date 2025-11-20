console.clear();
console.log("🚀 Starting SmartNet ISP (Anti-Crash Mode)...");

const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const path = require('path');
const cron = require('cron');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;

// ========== SAFE MODULE LOADER (ANTI-CRASH) ==========
function safeRequire(label, modulePath) {
    try {
        const mod = require(modulePath);
        console.log(`✔ Module loaded: ${label}`);
        return mod;
    } catch (err) {
        console.log(`❌ Module FAILED: ${label}`);
        console.log(`   → Error: ${err.message}`);
        return null;
    }
}

// Load modules safely
const db = safeRequire("DATABASE", './config/database');
const Auth = safeRequire("AUTH", './modules/utils/auth');
const Logger = safeRequire("LOGGER", './modules/utils/logger');

const MikrotikRouter = safeRequire("MIKROTIK", './modules/mikrotik/router');
const OLTManager = safeRequire("OLT MANAGER", './modules/olt/manager');
const OLTApi = safeRequire("OLT API", './modules/olt/api');
const OLTWS = safeRequire("OLT WEBSOCKET", './modules/olt/ws');
const PPPoEManager = safeRequire("PPPOE MANAGER", './modules/pppoe/manager');
const PPPoEApi = safeRequire("PPPOE API", './modules/pppoe/api');
const PPPoEWS = safeRequire("PPPOE WEBSOCKET", './modules/pppoe/ws');
const BillingGenerator = safeRequire("BILLING", './modules/billing/generator');
const WhatsAppBot = safeRequire("WHATSAPP BOT", './modules/whatsapp/bot');

let waBot = null;

// Middleware
app.use(cors());
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));

// Frontend path
app.use(express.static(path.join(__dirname, "web")));

console.log("✔ Web static path loaded");

// Mount OLT API routes
if (featureAvailable(OLTApi, "OLT API")) {
    app.use('/api/olt', OLTApi);
    console.log("✔ OLT API routes mounted");
}

// Mount PPPoE API routes
if (featureAvailable(PPPoEApi, "PPPoE API")) {
    app.use('/api/pppoe', PPPoEApi);
    console.log("✔ PPPoE API routes mounted");
}

// Mount PPPoE Webhook routes
const PPPoEWebhook = safeRequire("PPPOE WEBHOOK", './modules/pppoe/realtime-listener');
if (featureAvailable(PPPoEWebhook, "PPPoE Webhook")) {
    app.use('/webhook/pppoe', PPPoEWebhook.webhookRouter);
    console.log("✔ PPPoE Webhook routes mounted");
    
    // Start session tracker quota monitoring
    if (PPPoEWebhook.sessionTracker) {
        PPPoEWebhook.sessionTracker.startQuotaMonitoring();
        console.log("✔ PPPoE Session Tracker started");
    }
}

// Mount PPPoE Stats API routes
const PPPoEStatsApi = safeRequire("PPPOE STATS API", './modules/pppoe/stats-api');
if (featureAvailable(PPPoEStatsApi, "PPPoE Stats API")) {
    app.use('/api/pppoe/stats', PPPoEStatsApi);
    console.log("✔ PPPoE Stats API routes mounted");
}

// Mount PPPoE Live API routes (Direct from Mikrotik)
const PPPoELiveApi = safeRequire("PPPOE LIVE API", './modules/pppoe/live-api');
if (featureAvailable(PPPoELiveApi, "PPPoE Live API")) {
    app.use('/api/pppoe/live', PPPoELiveApi);
    console.log("✔ PPPoE Live API routes mounted");
}

// Mount PPPoE Login History API routes
const PPPoELoginHistoryApi = safeRequire("PPPOE LOGIN HISTORY API", './modules/pppoe/login-history-api');
if (featureAvailable(PPPoELoginHistoryApi, "PPPoE Login History API")) {
    app.use('/api/pppoe/login-history', PPPoELoginHistoryApi);
    console.log("✔ PPPoE Login History API routes mounted");
}

// ========== AUTO SKIP FEATURE (ANTI CRASH LOGIC) ==========
function featureAvailable(mod, name) {
    if (!mod) {
        console.log(`⚠ Feature disabled → ${name} (module error)`);
        return false;
    }
    return true;
}

// ========== ROUTES (AUTO PROTECTED) ==========

// AUTH
if (featureAvailable(Auth, "Auth System")) {
    app.post('/api/auth/login', async (req, res) => {
        try {
            const { username, password } = req.body;
            const [users] = await db.query('SELECT * FROM users WHERE username = ?', [username]);

            if (users.length === 0)
                return res.status(401).json({ error: "Invalid credentials" });

            const user = users[0];
            const valid = await Auth.comparePassword(password, user.password);
            if (!valid) return res.status(401).json({ error: "Invalid credentials" });

            const token = Auth.generateToken(user);
            res.json({ token, user });
        } catch (err) {
            res.status(500).json({ error: err.message });
        }
    });
}

// PPPoE
if (featureAvailable(MikrotikRouter, "PPPoE / RouterOS")) {
    app.get("/api/pppoe/users", Auth.middleware("admin"), async (req, res) => {
        try {
            const [rows] = await db.query("SELECT * FROM pppoe_users");
            res.json(rows);
        } catch (err) {
            res.status(500).json({ error: err.message });
        }
    });
}

// OLT MODULE
if (featureAvailable(OLTManager, "OLT Manager")) {
    app.get('/api/olt/list', Auth.middleware('admin'), async (req, res) => {
        try {
            const [rows] = await db.query("SELECT * FROM olt_list");
            res.json(rows);
        } catch (err) {
            res.status(500).json({ error: err.message });
        }
    });
}

// BILLING
if (featureAvailable(BillingGenerator, "Billing System")) {
    app.post('/api/billing/generate', Auth.middleware('admin'), async (req, res) => {
        try {
            const result = await BillingGenerator.generateMonthlyInvoices();
            res.json(result);
        } catch (err) {
            res.status(500).json({ error: err.message });
        }
    });
}

// WhatsApp Bot
if (featureAvailable(WhatsAppBot, "WhatsApp Bot")) {
    waBot = new WhatsAppBot();
}

// Dashboard (SELALU AKTIF)
app.get('/api/dashboard/stats', async (req, res) => {
    res.json({
        api: "OK",
        routerModule: MikrotikRouter ? "OK" : "ERROR",
        oltModule: OLTManager ? "OK" : "ERROR",
        billingModule: BillingGenerator ? "OK" : "ERROR",
        whatsapp: waBot ? "OK" : "ERROR"
    });
});

// ========== CRON JOBS (SAFE MODE) ==========
function safeCron(label, schedule, callback) {
    try {
        const job = new cron.CronJob(schedule, callback);
        console.log(`✔ Cron job loaded: ${label}`);
        return job;
    } catch (err) {
        console.log(`❌ Cron FAILED: ${label} → ${err.message}`);
        return null;
    }
}

const dailySync = featureAvailable(MikrotikRouter, "Mikrotik")
    ? safeCron("Daily Sync", "0 */6 * * *", async () => {
        console.log("🔄 Running sync...");
    })
    : null;

// ========== START SERVER ==========
async function start() {
    try {
        if (db) {
            try {
                await db.query("SELECT 1");
                console.log("✔ Database connected");
            } catch (dbErr) {
                console.log("❌ Database connection failed:", dbErr.message);
                console.log("⚠️  Please run: npm run migrate");
                console.log("⚠️  Or check your .env database settings");
            }
        } else {
            console.log("❌ Database module missing");
        }

        if (Auth) {
            try {
                await Auth.createDefaultAdmin();
            } catch (authErr) {
                console.log("⚠️  Could not create admin:", authErr.message);
            }
        }
        
        if (dailySync) dailySync.start();
        
        // 
        // ================== FIXED: WA BOT + LIVE MONITOR BINDING ==================
        if (waBot) {
            try {
                console.log('📱 Initializing WhatsApp Bot...');
                app.set('waBot', waBot);

                waBot.init();

                const attachBotToMonitor = () => {
                    if (PPPoELiveMonitor && waBot.ready) {
                        try {
                            PPPoELiveMonitor.setWhatsAppBot(waBot);
                            console.log("✔ WhatsApp bot connected to PPPoE Live Monitor (LOGIN/LOGOUT enabled)");
                            return true;
                        } catch (e) {
                            console.log("⚠️ Failed to attach:", e.message);
                        }
                    }
                    return false;
                };

                waBot.on('bot_ready', () => {
                    console.log("🔔 WA Bot ready → binding to LiveMonitor...");
                    attachBotToMonitor();
                });

                let attempts = 0;
                const maxAttempts = 12;

                const binder = setInterval(() => {
                    attempts++;
                    console.log(`⏳ Binding attempt ${attempts}/${maxAttempts}...`);

                    if (attachBotToMonitor()) {
                        clearInterval(binder);
                    }

                    if (attempts >= maxAttempts) {
                        console.log("⚠️ Failed to bind WA Bot to LiveMonitor.");
                        clearInterval(binder);
                    }
                }, 5000);

            } catch (waErr) {
                console.log("⚠️ WhatsApp bot init failed:", waErr.message);
            }
        }

// Load API routes
        try {
            const apiRoutes = require('./routes/api');
            app.use('/api', apiRoutes);
            console.log('✅ API routes loaded');
        } catch (routeErr) {
            console.log('⚠️  API routes failed:', routeErr.message);
        }

        const server = app.listen(PORT, () => {
            console.log(`\n${"=".repeat(50)}`);
            console.log(`🚀 SmartNet ISP is running!`);
            console.log(`${"=".repeat(50)}`);
            console.log(`📊 Admin Dashboard: http://localhost:${PORT}/admin`);
            console.log(`👤 Customer Portal: http://localhost:${PORT}/customer`);
            console.log(`🔐 Login Page: http://localhost:${PORT}/login.html`);
            console.log(`${"=".repeat(50)}\n`);
        });

        // Setup WebSocket for OLT
        if (featureAvailable(OLTWS, "OLT WebSocket")) {
            try {
                const WebSocket = require('ws');
                const wss = new WebSocket.Server({ server, path: '/ws/olt' });
                
                // Set wss instance so broadcast works
                OLTWS.setWss(wss);
                
                wss.on('connection', (ws) => {
                    OLTWS.addClient(ws);
                });
                
                // Start stats broadcast if available
                if (typeof OLTWS.startStatsBroadcast === 'function') {
                    OLTWS.startStatsBroadcast(10000);
                }
                
                console.log("✔ OLT WebSocket server started on /ws/olt");
            } catch (err) {
                console.log("⚠ OLT WebSocket setup failed:", err.message);
            }
        }

        // Setup WebSocket for PPPoE
        if (featureAvailable(PPPoEWS, "PPPoE WebSocket")) {
            try {
                const WebSocket = require('ws');
                const wss2 = new WebSocket.Server({ server, path: '/ws/pppoe' });
                
                wss2.on('connection', (ws) => {
                    PPPoEWS.addClient(ws);
                });
                
                // Start stats broadcast
                PPPoEWS.startStatsBroadcast(10000);
                
                console.log("✔ PPPoE WebSocket server started on /ws/pppoe");
            } catch (err) {
                console.log("⚠ PPPoE WebSocket setup failed:", err.message);
            }
        }

        // Start OLT realtime monitoring
        if (featureAvailable(OLTManager, "OLT Realtime Monitor")) {
            try {
                const OLTRealtimeMonitor = require('./modules/olt/realtime-monitor');
                const oltMonitor = new OLTRealtimeMonitor(OLTManager);
                
                // Start monitoring after 5 seconds
                setTimeout(() => {
                    oltMonitor.start();
                    console.log("✔ OLT realtime monitor started (5s interval)");
                    
                    // Broadcast OLT updates via WebSocket
                    oltMonitor.on('olt_updated', (data) => {
                        OLTWS.broadcast('olt:update', data); // Menggunakan OLTWS untuk broadcast
                    });
                    
                    oltMonitor.on('olt_changed', (data) => {
                        OLTWS.broadcast('olt:change', data); // Menggunakan OLTWS untuk broadcast
                    });
                }, 5000);
            } catch (err) {
                console.log("⚠ OLT realtime monitor failed to start:", err.message);
            }
        }

        // Start PPPoE polling if enabled
        // DISABLED: Uncomment when Mikrotik is configured properly
        /*
        if (featureAvailable(PPPoEManager, "PPPoE Polling")) {
            try {
                // Start polling after 5 seconds
                setTimeout(() => {
                    PPPoEManager.startPolling();
                    console.log("✔ PPPoE polling started");
                }, 5000);
            } catch (err) {
                console.log("⚠ PPPoE polling failed to start:", err.message);
            }
        }
        */
        console.log("⚠ PPPoE polling DISABLED - Enable when Mikrotik is ready");

        // Start PPPoE Live Monitoring (Direct from Mikrotik - NO SCRIPTS!)
        const PPPoELiveMonitor = safeRequire("PPPOE LIVE MONITOR", './modules/pppoe/live-monitor');
        if (featureAvailable(PPPoELiveMonitor, "PPPoE Live Monitor")) {
            try {
                // Start monitoring all routers after 3 seconds
                setTimeout(async () => {
                    try {
                        const [routers] = await db.query('SELECT * FROM router_list');
                        
                        if (routers.length === 0) {
                            console.log("⚠️  No routers found for live monitoring");
                            console.log("💡 Add router: node test-add-router.js");
                        } else {
                            console.log(`🔌 Starting live monitoring for ${routers.length} router(s)...`);
                            
                            for (const router of routers) {
                                try {
                                    await PPPoELiveMonitor.startMonitoring(router);
                                } catch (err) {
                                    console.log(`⚠️  Failed to monitor ${router.name}:`, err.message);
                                }
                            }
                            
                            console.log("✔ PPPoE Live Monitoring started!");
                            console.log("📊 Data langsung dari Mikrotik (NO SCRIPTS NEEDED!)");
                            console.log("🌐 Dashboard: http://localhost:3000/pppoe-summary.html");
                        }
                    } catch (err) {
                        console.log("⚠️  Failed to start live monitoring:", err.message);
                    }
                }, 3000);
            } catch (err) {
                console.log("⚠ PPPoE Live Monitor failed to start:", err.message);
            }
        }

    } catch (err) {
        console.log("❌ STARTUP ERROR:", err.message);
        console.log("Stack trace:", err.stack);
        process.exit(1);
    }
}

start();


// ============ ROUTER MANAGEMENT ROUTES ============
app.get('/api/routers', Auth.middleware('admin'), async (req, res) => {
    try {
        const [routers] = await db.query('SELECT * FROM router_list ORDER BY name');
        res.json(routers);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.post('/api/routers', Auth.middleware('admin'), async (req, res) => {
    try {
        const { name, ip, api_port, username, secret } = req.body;
        await db.query(
            'INSERT INTO router_list (name, ip, api_port, username, secret) VALUES (?, ?, ?, ?, ?)',
            [name, ip, api_port || 8728, username || 'admin', secret]
        );
        await Logger.log('admin', 'router', `Added router ${name}`);
        res.json({ success: true });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.post('/api/routers/test/:name', Auth.middleware('admin'), async (req, res) => {
    try {
        if (!MikrotikRouter) {
            return res.json({ success: false, error: 'Mikrotik module not available' });
        }
        
        const users = await MikrotikRouter.getPPPoEUsers(req.params.name);
        res.json({ success: true, count: users.length });
    } catch (error) {
        res.json({ success: false, error: error.message });
    }
});

app.delete('/api/routers/:name', Auth.middleware('admin'), async (req, res) => {
    try {
        await db.query('DELETE FROM router_list WHERE name = ?', [req.params.name]);
        await Logger.log('admin', 'router', `Deleted router ${req.params.name}`);
        res.json({ success: true });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// ============ OLT MANAGEMENT ROUTES ============
app.post('/api/olt/add', Auth.middleware('admin'), async (req, res) => {
    try {
        const { olt_name, vendor, ip, model, type, username, password } = req.body;
        await db.query(
            'INSERT INTO olt_list (olt_name, vendor, ip, model, type, username, password) VALUES (?, ?, ?, ?, ?, ?, ?)',
            [olt_name, vendor, ip, model, type, username, password]
        );
        await Logger.log('admin', 'olt', `Added OLT ${olt_name}`);
        res.json({ success: true });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.delete('/api/olt/:oltName', Auth.middleware('admin'), async (req, res) => {
    try {
        await db.query('DELETE FROM olt_list WHERE olt_name = ?', [req.params.oltName]);
        await Logger.log('admin', 'olt', `Deleted OLT ${req.params.oltName}`);
        res.json({ success: true });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});


// ============ PPPOE ACTIONS WITH WHATSAPP ============
app.post('/api/pppoe/isolate/:username', Auth.middleware('admin'), async (req, res) => {
    try {
        if (!MikrotikRouter) {
            return res.json({ success: false, error: 'Mikrotik module not available' });
        }
        
        const result = await MikrotikRouter.isolateUser(req.params.username, waBot);
        res.json(result);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.post('/api/pppoe/activate/:username', Auth.middleware('admin'), async (req, res) => {
    try {
        if (!MikrotikRouter) {
            return res.json({ success: false, error: 'Mikrotik module not available' });
        }
        
        const result = await MikrotikRouter.activateUser(req.params.username, waBot);
        res.json(result);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// ============ BILLING WITH WHATSAPP ============
app.post('/api/billing/pay/:invoiceId', Auth.middleware('admin'), async (req, res) => {
    try {
        if (!BillingGenerator) {
            return res.json({ success: false, error: 'Billing module not available' });
        }
        
        const result = await BillingGenerator.markAsPaid(req.params.invoiceId, req.body.method || 'manual', waBot);
        res.json(result);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// ============ WHATSAPP BOT ROUTES ============
app.get('/api/whatsapp/status', Auth.middleware('admin'), async (req, res) => {
    res.json({
        connected: waBot ? waBot.ready : false,
        enabled: waBot ? true : false,
        phone: waBot && waBot.info ? waBot.info.phone : null
    });
});

app.post('/api/whatsapp/reconnect', Auth.middleware('admin'), async (req, res) => {
    try {
        if (!waBot) {
            return res.json({ success: false, message: 'WhatsApp bot not initialized' });
        }
        
        // Reinitialize bot
        waBot.init();
        res.json({ success: true, message: 'WhatsApp bot reconnecting...' });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

app.get('/api/whatsapp/qr', Auth.middleware('admin'), async (req, res) => {
    try {
        if (!waBot) {
            return res.json({ success: false, error: 'WhatsApp bot not initialized' });
        }
        
        // QR code would be available during initialization
        // This is a placeholder - actual implementation depends on whatsapp-web.js
        res.json({ 
            success: true, 
            qr: waBot.qrCode || null,
            message: waBot.ready ? 'Bot already connected' : 'Scan QR code with WhatsApp'
        });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

app.post('/api/whatsapp/broadcast', Auth.middleware('admin'), async (req, res) => {
    try {
        if (!waBot || !waBot.ready) {
            return res.json({ success: false, error: 'WhatsApp bot not ready' });
        }
        
        const { message } = req.body;
        if (!message) {
            return res.status(400).json({ error: 'Message required' });
        }
        
        const [users] = await db.query('SELECT phone FROM users WHERE phone IS NOT NULL AND phone != ""');
        
        let sent = 0;
        let failed = 0;

        for (const user of users) {
            const success = await waBot.sendMessage(user.phone, message);
            if (success) sent++;
            else failed++;
            
            // Delay to avoid spam
            await new Promise(resolve => setTimeout(resolve, 1000));
        }
        
        await Logger.log('whatsapp', 'broadcast', `Sent to ${sent} users, failed: ${failed}`);
        res.json({ success: true, sent, failed });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.post('/api/whatsapp/send', Auth.middleware('admin'), async (req, res) => {
    try {
        if (!waBot || !waBot.ready) {
            return res.json({ success: false, error: 'WhatsApp bot not ready' });
        }
        
        const { phone, message } = req.body;
        if (!phone || !message) {
            return res.status(400).json({ error: 'Phone and message required' });
        }
        
        const success = await waBot.sendMessage(phone, message);
        res.json({ success });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});
