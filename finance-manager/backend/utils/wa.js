const { Client, LocalAuth } = require('whatsapp-web.js');
const qrcodeImg = require('qrcode');
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const QR_PATH = path.join(__dirname, '../qr.png');
const AUTH_PATH = path.join(__dirname, '../.wwebjs_auth');
const WA_DISABLED = process.env.WA_DISABLED === 'true';

let client = null;
let isReady = false;
let reconnectAttempts = 0;
let keepAliveInterval = null;
let isInitializing = false;
let reconnectTimer = null;

// Max reconnect attempts before stopping (prevent infinite loops)
const MAX_RECONNECT = 10;

// Status object for better reference
const status = {
    isReady: false,
    isInitializing: false,
    reconnectAttempts: 0,
    hasQR: false,
    lastError: null
};

// ─── Check if a saved session already exists ────────────────────────────────
const hasExistingSession = () => {
    try {
        const sessionDir = path.join(AUTH_PATH, 'session');
        if (!fs.existsSync(sessionDir)) return false;
        const defaultDir = path.join(sessionDir, 'Default');
        if (!fs.existsSync(defaultDir)) return false;
        const contents = fs.readdirSync(defaultDir);
        return contents.length > 5;
    } catch (e) {
        return false;
    }
};

// ─── Force kill any headless Chrome processes that use our session dir ───────
const killOrphanChrome = () => {
    try {
        // On Windows, kill chrome.exe processes that use our auth path
        if (process.platform === 'win32') {
            execSync('taskkill /F /IM chrome.exe /T 2>nul', { stdio: 'ignore', timeout: 5000 });
        } else {
            execSync("pkill -f '.wwebjs_auth' || true", { stdio: 'ignore', timeout: 5000 });
        }
        console.log('[WA] Orphan Chrome processes killed.');
    } catch (e) {
        // taskkill returns error if no matching processes – that's fine
    }
};

// ─── Clear session folder + qr image (with retry for Windows locks) ─────────
const clearSession = (retries = 3) => {
    try {
        if (fs.existsSync(QR_PATH)) fs.unlinkSync(QR_PATH);
    } catch (e) { /* ignore */ }

    for (let i = 0; i < retries; i++) {
        try {
            if (fs.existsSync(AUTH_PATH)) {
                fs.rmSync(AUTH_PATH, { recursive: true, force: true });
                console.log('[WA] Session folder dihapus.');
                return true;
            }
            return true; // Folder doesn't exist, nothing to do
        } catch (e) {
            console.warn(`[WA] Gagal hapus session (attempt ${i + 1}/${retries}): ${e.message}`);
            if (i < retries - 1) {
                // Kill orphan Chrome first, then wait before retry
                killOrphanChrome();
                // Synchronous sleep for Windows file release
                execSync('timeout /t 2 /nobreak >nul 2>&1', { stdio: 'ignore' });
            }
        }
    }
    console.error('[WA] ⚠️ Tidak bisa hapus session setelah ' + retries + ' percobaan.');
    return false;
};

// ─── Stop keepAlive ping ─────────────────────────────────────────────────────
const stopKeepAlive = () => {
    if (keepAliveInterval) {
        clearInterval(keepAliveInterval);
        keepAliveInterval = null;
    }
};

// ─── Start keepAlive ping every 30s to prevent idle disconnect ───────────────
const startKeepAlive = () => {
    stopKeepAlive();
    keepAliveInterval = setInterval(async () => {
        if (!client || !isReady) return;
        try {
            await client.getState();
        } catch (e) {
            console.warn('[WA] KeepAlive ping gagal:', e.message);
        }
    }, 30000);
};

// ─── Properly destroy the client + its browser ──────────────────────────────
const destroyClient = async () => {
    if (!client) return;

    // Try to get the browser's PID before destroying
    let browserPid = null;
    try {
        const browser = await client.pupBrowser;
        if (browser) {
            const proc = browser.process();
            if (proc) browserPid = proc.pid;
        }
    } catch (e) { /* ignore */ }

    // Attempt graceful destroy
    try {
        await Promise.race([
            client.destroy(),
            new Promise((_, reject) => setTimeout(() => reject(new Error('destroy timeout')), 10000))
        ]);
        console.log('[WA] Client destroyed gracefully.');
    } catch (e) {
        console.warn('[WA] Client destroy failed/timeout:', e.message);
        // Force kill the browser process if we know its PID
        if (browserPid) {
            try {
                process.kill(browserPid, 'SIGKILL');
                console.log(`[WA] Force-killed browser PID ${browserPid}`);
            } catch (e2) { /* might already be dead */ }
        }
    }

    client = null;
    // Give OS time to release file handles
    await new Promise(r => setTimeout(r, 1000));
};

