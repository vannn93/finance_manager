# Finance Manager App 💰

Aplikasi web manajemen keuangan dengan login OTP melalui email, halaman dashboard frontend, dan backend yang bisa dijalankan di Render.

---

## 📋 Struktur Proyek

Proyek terbagi menjadi dua bagian utama:
1. **Backend** (`backend/`): Server Node.js, otentikasi email OTP, penyimpanan data sederhana di `backend/data.json`, dan API untuk fitur keuangan.
2. **Frontend** (`frontend/`): Aplikasi React/Vite yang UI-nya menghubungkan ke backend.

---

## ✅ Kebutuhan Sistem

- Node.js v18 atau lebih baru
- npm (biasanya sudah tersedia bersama Node.js)

---

## 📥 Installasi

### 1. Backend

```bash
cd backend
npm install
```

### 2. Frontend

```bash
cd frontend
npm install
```

---

## ⚙️ Konfigurasi Backend

Di folder `backend/`, buat file `.env` dan isi dengan nilai berikut:

```env
PORT=5000
JWT_SECRET=pilih_rahasia_yang_panjang
GEMINI_API_KEY=KODE_API_GOOGLE_AI_JIKA_INGIN_DIGUNAKAN
DEV_MODE=true
WA_DISABLED=true
EMAIL_HOST=smtp.example.com
EMAIL_PORT=587
EMAIL_USER=your-email-user
EMAIL_PASS=your-email-password
EMAIL_FROM="AutoWallet <no-reply@example.com>"
```

Catatan:
- `WA_DISABLED=true` membuat backend hanya menggunakan Email OTP dan tidak menginisialisasi WhatsApp.
- Jika SMTP belum dikonfigurasi, `DEV_MODE=true` akan mengembalikan `devOTP` dalam response saat request OTP.
- `GEMINI_API_KEY` hanya diperlukan jika kamu ingin menggunakan fitur analisis AI.

---

## 🚀 Menjalankan Secara Lokal

1. Buka terminal baru di folder `backend`:

```bash
cd backend
npm run dev
```

2. Buka terminal baru di folder `frontend`:

```bash
cd frontend
npm run dev
```

3. Buka browser ke `http://localhost:5173`

---

## 📦 Build untuk Produksi

### Backend

```bash
cd backend
npm run start
```

### Frontend

```bash
cd frontend
npm run build
```

---

## 🌐 Deploy ke Render

Untuk mendeploy di Render, gunakan `render.yaml` di root repositori. 

- Backend harus diset sebagai Web Service Node.js.
- Frontend bisa diset sebagai Static Site.
- Pastikan environment variable berikut diatur di Render:
  - `JWT_SECRET`
  - `WA_DISABLED=true`
  - `EMAIL_HOST`
  - `EMAIL_PORT`
  - `EMAIL_USER`
  - `EMAIL_PASS`
  - `EMAIL_FROM`
  - `GEMINI_API_KEY` (opsional)
  - `VITE_API_URL` di service frontend ke URL backend Render.

Jika kamu menggunakan Click-to-deploy atau manual deploy di Render, pastikan `frontend` memanggil backend dengan `VITE_API_URL`.

---

## 🔧 Frontend Environment

Jika frontend dideploy terpisah, set env variabel `VITE_API_URL` di hosting frontend kamu ke URL backend, misalnya:

```env
VITE_API_URL=https://finance-backend.onrender.com
```

Jika kamu menjalankan frontend dan backend bersamaan di lokal, frontend akan otomatis mencoba `http://localhost:5000`.

---

## 💡 Email OTP

Backend sekarang menggunakan email untuk mengirim OTP pada registrasi dan login. Jika SMTP belum dikonfigurasi,
backend akan tetap bekerja dalam mode development dengan `DEV_MODE=true` dan mengembalikan `devOTP` ke frontend.

---

## 📌 Catatan Penting

- Proyek ini menggunakan database file sederhana `backend/data.json`.
- Jangan commit file `.env` yang berisi kredensial.
- `backend/.env.example` dan `frontend/.env.example` sudah tersedia untuk referensi.

---

## 🧪 Verifikasi

- Frontend sudah berhasil dibangun dengan `npm run build`.
- Backend dicek dengan `node --check backend/server.js` tanpa error.
