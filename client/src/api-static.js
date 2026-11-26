// ===========================================================================
// api-static.js — Client-side API that replaces the Express server
// All operations run in-memory + localStorage (no backend needed)
// ===========================================================================

import { getDB, persist } from './db.js';

const PAYMENTS = ['Tunai', 'QRIS', 'Transfer'];
const isDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s || '');

class ApiError extends Error {
  constructor(msg) { super(msg); this.name = 'ApiError'; }
}

// ---------- PRODUCTS ----------
function getProducts() {
  const db = getDB();
  return [...db.products].sort((a, b) => a.category.localeCompare(b.category) || a.name.localeCompare(b.name));
}

function addProduct(body) {
  const db = getDB();
  if (!body.name || !String(body.name).trim()) throw new ApiError('Nama produk wajib diisi');
  if (!body.category || !String(body.category).trim()) throw new ApiError('Kategori wajib diisi');
  if (!Number.isFinite(Number(body.price)) || Number(body.price) < 0) throw new ApiError('Harga jual tidak valid');
  if (!Number.isFinite(Number(body.cost)) || Number(body.cost) < 0) throw new ApiError('Biaya modal tidak valid');

  const p = {
    id: db.nextProductId++,
    name: String(body.name).trim(),
    category: String(body.category).trim(),
    price: Math.round(Number(body.price)),
    cost: Math.round(Number(body.cost)),
  };
  db.products.push(p);
  persist();
  return p;
}

function updateProduct(id, body) {
  const db = getDB();
  if (!body.name || !String(body.name).trim()) throw new ApiError('Nama produk wajib diisi');
  if (!body.category || !String(body.category).trim()) throw new ApiError('Kategori wajib diisi');
  if (!Number.isFinite(Number(body.price)) || Number(body.price) < 0) throw new ApiError('Harga jual tidak valid');
  if (!Number.isFinite(Number(body.cost)) || Number(body.cost) < 0) throw new ApiError('Biaya modal tidak valid');

  const idx = db.products.findIndex((p) => p.id === Number(id));
  if (idx === -1) throw new ApiError('Produk tidak ditemukan');

  db.products[idx] = {
    ...db.products[idx],
    name: String(body.name).trim(),
    category: String(body.category).trim(),
    price: Math.round(Number(body.price)),
    cost: Math.round(Number(body.cost)),
  };
  persist();
  return db.products[idx];
}

function deleteProduct(id) {
  const db = getDB();
  const idx = db.products.findIndex((p) => p.id === Number(id));
  if (idx === -1) throw new ApiError('Produk tidak ditemukan');
  db.products.splice(idx, 1);
  persist();
  return { ok: true };
}

// ---------- SALES ----------
function getSales() {
  const db = getDB();
  const sales = [...db.sales].sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id).slice(0, 100);
  return sales.map((s) => ({
    ...s,
    items: db.sale_details.filter((d) => d.sale_id === s.id).map(({ product_name, qty, price, subtotal }) => ({ product_name, qty, price, subtotal })),
  }));
}

function addSale(body) {
  const db = getDB();
  const { date, payment_method, items } = body;
  if (!isDate(date)) throw new ApiError('Tanggal tidak valid');
  if (!PAYMENTS.includes(payment_method)) throw new ApiError('Metode pembayaran tidak valid');
  if (!Array.isArray(items) || items.length === 0) throw new ApiError('Pilih minimal satu produk');

  const lines = [];
  for (const it of items) {
    const p = db.products.find((pr) => pr.id === Number(it.product_id));
    const qty = Number(it.qty);
    if (!p) throw new ApiError('Produk tidak ditemukan');
    if (!Number.isInteger(qty) || qty < 1) throw new ApiError('Jumlah harus bilangan bulat minimal 1');
    lines.push({ p, qty, subtotal: qty * p.price });
  }
  const total = lines.reduce((a, l) => a + l.subtotal, 0);

  const saleId = db.nextSaleId++;
  db.sales.push({ id: saleId, date, payment_method, total });
  lines.forEach((l) => {
    db.sale_details.push({
      id: db.nextDetailId++,
      sale_id: saleId,
      product_id: l.p.id,
      product_name: l.p.name,
      qty: l.qty,
      price: l.p.price,
      cost: l.p.cost,
      subtotal: l.subtotal,
    });
  });

  persist();
  return { id: saleId, total };
}

