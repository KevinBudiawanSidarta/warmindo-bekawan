export const rupiah = (n) => 'Rp ' + new Intl.NumberFormat('id-ID').format(Math.round(n || 0));
export const pad = (n) => String(n).padStart(2, '0');
export const toISO = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const todayISO = () => toISO(new Date());

export function addDays(iso, n) {
  const d = new Date(iso + 'T00:00:00');
  d.setDate(d.getDate() + n);
  return toISO(d);
}

export function monthRange(ym) {
  const [y, m] = ym.split('-').map(Number);
  return { from: `${ym}-01`, to: `${ym}-${pad(new Date(y, m, 0).getDate())}` };
}

export const shortDate = (iso) => `${iso.slice(8)}/${iso.slice(5, 7)}`;
export const fullDate = (iso) => new Date(iso + 'T00:00:00').toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });

export const PAYMENTS = ['Tunai', 'QRIS', 'Transfer'];
export const PRODUCT_CATEGORIES = ['Makanan', 'Minuman', 'Camilan'];
export const EXPENSE_CATEGORIES = ['Sewa', 'Listrik & Air', 'Gaji', 'Gas & Bahan Bakar', 'Perlengkapan', 'Transportasi', 'Lainnya'];
