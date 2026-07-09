const { readDB, writeDB } = require('../utils/db');
const jwt = require('jsonwebtoken');
const wa = require('../utils/wa');
const bcrypt = require('bcrypt'); // Enable password hashing
const { sendEmail } = require('../utils/email');

// Temporary in-memory OTP store (cleared on restart but good for dev)
const otps = {};

// Helper: apakah mode development?
const isDev = process.env.NODE_ENV !== 'production' || process.env.DEV_MODE === 'true';

const normalizeEmail = (value) => {
    if (!value || typeof value !== 'string') return '';
    return value.trim().toLowerCase();
};

const validateEmail = (email) => {
    if (!email || typeof email !== 'string') return false;
    const normalized = email.trim();
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(normalized);
};

const sendOtpEmail = async (email, code, purpose) => {
    const subject = purpose === 'register'
        ? 'Kode OTP Pendaftaran AutoWallet'
        : 'Kode OTP Login AutoWallet';

    const text = `Kode OTP Anda adalah ${code}. Gunakan kode ini untuk ${purpose === 'register' ? 'menyelesaikan pendaftaran' : 'masuk ke akun Anda'} di AutoWallet. Kode berlaku 5 menit.`;
    const html = `<p>Halo,</p><p>Kode OTP Anda adalah <strong>${code}</strong>.</p><p>Kode ini berlaku 5 menit dan hanya untuk ${purpose === 'register' ? 'pendaftaran' : 'login'} AutoWallet.</p>`;

    await sendEmail({ to: email, subject, text, html });
};


exports.requestRegisterOTP = async (req, res) => {
    try {
        let { email, password, name } = req.body;
        if (!email || !password) return res.status(400).json({ message: 'Data tidak lengkap.' });
        if (!validateEmail(email)) {
            return res.status(400).json({ message: 'Alamat email tidak valid.' });
        }
        if (password.length < 6) {
            return res.status(400).json({ message: 'Password minimal 6 karakter.' });
        }

        email = normalizeEmail(email);
        const db = readDB();
        const existingUser = db.users.find(u => normalizeEmail(u.username) === email);
        if (existingUser) {
            return res.status(400).json({ message: 'Email ini sudah terdaftar. Silakan masuk.' });
        }

        const code = Math.floor(100000 + Math.random() * 900000).toString();
        otps[email] = { code, password, name, type: 'register', expires: Date.now() + 5 * 60000 };

        try {
            await sendOtpEmail(email, code, 'register');
            return res.json({ message: 'OTP pendaftaran terkirim ke email Anda.' });
        } catch (e) {
            console.warn('[Auth] Gagal kirim OTP via email:', e.message);
            if (isDev) {
                console.log(`[Auth] DEV_MODE – OTP dev untuk registrasi: ${code}`);
                return res.json({ devOTP: code, message: 'Dev mode: OTP otomatis (email belum dikonfigurasi)' });
            }
            return res.status(503).json({ message: 'Email belum dikonfigurasi. Hubungi admin.' });
        }
    } catch (error) {
        console.error('[Auth] requestRegisterOTP error:', error);
        res.status(500).json({ message: 'Error server.' });
    }
};

exports.verifyRegisterOTP = async (req, res) => {
    try {
        let { email, otp } = req.body;
        if (!email || !otp) return res.status(400).json({ message: 'Data tidak lengkap.' });
        email = normalizeEmail(email);
        const stored = otps[email];

        if (!stored || stored.type !== 'register') return res.status(400).json({ message: 'Sesi tidak valid.' });
        if (Date.now() > stored.expires) return res.status(400).json({ message: 'OTP Kadaluarsa.' });
        if (stored.code !== otp) return res.status(400).json({ message: 'OTP Salah.' });

        const db = readDB();
        const hashedPwd = await bcrypt.hash(stored.password, 10);
        const newUser = {
            id: Date.now().toString(),
            username: email,
            name: stored.name || 'User',
            password: hashedPwd
        };

        db.users.push(newUser);
        writeDB(db);
        delete otps[email];

        const token = jwt.sign(
            { id: newUser.id, username: newUser.username, name: newUser.name },
            process.env.JWT_SECRET || 'secret',
            { expiresIn: '7d' }
        );
        res.status(201).json({ token, user: { id: newUser.id, username: newUser.username, name: newUser.name } });
    } catch (error) {
        console.error('[Auth] verifyRegisterOTP error:', error);
        res.status(500).json({ message: 'Gagal verifikasi pendaftaran.' });
    }
};

