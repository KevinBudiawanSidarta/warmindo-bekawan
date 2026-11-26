const express = require('express');
const cors = require('cors');
const db = require('./db');
require('./seed').seedIfEmpty(db);

const app = express();
app.use(cors());
app.use(express.json());

const PAYMENTS = ['Tunai', 'QRIS', 'Transfer'];
const isDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s || '');
const fail = (res, msg, code = 400) => res.status(code).json({ error: msg });
const num = (v) => Number(v);

// ---------- PRODUK ----------
function checkProduct(b) {
  if (!b.name || !String(b.name).trim()) return 'Nama produk wajib diisi';
  if (!b.category || !String(b.category).trim()) return 'Kategori wajib diisi';
  if (!Number.isFinite(num(b.price)) || num(b.price) < 0) return 'Harga jual tidak valid';
  if (!Number.isFinite(num(b.cost)) || num(b.cost) < 0) return 'Biaya modal tidak valid';
  return null;
}

app.get('/api/products', (req, res) => {
  res.json(db.prepare('SELECT * FROM products ORDER BY category, name').all());
});

app.post('/api/products', (req, res) => {
  const err = checkProduct(req.body);
  if (err) return fail(res, err);
  const { name, category, price, cost } = req.body;
  const r = db
    .prepare('INSERT INTO products (name, category, price, cost) VALUES (?,?,?,?)')
    .run(String(name).trim(), String(category).trim(), Math.round(num(price)), Math.round(num(cost)));
  res.status(201).json(db.prepare('SELECT * FROM products WHERE id=?').get(r.lastInsertRowid));
});

app.put('/api/products/:id', (req, res) => {
  const err = checkProduct(req.body);
  if (err) return fail(res, err);
  const { name, category, price, cost } = req.body;
  const r = db
    .prepare('UPDATE products SET name=?, category=?, price=?, cost=? WHERE id=?')
    .run(String(name).trim(), String(category).trim(), Math.round(num(price)), Math.round(num(cost)), req.params.id);
  if (!r.changes) return fail(res, 'Produk tidak ditemukan', 404);
  res.json(db.prepare('SELECT * FROM products WHERE id=?').get(req.params.id));
});

app.delete('/api/products/:id', (req, res) => {
  // detail transaksi lama tetap aman: nama, harga, dan modal sudah tersimpan di sale_details
  const r = db.prepare('DELETE FROM products WHERE id=?').run(req.params.id);
  if (!r.changes) return fail(res, 'Produk tidak ditemukan', 404);
  res.json({ ok: true });
});

// ---------- PENJUALAN ----------
app.get('/api/sales', (req, res) => {
  const sales = db.prepare('SELECT * FROM sales ORDER BY date DESC, id DESC LIMIT 100').all();
  const getItems = db.prepare('SELECT product_name, qty, price, subtotal FROM sale_details WHERE sale_id=?');
  res.json(sales.map((s) => ({ ...s, items: getItems.all(s.id) })));
});

app.post('/api/sales', (req, res) => {
  const { date, payment_method, items } = req.body;
  if (!isDate(date)) return fail(res, 'Tanggal tidak valid');
  if (!PAYMENTS.includes(payment_method)) return fail(res, 'Metode pembayaran tidak valid');
  if (!Array.isArray(items) || items.length === 0) return fail(res, 'Pilih minimal satu produk');

  const getP = db.prepare('SELECT * FROM products WHERE id=?');
  const lines = [];
  for (const it of items) {
    const p = getP.get(it.product_id);
    const qty = num(it.qty);
    if (!p) return fail(res, 'Produk tidak ditemukan');
    if (!Number.isInteger(qty) || qty < 1) return fail(res, 'Jumlah harus bilangan bulat minimal 1');
    // harga & modal diambil dari database (bukan dari klien), lalu disimpan sebagai snapshot
    lines.push({ p, qty, subtotal: qty * p.price });
  }
  const total = lines.reduce((a, l) => a + l.subtotal, 0);

  const save = db.transaction(() => {
    const saleId = db.prepare('INSERT INTO sales (date, payment_method, total) VALUES (?,?,?)').run(date, payment_method, total)
      .lastInsertRowid;
    const insD = db.prepare(
      'INSERT INTO sale_details (sale_id, product_id, product_name, qty, price, cost, subtotal) VALUES (?,?,?,?,?,?,?)'
    );
    lines.forEach((l) => insD.run(saleId, l.p.id, l.p.name, l.qty, l.p.price, l.p.cost, l.subtotal));
    return saleId;
  });
  res.status(201).json({ id: save(), total });
});