function deleteSale(id) {
  const db = getDB();
  const idx = db.sales.findIndex((s) => s.id === Number(id));
  if (idx === -1) throw new ApiError('Transaksi tidak ditemukan');
  db.sales.splice(idx, 1);
  db.sale_details = db.sale_details.filter((d) => d.sale_id !== Number(id));
  persist();
  return { ok: true };
}

// ---------- EXPENSES ----------
function getExpenses() {
  const db = getDB();
  return [...db.expenses].sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id).slice(0, 200);
}

function addExpense(body) {
  const db = getDB();
  const { date, category, description, amount } = body;
  if (!isDate(date)) throw new ApiError('Tanggal tidak valid');
  if (!category || !String(category).trim()) throw new ApiError('Kategori wajib diisi');
  if (!Number.isFinite(Number(amount)) || Number(amount) <= 0) throw new ApiError('Nominal harus lebih dari 0');

  const exp = {
    id: db.nextExpenseId++,
    date,
    category: String(category).trim(),
    description: String(description || '').trim(),
    amount: Math.round(Number(amount)),
  };
  db.expenses.push(exp);
  persist();
  return exp;
}

function deleteExpense(id) {
  const db = getDB();
  const idx = db.expenses.findIndex((e) => e.id === Number(id));
  if (idx === -1) throw new ApiError('Pengeluaran tidak ditemukan');
  db.expenses.splice(idx, 1);
  persist();
  return { ok: true };
}

