# Kantor AI — bisa diinstall di Android, orang lain bisa masuk & bekerja

Aplikasi web publik (PWA) untuk kantor bersama:
- Pemilik membuat kantor + kode undangan.
- Orang lain membuka tautan yang sama, masuk dengan **nama + kode undangan**,
  lalu ikut bekerja: papan tugas bersama (Baru / Dikerjakan / Selesai),
  memberi arahan ke 5 AI Agent, melihat daftar anggota, dan monitoring aktivitas.
- **Bisa diinstall di Android**: buka tautan di Chrome → menu ⋮ →
  **Install app / Tambahkan ke layar utama**. Muncul ikon Kantor AI seperti aplikasi biasa.
- Data tersimpan persisten di server (file JSON di folder `DATA_DIR`).

Catatan jujur: AI Agent di aplikasi ini memakai **template cerdas lokal di server**,
tanpa API AI eksternal dan tanpa biaya. Hasilnya draf awal (caption, kerangka naskah,
surat, promo, ringkasan riset, rencana kerja) yang siap dipoles manusia.

## Teknologi
Node.js murni, tanpa dependensi (tidak perlu `npm install`). Kata sandi di-hash
scrypt, sesi cookie HttpOnly, kode undangan sekali pakai.

## Jalankan lokal
```bash
node server.js
# buka http://localhost:3000
```

## Deploy gratis tanpa kartu — Railway (disarankan)
1. Unggah folder ini ke GitHub sebagai repo baru, mis. `kantor-ai`
   (atau deploy dari zip/folder ini bila Railway menawarkan upload).
2. Masuk https://railway.app dengan akun GitHub yang sama seperti Kantor Bersama.
3. **New Project → Deploy from GitHub repo → kantor-ai**.
   Railway menjalankan `npm start` (`node server.js`) otomatis.
4. Tambahkan **Volume** ke service, mount path `/data`.
5. Service → **Variables**: isi `DATA_DIR=/data` dan `NODE_ENV=production`.
   (`PORT` diisi otomatis Railway, jangan diisi manual.)
6. Service → **Settings → Networking → Generate Domain** → dapat tautan publik
   `https://kantor-ai-....up.railway.app`. Tautan inilah yang dibagikan.
7. Buka tautan itu → **Buat Kantor** (nama kantor, nama pemilik, kata sandi).
8. Menu **Anggota & Undangan → Buat Kode Undangan** → salin pesan undangan →
   kirim lewat WhatsApp/chat ke orang yang mau diajak bekerja.

Penting: buat layanan/proyek **baru** untuk Kantor AI ini. Jangan menimpa
layanan Kantor Bersama yang sudah live.

Catatan paket gratis Railway: kredit pemakaian bulanan terbatas dan layanan
tidur saat idle (akses pertama bisa lambat beberapa detik). Pantau menu Usage.

## Variabel lingkungan
| Variabel | Arti |
|---|---|
| `PORT` | Port server (hosting mengisi otomatis; lokal 3000) |
| `DATA_DIR` | Folder database JSON (di Railway: `/data` volume) |
| `NODE_ENV` | `production` di hosting agar cookie Secure |

## Struktur
```
server.js                    Server + API + AI Agent template lokal
public/index.html            Tampilan aplikasi
public/manifest.webmanifest  PWA installable Android
public/sw.js                 Service worker
public/icons/                Ikon 192 & 512
```