app.delete('/api/sales/:id', (req, res) => {
  const r = db.prepare('DELETE FROM sales WHERE id=?').run(req.params.id); // detail ikut terhapus (CASCADE)
  if (!r.changes) return fail(res, 'Transaksi tidak ditemukan', 404);
  res.json({ ok: true });
});

// ---------- PENGELUARAN ----------
app.get('/api/expenses', (req, res) => {
  res.json(db.prepare('SELECT * FROM expenses ORDER BY date DESC, id DESC LIMIT 200').all());
});

app.post('/api/expenses', (req, res) => {
  const { date, category, description, amount } = req.body;
  if (!isDate(date)) return fail(res, 'Tanggal tidak valid');
  if (!category || !String(category).trim()) return fail(res, 'Kategori wajib diisi');
  if (!Number.isFinite(num(amount)) || num(amount) <= 0) return fail(res, 'Nominal harus lebih dari 0');
  const r = db
    .prepare('INSERT INTO expenses (date, category, description, amount) VALUES (?,?,?,?)')
    .run(date, String(category).trim(), String(description || '').trim(), Math.round(num(amount)));
  res.status(201).json(db.prepare('SELECT * FROM expenses WHERE id=?').get(r.lastInsertRowid));
});

app.delete('/api/expenses/:id', (req, res) => {
  const r = db.prepare('DELETE FROM expenses WHERE id=?').run(req.params.id);
  if (!r.changes) return fail(res, 'Pengeluaran tidak ditemukan', 404);
  res.json({ ok: true });
});

// ---------- DASHBOARD & LAPORAN ----------
function summary(from, to) {
  const s = db.prepare('SELECT COALESCE(SUM(total),0) total, COUNT(*) count FROM sales WHERE date BETWEEN ? AND ?').get(from, to);
  // HPP = SUM(modal snapshot x qty). Dihitung hanya sekali dari sale_details.
  const h = db
    .prepare(
      `SELECT COALESCE(SUM(d.qty * d.cost),0) v FROM sale_details d
       JOIN sales s ON s.id = d.sale_id WHERE s.date BETWEEN ? AND ?`
    )
    .get(from, to);
  const e = db.prepare('SELECT COALESCE(SUM(amount),0) v FROM expenses WHERE date BETWEEN ? AND ?').get(from, to);
  const grossProfit = s.total - h.v;
  return {
    totalSales: s.total,
    transactions: s.count,
    cogs: h.v,
    grossProfit,
    expenses: e.v,
    netProfit: grossProfit - e.v,
  };
}

function series(from, to) {
  const rows = db.prepare('SELECT date, SUM(total) total FROM sales WHERE date BETWEEN ? AND ? GROUP BY date').all(from, to);
  const map = Object.fromEntries(rows.map((r) => [r.date, r.total]));
  const out = [];
  for (let d = new Date(from + 'T00:00:00Z'), end = new Date(to + 'T00:00:00Z'); d <= end; d.setUTCDate(d.getUTCDate() + 1)) {
    const key = d.toISOString().slice(0, 10);
    out.push({ date: key, total: map[key] || 0 });
  }
  return out;
}

