const { readDB, writeDB } = require('../utils/db');
const jwt = require('jsonwebtoken');
const wa = require('../utils/wa');
const bcrypt = require('bcrypt'); // Enable password hashing

// Temporary in-memory OTP store (cleared on restart but good for dev)
const otps = {};

// Helper: apakah mode development?
const isDev = process.env.NODE_ENV !== 'production' || process.env.DEV_MODE === 'true';

// Helper: normalisasi nomor telepon ke format 62...
const normalizePhone = (phone) => {
    let num = phone.replace(/\D/g, '').trim();
    if (num.startsWith('0')) {
        num = '62' + num.slice(1);
    } else if (num.startsWith('8')) {
        num = '62' + num;
    }
    return num;
};

// Helper: validasi nomor telepon Indonesia
const validatePhone = (phone) => {
    const num = phone.replace(/\D/g, '').trim();
    if (num.length < 10 || num.length > 15) return false;

    const normalized = normalizePhone(phone);
    // Nomor HP Indonesia umumnya 628...
    if (!normalized.startsWith('628')) return false;

    return true;
};


exports.requestRegisterOTP = async (req, res) => {
    try {
        let { phone, password, name } = req.body;
        if (!phone || !password) return res.status(400).json({ message: 'Data tidak lengkap.' });

        if (!validatePhone(phone)) {
            return res.status(400).json({ message: 'Nomor WhatsApp tidak valid. Gunakan format 0812... atau 812...' });
        }

        phone = normalizePhone(phone);
        const db = readDB();
        const existingUser = db.users.find(u => normalizePhone(u.username) === phone);
        if (existingUser) {
            return res.status(400).json({ message: 'Nomor ini sudah terdaftar. Silakan masuk.' });
        }

        const code = Math.floor(1000 + Math.random() * 9000).toString();
        otps[phone] = { code, password, name, type: 'register', expires: Date.now() + 5 * 60000 };

        // Coba kirim via WhatsApp
        console.log(`[Auth] Meminta pengiriman OTP registrasi ke ${phone}. WA ready: ${wa.isReady}`);
        try {
            // sendOTP now auto-waits if client is initializing
            await wa.sendOTP(phone, code);
            console.log(`[Auth] ✅ OTP registrasi terkirim ke ${phone}`);
            return res.json({ message: 'OTP Pendaftaran terkirim ke WhatsApp!' });
        } catch (e) {
            console.warn('[Auth] Gagal kirim OTP via WA:', e.message);
        }

        // Fallback: WA belum siap atau gagal kirim → gunakan dev mode
        if (process.env.DEV_MODE === 'true') {
            console.log(`[Auth] DEV_MODE – OTP dev untuk registrasi: ${code}`);
            return res.json({ devOTP: code, message: 'Dev mode: OTP otomatis (WA belum siap)' });
        }
        return res.status(503).json({
            message: 'WhatsApp belum siap. Scan QR dulu di halaman /qr',
            waStatus: wa.getStatus ? wa.getStatus() : {}
        });
    } catch (error) {
        res.status(500).json({ message: 'Error server.' });
    }
};

exports.verifyRegisterOTP = async (req, res) => {
    try {
        let { phone, otp } = req.body;
        phone = normalizePhone(phone);
        const stored = otps[phone];

        if (!stored || stored.type !== 'register') return res.status(400).json({ message: 'Sesi tidak valid.' });
        if (Date.now() > stored.expires) return res.status(400).json({ message: 'OTP Kadaluarsa.' });
        if (stored.code !== otp) return res.status(400).json({ message: 'OTP Salah.' });

        const db = readDB();
        const hashedPwd = await bcrypt.hash(stored.password, 10);
        const newUser = {
            id: Date.now().toString(),
            username: phone,
            name: stored.name || 'User',
            password: hashedPwd
        };

        db.users.push(newUser);
        writeDB(db);
        delete otps[phone];

        const token = jwt.sign(
            { id: newUser.id, username: newUser.username, name: newUser.name },
            process.env.JWT_SECRET || 'secret',
            { expiresIn: '7d' }
        );
        res.status(201).json({ token, user: { id: newUser.id, username: newUser.username, name: newUser.name } });
    } catch (error) {
        res.status(500).json({ message: 'Gagal verifikasi pendaftaran.' });
    }
};

