// ===========================================================================
// db.js — In-memory database for GitHub Pages static deployment
// Replaces the Express + SQLite backend with client-side localStorage.
// All data persists in the browser's localStorage.
// ===========================================================================

const STORAGE_KEY = 'warmindo_bekawan_db';

function loadDB() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch { /* ignore */ }
  return null;
}

function saveDB(db) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
}

function createEmptyDB() {
  return {
    nextProductId: 1,
    nextSaleId: 1,
    nextDetailId: 1,
    nextExpenseId: 1,
    products: [],
    sales: [],
    sale_details: [],
    expenses: [],
  };
}

// ---- Deterministic PRNG (same as server/seed.js) ----
function rng(seed) {
  return function () {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const pad = (n) => String(n).padStart(2, '0');
const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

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

function seedDB() {
  const db = createEmptyDB();
  const rand = rng(2026);

  // Insert products
  const prods = PRODUCTS.map(([name, category, price, cost]) => {
    const p = { id: db.nextProductId++, name, category, price, cost };
    db.products.push(p);
    return p;
  });

  const today = new Date();
  for (let i = 59; i >= 0; i--) {
    const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - i);
    const date = iso(d);
    const trxCount = 10 + Math.floor(rand() * 11);

    for (let t = 0; t < trxCount; t++) {
      const lines = new Map();
      const nItems = 1 + Math.floor(rand() * 3);
      for (let k = 0; k < nItems; k++) {
        const p = prods[Math.floor(Math.pow(rand(), 1.6) * prods.length)];
        lines.set(p, (lines.get(p) || 0) + 1 + Math.floor(rand() * 2));
      }
      let total = 0;
      lines.forEach((qty, p) => (total += qty * p.price));

      const saleId = db.nextSaleId++;
      db.sales.push({ id: saleId, date, payment_method: PAYMENTS[Math.floor(rand() * PAYMENTS.length)], total });

      lines.forEach((qty, p) => {
        db.sale_details.push({
          id: db.nextDetailId++,
          sale_id: saleId,
          product_id: p.id,
          product_name: p.name,
          qty,
          price: p.price,
          cost: p.cost,
          subtotal: qty * p.price,
        });
      });
    }

    // Expenses
    if (d.getDate() === 1) db.expenses.push({ id: db.nextExpenseId++, date, category: 'Sewa', description: 'Sewa tempat bulanan', amount: 800000 });
    if (d.getDate() === 5) db.expenses.push({ id: db.nextExpenseId++, date, category: 'Listrik & Air', description: 'Tagihan listrik dan air', amount: 300000 });
    if (d.getDate() === 25) db.expenses.push({ id: db.nextExpenseId++, date, category: 'Gaji', description: 'Gaji karyawan', amount: 1000000 });
    if (i % 6 === 0) db.expenses.push({ id: db.nextExpenseId++, date, category: 'Gas & Bahan Bakar', description: 'Gas LPG 3 kg', amount: 22000 * 2 });
    if (i % 12 === 0) db.expenses.push({ id: db.nextExpenseId++, date, category: 'Perlengkapan', description: 'Plastik, tisu, sabun cuci', amount: 45000 });
  }

  saveDB(db);
  return db;
}

// Initialize: load from localStorage or seed
let _db = loadDB();
if (!_db || !_db.products || _db.products.length === 0) {
  _db = seedDB();
}

function getDB() { return _db; }
function persist() { saveDB(_db); }

export { getDB, persist, seedDB, createEmptyDB, saveDB };