// ---------- DASHBOARD ----------
function shiftMonth(isoStr, offset = -1) {
  const [y, m, d] = isoStr.split('-').map(Number);
  let targetYear = y;
  let targetMonth = m + offset;
  while (targetMonth < 1) { targetMonth += 12; targetYear--; }
  while (targetMonth > 12) { targetMonth -= 12; targetYear++; }
  const maxDay = new Date(targetYear, targetMonth, 0).getDate();
  const day = Math.min(d, maxDay);
  return `${targetYear}-${String(targetMonth).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function summaryRange(from, to) {
  const db = getDB();
  const salesInRange = db.sales.filter((s) => s.date >= from && s.date <= to);
  const saleIds = new Set(salesInRange.map((s) => s.id));
  const detailsInRange = db.sale_details.filter((d) => saleIds.has(d.sale_id));
  const expensesInRange = db.expenses.filter((e) => e.date >= from && e.date <= to);

  const totalSales = salesInRange.reduce((a, s) => a + s.total, 0);
  const transactions = salesInRange.length;
  const cogs = detailsInRange.reduce((a, d) => a + d.qty * d.cost, 0);
  const expenses = expensesInRange.reduce((a, e) => a + e.amount, 0);
  const grossProfit = totalSales - cogs;

  return { totalSales, transactions, cogs, grossProfit, expenses, netProfit: grossProfit - expenses };
}

function summaryDates(dates) {
  if (!dates || dates.length === 0) {
    return { totalSales: 0, transactions: 0, cogs: 0, grossProfit: 0, expenses: 0, netProfit: 0 };
  }
  const dateSet = new Set(dates);
  const db = getDB();
  const salesIn = db.sales.filter((s) => dateSet.has(s.date));
  const saleIds = new Set(salesIn.map((s) => s.id));
  const detailsIn = db.sale_details.filter((d) => saleIds.has(d.sale_id));
  const expensesIn = db.expenses.filter((e) => dateSet.has(e.date));

  const totalSales = salesIn.reduce((a, s) => a + s.total, 0);
  const transactions = salesIn.length;
  const cogs = detailsIn.reduce((a, d) => a + d.qty * d.cost, 0);
  const expenses = expensesIn.reduce((a, e) => a + e.amount, 0);
  const grossProfit = totalSales - cogs;

  return { totalSales, transactions, cogs, grossProfit, expenses, netProfit: grossProfit - expenses };
}

function seriesRange(from, to) {
  const db = getDB();
  const salesIn = db.sales.filter((s) => s.date >= from && s.date <= to);
  const map = {};
  salesIn.forEach((s) => { map[s.date] = (map[s.date] || 0) + s.total; });

  const out = [];
  for (let d = new Date(from + 'T00:00:00Z'), end = new Date(to + 'T00:00:00Z'); d <= end; d.setUTCDate(d.getUTCDate() + 1)) {
    const key = d.toISOString().slice(0, 10);
    out.push({ date: key, total: map[key] || 0 });
  }
  return out;
}

function seriesDates(dates) {
  if (!dates || dates.length === 0) return [];
  const dateSet = new Set(dates);
  const db = getDB();
  const salesIn = db.sales.filter((s) => dateSet.has(s.date));
  const map = {};
  salesIn.forEach((s) => { map[s.date] = (map[s.date] || 0) + s.total; });
  return dates.map((d) => ({ date: d, total: map[d] || 0 }));
}

function getDashboard(query) {
  const db = getDB();
  const { from, to, dates: datesParam, chartFrom, chartTo } = query;

  // Multi-select dates mode
  if (datesParam !== undefined) {
    const rawDates = String(datesParam || '').split(',').map((s) => s.trim()).filter(isDate);
    const dates = [...new Set(rawDates)].sort();

    if (dates.length === 0) {
      return {
        summary: { totalSales: 0, transactions: 0, cogs: 0, grossProfit: 0, expenses: 0, netProfit: 0 },
        series: [], topProducts: [], expenseByCategory: [], paymentBreakdown: [],
        dayCount: 0, prevSummary: null, topCogs: [], selectedDates: [],
      };
    }

    const dateSet = new Set(dates);
    const salesIn = db.sales.filter((s) => dateSet.has(s.date));
    const saleIds = new Set(salesIn.map((s) => s.id));
    const detailsIn = db.sale_details.filter((d) => saleIds.has(d.sale_id));
    const expensesIn = db.expenses.filter((e) => dateSet.has(e.date));

    // Top products
    const prodMap = {};
    detailsIn.forEach((d) => {
      if (!prodMap[d.product_name]) prodMap[d.product_name] = { name: d.product_name, qty: 0, revenue: 0 };
      prodMap[d.product_name].qty += d.qty;
      prodMap[d.product_name].revenue += d.subtotal;
    });
    const topProducts = Object.values(prodMap).sort((a, b) => b.qty - a.qty).slice(0, 5);

    // Expense by category
    const expMap = {};
    expensesIn.forEach((e) => { expMap[e.category] = (expMap[e.category] || 0) + e.amount; });
    const expenseByCategory = Object.entries(expMap).map(([category, total]) => ({ category, total })).sort((a, b) => b.total - a.total);

    // Payment breakdown
    const payMap = {};
    salesIn.forEach((s) => {
      if (!payMap[s.payment_method]) payMap[s.payment_method] = { method: s.payment_method, count: 0, total: 0 };
      payMap[s.payment_method].count++;
      payMap[s.payment_method].total += s.total;
    });
    const paymentBreakdown = Object.values(payMap).sort((a, b) => b.total - a.total);

    // Top COGS
    const cogsMap = {};
    detailsIn.forEach((d) => {
      if (!cogsMap[d.product_name]) cogsMap[d.product_name] = { name: d.product_name, cogs: 0, qty: 0 };
      cogsMap[d.product_name].cogs += d.qty * d.cost;
      cogsMap[d.product_name].qty += d.qty;
    });
    const topCogs = Object.values(cogsMap).sort((a, b) => b.cogs - a.cogs).slice(0, 5);

    const prevDates = dates.map((d) => shiftMonth(d, -1));
    const prevSummary = summaryDates(prevDates);

    return {
      summary: summaryDates(dates),
      series: seriesDates(dates),
      topProducts, expenseByCategory, paymentBreakdown,
      dayCount: dates.length, prevSummary, topCogs,
      selectedDates: dates,
    };
  }

  // Range mode
  if (!isDate(from) || !isDate(to)) throw new ApiError('Parameter from/to tidak valid');
  const cFrom = isDate(chartFrom) ? chartFrom : from;
  const cTo = isDate(chartTo) ? chartTo : to;

  const salesIn = db.sales.filter((s) => s.date >= from && s.date <= to);
  const saleIds = new Set(salesIn.map((s) => s.id));
  const detailsIn = db.sale_details.filter((d) => saleIds.has(d.sale_id));
  const expensesIn = db.expenses.filter((e) => e.date >= from && e.date <= to);

  // Top products
  const prodMap = {};
  detailsIn.forEach((d) => {
    if (!prodMap[d.product_name]) prodMap[d.product_name] = { name: d.product_name, qty: 0, revenue: 0 };
    prodMap[d.product_name].qty += d.qty;
    prodMap[d.product_name].revenue += d.subtotal;
  });
  const topProducts = Object.values(prodMap).sort((a, b) => b.qty - a.qty).slice(0, 5);

  // Expense by category
  const expMap = {};
  expensesIn.forEach((e) => { expMap[e.category] = (expMap[e.category] || 0) + e.amount; });
  const expenseByCategory = Object.entries(expMap).map(([category, total]) => ({ category, total })).sort((a, b) => b.total - a.total);

  // Payment breakdown
  const payMap = {};
  salesIn.forEach((s) => {
    if (!payMap[s.payment_method]) payMap[s.payment_method] = { method: s.payment_method, count: 0, total: 0 };
    payMap[s.payment_method].count++;
    payMap[s.payment_method].total += s.total;
  });
  const paymentBreakdown = Object.values(payMap).sort((a, b) => b.total - a.total);

  // Top COGS
  const cogsMap = {};
  detailsIn.forEach((d) => {
    if (!cogsMap[d.product_name]) cogsMap[d.product_name] = { name: d.product_name, cogs: 0, qty: 0 };
    cogsMap[d.product_name].cogs += d.qty * d.cost;
    cogsMap[d.product_name].qty += d.qty;
  });
  const topCogs = Object.values(cogsMap).sort((a, b) => b.cogs - a.cogs).slice(0, 5);

  // Previous period
  const startD = new Date(from + 'T00:00:00Z');
  const endD = new Date(to + 'T00:00:00Z');
  const dayCount = Math.max(1, Math.round((endD - startD) / 86400000) + 1);

  const [y1, m1, d1] = from.split('-').map(Number);
  const [y2, m2, d2] = to.split('-').map(Number);
  const isFullMonth = y1 === y2 && m1 === m2 && d1 === 1 && d2 === new Date(y2, m2, 0).getDate();

  let prevFrom, prevTo;
  if (isFullMonth) {
    const prevYear = m1 === 1 ? y1 - 1 : y1;
    const prevMonth = m1 === 1 ? 12 : m1 - 1;
    const p = (n) => String(n).padStart(2, '0');
    const lastDay = new Date(prevYear, prevMonth, 0).getDate();
    prevFrom = `${prevYear}-${p(prevMonth)}-01`;
    prevTo = `${prevYear}-${p(prevMonth)}-${p(lastDay)}`;
  } else {
    const pEnd = new Date(startD);
    pEnd.setUTCDate(pEnd.getUTCDate() - 1);
    const pStart = new Date(pEnd);
    pStart.setUTCDate(pStart.getUTCDate() - dayCount + 1);
    prevFrom = pStart.toISOString().slice(0, 10);
    prevTo = pEnd.toISOString().slice(0, 10);
  }

  const prevSummary = summaryRange(prevFrom, prevTo);

  return {
    summary: summaryRange(from, to),
    series: seriesRange(cFrom, cTo),
    topProducts, expenseByCategory, paymentBreakdown,
    dayCount, prevSummary, topCogs,
  };
}

// ---------- Unified API object (same interface as original api.js) ----------
async function req(path) {
  // This is a passthrough; actual routing happens in the api object methods
  throw new ApiError('Direct req() not supported in static mode');
}

export const api = {
  get: async (p) => {
    if (p === '/products') return getProducts();
    if (p === '/sales') return getSales();
    if (p === '/expenses') return getExpenses();
    if (p.startsWith('/dashboard')) {
      const qs = p.split('?')[1] || '';
      const params = Object.fromEntries(new URLSearchParams(qs));
      return getDashboard(params);
    }
    throw new ApiError('Unknown GET: ' + p);
  },
  post: async (p, body) => {
    if (p === '/products') return addProduct(body);
    if (p === '/sales') return addSale(body);
    if (p === '/expenses') return addExpense(body);
    throw new ApiError('Unknown POST: ' + p);
  },
  put: async (p, body) => {
    const m = p.match(/^\/products\/(\d+)$/);
    if (m) return updateProduct(m[1], body);
    throw new ApiError('Unknown PUT: ' + p);
  },
  del: async (p) => {
    let m = p.match(/^\/products\/(\d+)$/);
    if (m) return deleteProduct(m[1]);
    m = p.match(/^\/sales\/(\d+)$/);
    if (m) return deleteSale(m[1]);
    m = p.match(/^\/expenses\/(\d+)$/);
    if (m) return deleteExpense(m[1]);
    throw new ApiError('Unknown DELETE: ' + p);
  },
};

