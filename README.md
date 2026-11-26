# Warmindo Bekawan Financial Dashboard

Aplikasi pencatatan penjualan & laporan keuangan (React + Express + SQLite).

## Cara menjalankan
Prasyarat: Node.js 18+ (disarankan versi LTS).

    npm run setup     # install dependensi root, server, dan client
    npm run dev       # jalankan API (port 4000) dan website (port 5173)

Buka http://localhost:5173

- Saat pertama kali jalan, database `server/data/warmindo.db` dibuat otomatis beserta data dummy 60 hari terakhir.
- Reset ke data dummy awal: `npm run seed`
- Data tersimpan permanen di file `server/data/warmindo.db`.
