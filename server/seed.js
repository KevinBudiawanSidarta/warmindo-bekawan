
// supaya dashboard langsung terisi saat pertama dijalankan.
function rng(seed) {
  return function () {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const iso = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

const PRODUCTS = [
  ['Indomie Goreng Telur', 'Makanan', 12000, 6500],
  ['Indomie Kuah Soto', 'Makanan', 10000, 5500],
  ['Indomie Rebus Telur Kornet', 'Makanan', 15000, 8500],
  ['Nasi Telur', 'Makanan', 12000, 6000],
  ['Nasi Goreng Warmindo', 'Makanan', 15000, 8000],
  ['Roti Bakar Coklat Keju', 'Camilan', 13000, 6500],
  ['Pisang Goreng (3 pcs)', 'Camilan', 8000, 3500],
  ['Es Teh Manis', 'Minuman', 4000, 1200],
  ['Kopi Hitam', 'Minuman', 5000, 1500],
  ['Kopi Susu', 'Minuman', 7000, 2800],
  ['Susu Jahe', 'Minuman', 7000, 2500],
  ['Es Jeruk', 'Minuman', 6000, 2000],
];
const PAYMENTS = ['Tunai', 'Tunai', 'Tunai', 'QRIS', 'Transfer'];

function seed(db) {
  const rand = rng(2026);
  const insP = db.prepare('INSERT INTO products (name, category, price, cost) VALUES (?,?,?,?)');
  const insS = db.prepare('INSERT INTO sales (date, payment_method, total) VALUES (?,?,?)');
  const insD = db.prepare(
    'INSERT INTO sale_details (sale_id, product_id, product_name, qty, price, cost, subtotal) VALUES (?,?,?,?,?,?,?)'
  );
  const insE = db.prepare('INSERT INTO expenses (date, category, description, amount) VALUES (?,?,?,?)');

  db.transaction(() => {
    const prods = PRODUCTS.map((p) => ({ id: insP.run(...p).lastInsertRowid, name: p[0], price: p[2], cost: p[3] }));
    const today = new Date();

    for (let i = 59; i >= 0; i--) {
      const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - i);
      const date = iso(d);
      const trxCount = 10 + Math.floor(rand() * 11);

      for (let t = 0; t < trxCount; t++) {
        const lines = new Map();
        const nItems = 1 + Math.floor(rand() * 3);
        for (let k = 0; k < nItems; k++) {
          const p = prods[Math.floor(Math.pow(rand(), 1.6) * prods.length)]; // produk awal lebih laris
          lines.set(p, (lines.get(p) || 0) + 1 + Math.floor(rand() * 2));
        }
        let total = 0;
        lines.forEach((qty, p) => (total += qty * p.price));
        const saleId = insS.run(date, PAYMENTS[Math.floor(rand() * PAYMENTS.length)], total).lastInsertRowid;
        lines.forEach((qty, p) => insD.run(saleId, p.id, p.name, qty, p.price, p.cost, qty * p.price));
      }

      // pengeluaran operasional (bahan baku TIDAK dicatat di sini karena sudah masuk HPP)
      if (d.getDate() === 1) insE.run(date, 'Sewa', 'Sewa tempat bulanan', 800000);
      if (d.getDate() === 5) insE.run(date, 'Listrik & Air', 'Tagihan listrik dan air', 300000);
      if (d.getDate() === 25) insE.run(date, 'Gaji', 'Gaji karyawan', 1000000);
      if (i % 6 === 0) insE.run(date, 'Gas & Bahan Bakar', 'Gas LPG 3 kg', 22000 * 2);
      if (i % 12 === 0) insE.run(date, 'Perlengkapan', 'Plastik, tisu, sabun cuci', 45000);
    }
  })();
}

function seedIfEmpty(db) {
  if (db.prepare('SELECT COUNT(*) c FROM products').get().c === 0) {
    seed(db);
    console.log('Data dummy berhasil dibuat.');
  }
}

module.exports = { seed, seedIfEmpty };

// `npm run seed` -> reset semua data lalu isi ulang dengan data dummy
if (require.main === module) {
  const db = require('./db');
  db.exec(`DELETE FROM sale_details; DELETE FROM sales; DELETE FROM expenses; DELETE FROM products;
           DELETE FROM sqlite_sequence;`);
  seed(db);
  console.log('Database di-reset dan diisi ulang dengan data dummy.');
}