exports.requestOTP = async (req, res) => {
    try {
        let { phone, password } = req.body;
        if (!phone || !password) return res.status(400).json({ message: 'Nomor WA dan PIN wajib diisi' });

        if (!validatePhone(phone)) {
            return res.status(400).json({ message: 'Nomor WhatsApp tidak valid.' });
        }

        phone = normalizePhone(phone);
        const db = readDB();
        const user = db.users.find(u => normalizePhone(u.username) === phone);

        if (!user) {
            return res.status(404).json({ message: 'Nomor Anda belum terdaftar!' });
        }

        // VERIFIKASI PIN DISINI (support bcrypt hash dan plain text)
        let pinMatch = false;
        if (user.password.startsWith('$2b$') || user.password.startsWith('$2a$')) {
            pinMatch = await bcrypt.compare(password, user.password);
        } else {
            pinMatch = user.password === password;
        }
        if (!pinMatch) {
            return res.status(401).json({ message: 'PIN yang Anda masukkan salah.' });
        }

        const code = Math.floor(1000 + Math.random() * 9000).toString();
        otps[phone] = { code, type: 'login', expires: Date.now() + 5 * 60000 };

        // Coba kirim via WhatsApp
        console.log(`[Auth] Meminta pengiriman OTP Login ke ${phone}. WA ready: ${wa.isReady}`);
        try {
            // sendOTP now auto-waits if client is initializing
            await wa.sendOTP(phone, code);
            console.log(`[Auth] ✅ OTP login terkirim ke ${phone}`);
            return res.json({ message: 'PIN Benar! Kode OTP berhasil dikirim ke WhatsApp!' });
        } catch (e) {
            console.warn('[Auth] Gagal kirim OTP via WA:', e.message);
        }

        // Fallback: WA belum siap atau gagal kirim → gunakan dev mode
        if (process.env.DEV_MODE === 'true') {
            console.log(`[Auth] DEV_MODE – OTP dev untuk login: ${code}`);
            return res.json({ devOTP: code, message: 'Dev mode: OTP otomatis (WA belum siap)' });
        }
        return res.status(503).json({
            message: 'WhatsApp belum siap. Scan QR dulu di halaman /qr',
            waStatus: wa.getStatus ? wa.getStatus() : {}
        });
    } catch (error) {
        res.status(500).json({ message: 'Terjadi kesalahan server' });
    }
};

exports.verifyOTP = async (req, res) => {
    try {
        let { phone, otp } = req.body;
        phone = normalizePhone(phone);
        const stored = otps[phone];

        if (!stored || stored.type !== 'login') return res.status(400).json({ message: 'Sesi OTP tidak ditemukan.' });
        if (Date.now() > stored.expires) return res.status(400).json({ message: 'Kode OTP kadaluarsa.' });
        if (stored.code !== otp) return res.status(400).json({ message: 'Kode OTP salah.' });

        delete otps[phone];

        const db = readDB();
        let user = db.users.find(u => normalizePhone(u.username) === phone);
        if (!user) {
            return res.status(404).json({ message: 'Data pengguna tidak ditemukan.' });
        }

        const token = jwt.sign(
            { id: user.id, username: user.username, name: user.name || 'User' },
            process.env.JWT_SECRET || 'secret',
            { expiresIn: '7d' }
        );
        res.json({ token, user: { id: user.id, phone: user.username } });
    } catch (error) {
        res.status(500).json({ message: 'Terjadi kesalahan saat verifikasi server' });
    }
};

exports.register = async (req, res) => {
    try {
        let { username, password } = req.body;
        username = normalizePhone(username);
        const db = readDB();

        const existingUser = db.users.find(u => normalizePhone(u.username) === username);
        if (existingUser) {
            return res.status(400).json({ message: 'Username/Nomor Handphone sudah terdaftar' });
        }

        const hashedPwd = await bcrypt.hash(password, 10);
        const newUser = {
            id: Date.now().toString(),
            username,
            name: req.body.name || 'User',
            password: hashedPwd
        };

        db.users.push(newUser);
        writeDB(db);

        res.status(201).json({ message: 'User berhasil didaftarkan. Silakan login.' });
    } catch (error) {
        res.status(500).json({ message: 'Terjadi kesalahan server' });
    }
};

exports.login = async (req, res) => {
    try {
        let { username, password } = req.body;
        username = normalizePhone(username);
        const db = readDB();

        const user = db.users.find(u => normalizePhone(u.username) === username);
        if (!user) {
            return res.status(400).json({ message: 'Nomor atau PIN salah' });
        }

        let isMatch = false;
        if (user.password.startsWith('$2b$') || user.password.startsWith('$2a$')) {
          // Stored password is a bcrypt hash
          isMatch = await bcrypt.compare(password, user.password);
        } else {
          // Fallback for any plain-text password (should not happen after registration)
          isMatch = user.password === password;
        }

        if (!isMatch) {
            return res.status(400).json({ message: 'Nomor atau PIN salah' });
        }

        const token = jwt.sign(
            { id: user.id, username: user.username, name: user.name || 'User' },
            process.env.JWT_SECRET || 'secret',
            { expiresIn: '7d' }
        );
        res.json({ token, user: { id: user.id, username: user.username } });
    } catch (error) {
        res.status(500).json({ message: 'Terjadi kesalahan server' });
    }
};

// Duplicate login block removed - login logic handled above