function summaryDates(dates) {
  if (!dates || dates.length === 0) {
    return { totalSales: 0, transactions: 0, cogs: 0, grossProfit: 0, expenses: 0, netProfit: 0 };
  }
  const q = dates.map(() => '?').join(',');
  const s = db.prepare(`SELECT COALESCE(SUM(total),0) total, COUNT(*) count FROM sales WHERE date IN (${q})`).get(...dates);
  const h = db
    .prepare(
      `SELECT COALESCE(SUM(d.qty * d.cost),0) v FROM sale_details d
       JOIN sales s ON s.id = d.sale_id WHERE s.date IN (${q})`
    )
    .get(...dates);
  const e = db.prepare(`SELECT COALESCE(SUM(amount),0) v FROM expenses WHERE date IN (${q})`).get(...dates);
  const grossProfit = s.total - h.v;
  return {
    totalSales: s.total,
    transactions: s.count,
    cogs: h.v,
    grossProfit,
    expenses: e.v,
    netProfit: grossProfit - e.v,
  };
}

function seriesDates(dates) {
  if (!dates || dates.length === 0) return [];
  const q = dates.map(() => '?').join(',');
  const rows = db.prepare(`SELECT date, SUM(total) total FROM sales WHERE date IN (${q}) GROUP BY date`).all(...dates);
  const map = Object.fromEntries(rows.map((r) => [r.date, r.total]));
  return dates.map((d) => ({ date: d, total: map[d] || 0 }));
}