// ─── Build a new Client instance ─────────────────────────────────────────────
const buildClient = () => {
    const chromePaths = [
        'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
        'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
        path.join(process.env.LOCALAPPDATA || '', 'Google/Chrome/Application/chrome.exe'),
    ];

    let executablePath = null;
    for (const p of chromePaths) {
        if (fs.existsSync(p)) {
            executablePath = p;
            break;
        }
    }

    const puppeteerOptions = {
        headless: true,
        args: [
            '--no-sandbox',
            '--disable-setuid-sandbox',
            '--disable-dev-shm-usage',
            '--disable-gpu',
            '--no-first-run',
            '--disable-extensions',
            '--disable-background-networking',
            '--disable-default-apps',
            '--disable-sync',
            '--metrics-recording-only',
            '--mute-audio',
            '--no-default-browser-check',
            '--disable-backgrounding-occluded-windows'
        ],
        timeout: 120000
    };

    if (executablePath) {
        console.log(`[WA] Using Chrome at: ${executablePath}`);
        puppeteerOptions.executablePath = executablePath;
    } else {
        console.warn('[WA] Chrome not found in standard paths. Attempting to use bundled Chromium...');
    }

    const hasSession = hasExistingSession();
    console.log(`[WA] Session exists: ${hasSession}`);

    return new Client({
        authStrategy: new LocalAuth({
            dataPath: AUTH_PATH
        }),
        puppeteer: puppeteerOptions,
        qrMaxRetries: 5,
        authTimeoutMs: 120000,
        takeoverOnConflict: true,
        takeoverTimeoutMs: 10000,
        userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36'
    });
};

// ─── Main init ───────────────────────────────────────────────────────────────
const initializeClient = async (forceClean = false) => {
    if (WA_DISABLED) {
        console.log('[WA] WA initialization is disabled by WA_DISABLED=true');
        status.lastError = 'WA disabled by environment';
        status.isInitializing = false;
        status.isReady = false;
        return;
    }

    if (isInitializing) {
        console.log('[WA] Sudah dalam proses init, skip...');
        return;
    }

    isInitializing = true;
    status.isInitializing = true;
    isReady = false;
    status.isReady = false;
    status.lastError = null;
    stopKeepAlive();

    // Cancel any pending reconnect
    if (reconnectTimer) {
        clearTimeout(reconnectTimer);
        reconnectTimer = null;
    }

    // Destroy existing client first (important!)
    await destroyClient();

    // Only clear session if explicitly forced
    if (forceClean) {
        killOrphanChrome();
        await new Promise(r => setTimeout(r, 1000));
        clearSession();
    }

    // Always remove old QR image on init
    if (fs.existsSync(QR_PATH)) {
        try { fs.unlinkSync(QR_PATH); } catch (e) { /* ignore */ }
    }

    console.log(`[WA] Initializing... (attempt #${reconnectAttempts + 1}, forceClean: ${forceClean})`);

    client = buildClient();

    client.on('qr', async (qr) => {
        console.log('[WA] QR Code received – perlu scan ulang.');
        status.hasQR = true;
        try {
            await qrcodeImg.toFile(QR_PATH, qr, { scale: 10 });
            console.log('[WA] QR saved! View at: http://localhost:5000/qr');
        } catch (err) {
            console.error('[WA] Failed to save QR:', err.message);
        }
    });

    client.on('loading_screen', (percent, message) => {
        console.log(`[WA] Loading: ${percent}% - ${message}`);
    });

    client.on('authenticated', () => {
        console.log('[WA] ✅ Authenticated successfully (session valid)!');
        reconnectAttempts = 0;
        status.reconnectAttempts = 0;
        if (fs.existsSync(QR_PATH)) {
            try { fs.unlinkSync(QR_PATH); } catch (e) { /* ignore */ }
        }
        status.hasQR = false;
    });

    client.on('ready', () => {
        isReady = true;
        status.isReady = true;
        isInitializing = false;
        status.isInitializing = false;
        reconnectAttempts = 0;
        status.reconnectAttempts = 0;
        console.log('[WA] ✅ WhatsApp READY! OTP bisa dikirim.');
        startKeepAlive();
    });

    client.on('auth_failure', (msg) => {
        console.error('[WA] ❌ Auth failure:', msg);
        isReady = false;
        status.isReady = false;
        isInitializing = false;
        status.isInitializing = false;
        status.lastError = 'Auth failure: ' + msg;
        scheduleReconnect(true);
    });

    client.on('disconnected', (reason) => {
        console.log('[WA] 🔌 Disconnected:', reason);
        isReady = false;
        status.isReady = false;
        isInitializing = false;
        status.isInitializing = false;
        stopKeepAlive();

        if (reason === 'LOGOUT') {
            scheduleReconnect(true);
        } else {
            scheduleReconnect(false);
        }
    });

    try {
        await client.initialize();
    } catch (err) {
        console.error('[WA] ❌ Gagal initialize:', err.message);
        isInitializing = false;
        status.isInitializing = false;
        status.lastError = err.message;

        // If "browser is already running", kill it first
        if (err.message.includes('already running') || err.message.includes('EBUSY')) {
            console.log('[WA] Browser masih jalan – killing orphan processes...');
            killOrphanChrome();
            await new Promise(r => setTimeout(r, 3000));
        }

        const needsClean = err.message.includes('session') ||
                           err.message.includes('auth') ||
                           err.message.includes('protocol') ||
                           err.message.includes('Target closed') ||
                           err.message.includes('already running');
        scheduleReconnect(needsClean);
    }
};

