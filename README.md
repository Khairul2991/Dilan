# Situs Resmi Dilan

Halaman resmi untuk **Dilan**, aplikasi Dynamic Island untuk Windows 10 dan Windows 11.

Dilan menghadirkan kontrol musik dan lirik otomatis, timer fokus Pomodoro, jadwal salat Kemenag RI, cuaca lokal, catatan, rak berkas, tangkap & rekam layar, serta asisten AI langsung di tepi atas layar Windows Anda. Seluruh fitur **100% gratis**, tanpa akun dan tanpa iklan.

## Tautan Cepat

- **Situs Resmi:** [khairul2991.github.io/Dilan](https://khairul2991.github.io/Dilan/)
- **Unduh versi terbaru (`v1.1.0`):** [GitHub Releases](https://github.com/Khairul2991/Dilan/releases/latest)
- **Semua rilis & catatan pembaruan:** [Daftar Rilis Dilan](https://github.com/Khairul2991/Dilan/releases)
- **Informasi versi & checksum resmi:** [update/latest.json](update/latest.json)

## Isi Halaman Ini

- **Unduhan Langsung & Selalu Terbaru:** tombol unduh utama langsung mengunduh arsip `.zip` versi terbaru Dilan tanpa harus membuka halaman rilis secara manual, dan informasi versi diperbarui otomatis setiap hari mengikuti GitHub Releases.

- **Pratinjau Interaktif:** lihat langsung tampilan asli Dynamic Island Dilan dalam berbagai mode (Tenang, Lirik, Musik, Agents AI, Jadwal Salat, dan Fokus).
- **Ringkasan Fitur & Privasi:** penjelasan lengkap fitur harian Dilan dan bagaimana data Anda tetap tersimpan lokal di komputer.
- **Panduan Pemasangan & Verifikasi:** langkah memasang Dilan di Windows 10/11 (64-bit), panduan saat muncul peringatan Windows SmartScreen, serta checksum SHA-256 resmi untuk memastikan keaslian berkas.
- **Dwibahasa:** tersedia dalam Bahasa Indonesia dan English melalui tombol **ID / EN** di bagian atas halaman.

## Cara Memverifikasi Berkas Unduhan

Setelah mengunduh dan mengekstrak paket rilis Dilan, Anda dapat memastikan keaslian `dilan.exe` dengan membuka PowerShell di folder Dilan lalu menjalankan:

```powershell
Get-FileHash .\dilan.exe -Algorithm SHA256
```

Pastikan hasil hash yang muncul cocok dengan nilai SHA-256 resmi pada halaman [GitHub Releases](https://github.com/Khairul2991/Dilan/releases/latest) atau [update/latest.json](update/latest.json).
