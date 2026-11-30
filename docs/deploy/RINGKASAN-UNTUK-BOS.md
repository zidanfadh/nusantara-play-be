# Ringkasan untuk Bos: memasang pembaruan server Nusantara Legacy

*Satu halaman, tanpa istilah teknis. Panduan lengkap untuk petugas: `RUNBOOK.md` (bahasa Inggris).*

## Keadaan sekarang

Tampilan situs (yang dilihat pengguna) sudah selalu diperbarui lewat Vercel. Tetapi **server di belakangnya**
(yang menyimpan arsip, akun, dan foto) belum diperbarui sejak tim lama, karena **tidak ada yang memegang aksesnya**.
Banyak perbaikan sudah siap tetapi menunggu dipasang: login sendiri tanpa Supabase, email verifikasi dan atur ulang
kata sandi, pengamanan data pribadi, penghapusan file SEPANGKAL yang berisi data pribadi, aturan peninjauan PROT,
poin/XP, dan lainnya.

Persiapannya sudah selesai dan **sudah dicoba penuh di komputer pengembang**: pemasangan, cadangan data, pemulihan
data, dan pembatalan otomatis kalau ada yang gagal.

## Akses yang dibutuhkan, dan untuk apa

| Yang dibutuhkan | Untuk apa |
|---|---|
| **Server**: server lama (103.235.72.203) *atau* sewa VPS baru (Ubuntu 24.04, 2 CPU, 4 GB RAM) | Tempat program server berjalan |
| **Data login database** (kemungkinan di Supabase) | Agar server bisa membaca dan menyimpan data; untuk membuat cadangan |
| **Kunci AWS** khusus untuk satu tempat penyimpanan foto (kami siapkan aturan izin yang sempit) | Unggah dan hapus foto/dokumen PROT |
| **Pengaturan domain (DNS)** nusantaralegacy.org | Mengarahkan alamat server; memperbaiki peringatan keamanan di `www.` |
| **Layanan pengirim email** (alamat pengirim `no-reply@nusantaralegacy.org`) | Email verifikasi dan atur ulang kata sandi |
| **Akses proyek Vercel** | Menyalakan fitur baru di tampilan situs |

## Apa yang terjadi pada hari pemasangan (sekitar 3–4 jam, pagi hari kerja)

1. **Cadangan data lengkap dibuat lebih dulu**, sebelum apa pun diubah, dan disalin ke luar server.
2. Program server baru dipasang. Sebelum menyala, sistem memeriksa sendiri apakah struktur database sesuai; kalau
   tidak sesuai, pemasangan **berhenti sendiri** tanpa mengubah apa pun.
3. Database ditambah tabel baru (hanya *menambah*, tidak menghapus atau mengubah data lama).
4. Server baru dinyalakan dan diperiksa otomatis. **Kalau pemeriksaan gagal, sistem kembali sendiri ke versi
   sebelumnya** dalam beberapa detik.
5. Setelah itu: file SEPANGKAL dihapus permanen, aturan peninjauan PROT dinyalakan, cadangan harian dijadwalkan.
6. Kalau memakai VPS baru: alamat server dipindah (bisa dibatalkan dalam 5 menit).

**Login baru dinyalakan di hari lain** (paling cepat 2 hari kemudian), setelah email terbukti sampai ke kotak masuk.

## Apa yang dirasakan pengguna

- Hari pemasangan: hampir tidak terasa (paling lama beberapa detik saat server berganti).
- Hari login baru: pengguna lama perlu **mengatur kata sandi baru satu kali lewat email** ("Lupa kata sandi").
  Kami menyiapkan **draf email pengumuman** (di `RUNBOOK.md`, bagian C.8) untuk **Bapak/Ibu setujui**; email itu
  belum dikirim dan tidak akan dikirim tanpa persetujuan.
- Pengguna yang sedang masuk tetap bisa memakai situs selama masa peralihan 2 minggu.

## Risiko dan cara membatalkan

| Risiko | Pengaman |
|---|---|
| Data rusak atau hilang | Cadangan sebelum setiap langkah; pemulihan sudah diuji dan jumlah data dicocokkan per tabel |
| Server baru tidak mau jalan | Kembali otomatis ke versi sebelumnya (sudah diuji) |
| Struktur database ternyata berbeda dari dugaan | Pemeriksaan otomatis menghentikan pemasangan sebelum ada perubahan |
| Login baru bermasalah | Satu pengaturan di Vercel dikembalikan, situs kembali ke login lama, data tidak berubah |
| Email masuk ke spam / tidak terkirim | Diuji ke kotak masuk sungguhan sebelum login baru dinyalakan |
| Pindah ke VPS baru bermasalah | Alamat dikembalikan ke server lama dalam 5 menit |

**Yang kami perlukan dari Bapak/Ibu:** keputusan server lama atau VPS baru, pemberian akses di tabel atas, pilihan
layanan email, persetujuan teks email pengumuman dan tanggalnya, serta satu nama penanggung jawab untuk tiap akses.