exports.requestOTP = async (req, res) => {
    try {
        let { email, password } = req.body;
        if (!email || !password) return res.status(400).json({ message: 'Email dan password wajib diisi' });
        if (!validateEmail(email)) {
            return res.status(400).json({ message: 'Alamat email tidak valid.' });
        }

        email = normalizeEmail(email);
        const db = readDB();
        const user = db.users.find(u => normalizeEmail(u.username) === email);

        if (!user) {
            return res.status(404).json({ message: 'Email Anda belum terdaftar!' });
        }

        let passwordMatch = false;
        if (user.password.startsWith('$2b$') || user.password.startsWith('$2a$')) {
            passwordMatch = await bcrypt.compare(password, user.password);
        } else {
            passwordMatch = user.password === password;
        }
        if (!passwordMatch) {
            return res.status(401).json({ message: 'Password yang Anda masukkan salah.' });
        }

        const code = Math.floor(100000 + Math.random() * 900000).toString();
        otps[email] = { code, type: 'login', expires: Date.now() + 5 * 60000 };

        try {
            await sendOtpEmail(email, code, 'login');
            return res.json({ message: 'OTP login terkirim ke email Anda.' });
        } catch (e) {
            console.warn('[Auth] Gagal kirim OTP via email:', e.message);
            if (isDev) {
                console.log(`[Auth] DEV_MODE – OTP dev untuk login: ${code}`);
                return res.json({ devOTP: code, message: 'Dev mode: OTP otomatis (email belum dikonfigurasi)' });
            }
            return res.status(503).json({ message: 'Email belum dikonfigurasi. Hubungi admin.' });
        }
    } catch (error) {
        console.error('[Auth] requestOTP error:', error);
        res.status(500).json({ message: 'Terjadi kesalahan server' });
    }
};

exports.verifyOTP = async (req, res) => {
    try {
        let { email, otp } = req.body;
        if (!email || !otp) return res.status(400).json({ message: 'Data tidak lengkap.' });
        email = normalizeEmail(email);
        const stored = otps[email];

        if (!stored || stored.type !== 'login') return res.status(400).json({ message: 'Sesi OTP tidak ditemukan.' });
        if (Date.now() > stored.expires) return res.status(400).json({ message: 'Kode OTP kadaluarsa.' });
        if (stored.code !== otp) return res.status(400).json({ message: 'Kode OTP salah.' });

        delete otps[email];

        const db = readDB();
        let user = db.users.find(u => normalizeEmail(u.username) === email);
        if (!user) {
            return res.status(404).json({ message: 'Data pengguna tidak ditemukan.' });
        }

        const token = jwt.sign(
            { id: user.id, username: user.username, name: user.name || 'User' },
            process.env.JWT_SECRET || 'secret',
            { expiresIn: '7d' }
        );
        res.json({ token, user: { id: user.id, email: user.username } });
    } catch (error) {
        console.error('[Auth] verifyOTP error:', error);
        res.status(500).json({ message: 'Terjadi kesalahan saat verifikasi server' });
    }
};

exports.register = async (req, res) => {
    try {
        let { username, password, name } = req.body;
        if (!username || !password) return res.status(400).json({ message: 'Data tidak lengkap.' });
        if (!validateEmail(username)) {
            return res.status(400).json({ message: 'Alamat email tidak valid.' });
        }
        if (password.length < 6) {
            return res.status(400).json({ message: 'Password minimal 6 karakter.' });
        }

        username = normalizeEmail(username);
        const db = readDB();

        const existingUser = db.users.find(u => normalizeEmail(u.username) === username);
        if (existingUser) {
            return res.status(400).json({ message: 'Email sudah terdaftar' });
        }

        const hashedPwd = await bcrypt.hash(password, 10);
        const newUser = {
            id: Date.now().toString(),
            username,
            name: name || 'User',
            password: hashedPwd
        };

        db.users.push(newUser);
        writeDB(db);

        res.status(201).json({ message: 'User berhasil didaftarkan. Silakan login.' });
    } catch (error) {
        console.error('[Auth] register error:', error);
        res.status(500).json({ message: 'Terjadi kesalahan server' });
    }
};

exports.login = async (req, res) => {
    try {
        let { username, password } = req.body;
        if (!username || !password) return res.status(400).json({ message: 'Data tidak lengkap.' });
        if (!validateEmail(username)) {
            return res.status(400).json({ message: 'Alamat email tidak valid.' });
        }

        username = normalizeEmail(username);
        const db = readDB();

        const user = db.users.find(u => normalizeEmail(u.username) === username);
        if (!user) {
            return res.status(400).json({ message: 'Email atau password salah' });
        }

        let isMatch = false;
        if (user.password.startsWith('$2b$') || user.password.startsWith('$2a$')) {
          isMatch = await bcrypt.compare(password, user.password);
        } else {
          isMatch = user.password === password;
        }

        if (!isMatch) {
            return res.status(400).json({ message: 'Email atau password salah' });
        }

        const token = jwt.sign(
            { id: user.id, username: user.username, name: user.name || 'User' },
            process.env.JWT_SECRET || 'secret',
            { expiresIn: '7d' }
        );
        res.json({ token, user: { id: user.id, email: user.username } });
    } catch (error) {
        console.error('[Auth] login error:', error);
        res.status(500).json({ message: 'Terjadi kesalahan server' });
    }
};


// Duplicate login block removed - login logic handled above