function shiftMonth(iso, offset = -1) {
  const [y, m, d] = iso.split('-').map(Number);
  let targetYear = y;
  let targetMonth = m + offset;
  while (targetMonth < 1) {
    targetMonth += 12;
    targetYear--;
  }
  while (targetMonth > 12) {
    targetMonth -= 12;
    targetYear++;
  }
  const maxDay = new Date(targetYear, targetMonth, 0).getDate();
  const day = Math.min(d, maxDay);
  return `${targetYear}-${String(targetMonth).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

app.get('/api/dashboard', (req, res) => {
  const { from, to, dates: datesParam } = req.query;

  // Filter berdasarkan kumpulan tanggal (Multi-Select Dates)
  if (datesParam !== undefined) {
    const rawDates = String(datesParam || '')
      .split(',')
      .map((s) => s.trim())
      .filter(isDate);
    const dates = [...new Set(rawDates)].sort();

    if (dates.length === 0) {
      return res.json({
        summary: { totalSales: 0, transactions: 0, cogs: 0, grossProfit: 0, expenses: 0, netProfit: 0 },
        series: [],
        topProducts: [],
        expenseByCategory: [],
        paymentBreakdown: [],
        dayCount: 0,
        prevSummary: null,
        topCogs: [],
        selectedDates: [],
      });
    }

    const q = dates.map(() => '?').join(',');
    const topProducts = db
      .prepare(
        `SELECT d.product_name name, SUM(d.qty) qty, SUM(d.subtotal) revenue FROM sale_details d
         JOIN sales s ON s.id = d.sale_id WHERE s.date IN (${q})
         GROUP BY d.product_name ORDER BY qty DESC LIMIT 5`
      )
      .all(...dates);

    const expenseByCategory = db
      .prepare(`SELECT category, SUM(amount) total FROM expenses WHERE date IN (${q}) GROUP BY category ORDER BY total DESC`)
      .all(...dates);

    const paymentBreakdown = db
      .prepare(`SELECT payment_method method, COUNT(*) count, SUM(total) total FROM sales WHERE date IN (${q}) GROUP BY payment_method ORDER BY total DESC`)
      .all(...dates);

    const topCogs = db
      .prepare(
        `SELECT d.product_name name, SUM(d.qty * d.cost) cogs, SUM(d.qty) qty FROM sale_details d
         JOIN sales s ON s.id = d.sale_id WHERE s.date IN (${q})
         GROUP BY d.product_name ORDER BY cogs DESC LIMIT 5`
      )
      .all(...dates);

    const prevDates = dates.map((d) => shiftMonth(d, -1));
    const prevSummary = summaryDates(prevDates);

    return res.json({
      summary: summaryDates(dates),
      series: seriesDates(dates),
      topProducts,
      expenseByCategory,
      paymentBreakdown,
      dayCount: dates.length,
      prevSummary,
      topCogs,
      selectedDates: dates,
    });
  }

  // Filter berdasarkan rentang tanggal dari/sampai
  if (!isDate(from) || !isDate(to)) return fail(res, 'Parameter from/to tidak valid');
  const chartFrom = isDate(req.query.chartFrom) ? req.query.chartFrom : from;
  const chartTo = isDate(req.query.chartTo) ? req.query.chartTo : to;

  const topProducts = db
    .prepare(
      `SELECT d.product_name name, SUM(d.qty) qty, SUM(d.subtotal) revenue FROM sale_details d
       JOIN sales s ON s.id = d.sale_id WHERE s.date BETWEEN ? AND ?
       GROUP BY d.product_name ORDER BY qty DESC LIMIT 5`
    )
    .all(from, to);
  const expenseByCategory = db
    .prepare('SELECT category, SUM(amount) total FROM expenses WHERE date BETWEEN ? AND ? GROUP BY category ORDER BY total DESC')
    .all(from, to);

  // --- Data tambahan untuk enhanced dashboard cards ---
  const paymentBreakdown = db
    .prepare('SELECT payment_method method, COUNT(*) count, SUM(total) total FROM sales WHERE date BETWEEN ? AND ? GROUP BY payment_method ORDER BY total DESC')
    .all(from, to);

  // Hitung jumlah hari aktif dalam rentang saat ini
  const startD = new Date(from + 'T00:00:00Z');
  const endD = new Date(to + 'T00:00:00Z');
  const dayCount = Math.max(1, Math.round((endD - startD) / 86400000) + 1);

  // Penentuan periode sebelumnya:
  // 1. Jika mode 1 bulan kalender penuh (cth: 2026-10-01 s/d 2026-10-31), ambil tepat 1 bulan kalender sebelumnya (2026-09-01 s/d 2026-09-30).
  // 2. Jika harian atau rentang custom lainnya, mundur sejumlah hari yang sama.
  const [y1, m1, d1] = from.split('-').map(Number);
  const [y2, m2, d2] = to.split('-').map(Number);
  const isFullMonth = y1 === y2 && m1 === m2 && d1 === 1 && d2 === new Date(y2, m2, 0).getDate();

  let prevFrom, prevTo;
  if (isFullMonth) {
    const prevYear = m1 === 1 ? y1 - 1 : y1;
    const prevMonth = m1 === 1 ? 12 : m1 - 1;
    const pad = (n) => String(n).padStart(2, '0');
    const lastDay = new Date(prevYear, prevMonth, 0).getDate();
    prevFrom = `${prevYear}-${pad(prevMonth)}-01`;
    prevTo = `${prevYear}-${pad(prevMonth)}-${pad(lastDay)}`;
  } else {
    const pEnd = new Date(startD);
    pEnd.setUTCDate(pEnd.getUTCDate() - 1);
    const pStart = new Date(pEnd);
    pStart.setUTCDate(pStart.getUTCDate() - dayCount + 1);
    prevFrom = pStart.toISOString().slice(0, 10);
    prevTo = pEnd.toISOString().slice(0, 10);
  }

  const prevSummary = summary(prevFrom, prevTo);

  // Produk dengan kontribusi HPP terbesar
  const topCogs = db
    .prepare(
      `SELECT d.product_name name, SUM(d.qty * d.cost) cogs, SUM(d.qty) qty FROM sale_details d
       JOIN sales s ON s.id = d.sale_id WHERE s.date BETWEEN ? AND ?
       GROUP BY d.product_name ORDER BY cogs DESC LIMIT 5`
    )
    .all(from, to);

  res.json({ summary: summary(from, to), series: series(chartFrom, chartTo), topProducts, expenseByCategory, paymentBreakdown, dayCount, prevSummary, topCogs });
});

const PORT = 4000;
app.listen(PORT, () => console.log(`API Warmindo Bekawan berjalan di http://localhost:${PORT}`));