// ─── Reconnect with exponential backoff (capped at MAX_RECONNECT) ───────────
const scheduleReconnect = (forceClean = false) => {
    reconnectAttempts++;
    status.reconnectAttempts = reconnectAttempts;

    // Stop trying after MAX_RECONNECT attempts
    if (reconnectAttempts > MAX_RECONNECT) {
        console.error(`[WA] ❌ Menyerah setelah ${MAX_RECONNECT} percobaan reconnect. Gunakan RESET KONEKSI manual.`);
        status.lastError = `Gagal setelah ${MAX_RECONNECT} percobaan. Tekan Reset Koneksi.`;
        isInitializing = false;
        status.isInitializing = false;
        return;
    }

    // After 3 failed reconnect attempts without cleaning, try with clean
    if (reconnectAttempts > 3 && !forceClean) {
        console.log('[WA] Too many reconnect attempts, forcing clean session...');
        forceClean = true;
    }

    const delay = Math.min(5000 * reconnectAttempts, 30000);
    console.log(`[WA] Reconnect in ${delay / 1000}s... (attempt ${reconnectAttempts}/${MAX_RECONNECT}, forceClean: ${forceClean})`);

    // Cancel any existing reconnect timer
    if (reconnectTimer) {
        clearTimeout(reconnectTimer);
    }

    reconnectTimer = setTimeout(() => initializeClient(forceClean), delay);
};

// ─── Reset manual (dari HTTP endpoint) ──────────────────────────────────────
const resetClient = async () => {
    console.log('[WA] ===== MANUAL RESET DIMINTA =====');

    if (WA_DISABLED) {
        console.log('[WA] Reset skipped because WA is disabled by environment');
        status.lastError = 'WA disabled by environment';
        return;
    }

    // Cancel any pending reconnects
    if (reconnectTimer) {
        clearTimeout(reconnectTimer);
        reconnectTimer = null;
    }

    // Reset all flags
    isInitializing = false;
    status.isInitializing = false;
    isReady = false;
    status.isReady = false;
    reconnectAttempts = 0;
    status.reconnectAttempts = 0;
    status.lastError = null;
    stopKeepAlive();

    // Destroy existing client properly
    await destroyClient();

    // Kill ALL orphan chrome processes to release file locks
    killOrphanChrome();

    // Wait for OS to release files
    await new Promise(r => setTimeout(r, 2000));

    // Clear session
    clearSession();

    // Wait again before reinitializing
    await new Promise(r => setTimeout(r, 1000));

    console.log('[WA] Starting fresh initialization...');
    // Start fresh
    await initializeClient(false); // session already cleared, no need for forceClean
};

// ─── Kirim OTP ───────────────────────────────────────────────────────────────
const sendOTP = async (targetNumber, code) => {
    // If not ready yet but initializing, wait a bit before giving up
    if (!isReady && isInitializing) {
        console.log('[WA] sendOTP: Client sedang init, tunggu max 30s...');
        try {
            await waitForReady(30000);
        } catch (e) {
            // Couldn't become ready in time, fall through to error
        }
    }

    if (!isReady || !client) {
        throw new Error(
            'WhatsApp belum terhubung. Scan QR di http://localhost:5000/qr lalu tunggu "WhatsApp SIAP".'
        );
    }

    // Standardize number for WhatsApp
    let num = targetNumber.replace(/\D/g, '').trim();
    if (num.startsWith('0')) {
        num = '62' + num.slice(1);
    } else if (!num.startsWith('62')) {
        num = '62' + num;
    }

    const chatId = num + '@c.us';
    const message =
        '*🔐 AUTOWALLET - Kode OTP*\n\n' +
        'Kode OTP Anda: *' + code + '*\n\n' +
        '⏱️ Berlaku 5 menit.\n' +
        '🚫 JANGAN berikan kepada siapapun!';

    // Retry up to 2 times on transient failures
    let lastError = null;
    for (let attempt = 1; attempt <= 2; attempt++) {
        try {
            console.log(`[WA] Sending OTP to ${num} (attempt ${attempt})...`);
            await client.sendMessage(chatId, message);
            console.log('[WA] ✅ OTP sent to +' + num);
            return; // success
        } catch (err) {
            lastError = err;
            console.error(`[WA] Send attempt ${attempt} failed:`, err.message);

            if (err.message.includes('Session') || err.message.includes('close') || err.message.includes('not-authorized')) {
                isReady = false;
                status.isReady = false;
                scheduleReconnect(false);
                break; // don't retry on session errors
            }

            // Wait a second before retrying
            if (attempt < 2) {
                await new Promise(r => setTimeout(r, 1500));
            }
        }
    }

    throw new Error('Gagal kirim OTP via WhatsApp: ' + (lastError?.message || 'Unknown error'));
};

// ─── Expose status ───────────────────────────────────────────────────────────
const getStatus = () => ({ ...status, hasExistingSession: hasExistingSession(), disabled: WA_DISABLED });

// ─── Start (reuse session if exists – NO forceClean!) ───────────────────────
console.log(`[WA] Startup – existing session? ${hasExistingSession()}, disabled=${WA_DISABLED}`);
initializeClient(false);

// Clean up on exit
process.on('SIGINT', async () => {
    console.log('[WA] Shutting down...');
    stopKeepAlive();
    if (reconnectTimer) clearTimeout(reconnectTimer);
    await destroyClient();
    killOrphanChrome();
    process.exit(0);
});

const waitForReady = (timeout = 60000) => {
    return new Promise((resolve, reject) => {
        if (WA_DISABLED) return reject(new Error('WhatsApp is disabled by environment'));
        if (isReady) return resolve();
        const start = Date.now();
        const check = () => {
            if (isReady) return resolve();
            if (Date.now() - start > timeout) return reject(new Error('WhatsApp not ready within timeout'));
            setTimeout(check, 500);
        };
        check();
    });
};

const ensureReady = async (forceClean = false) => {
    if (WA_DISABLED) {
        throw new Error('WhatsApp is disabled by environment');
    }
    if (isReady) return;
    if (!isInitializing) {
        console.log('[WA] ensureReady: initializing client');
        await initializeClient(forceClean);
    } else {
        console.log('[WA] ensureReady: waiting for client to become ready');
    }
    await waitForReady(120000);
};

module.exports = {
    sendOTP,
    resetClient,
    getStatus,
    get isReady() { return isReady; },
    waitForReady,
    ensureReady
};
