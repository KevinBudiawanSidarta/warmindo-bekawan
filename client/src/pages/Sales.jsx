import { useEffect, useState } from 'react';
import { api } from '../api';
import { rupiah, todayISO, fullDate, PAYMENTS } from '../util';

export default function Sales() {
  const [products, setProducts] = useState([]);
  const [sales, setSales] = useState([]);
  const [date, setDate] = useState(todayISO());
  const [payment, setPayment] = useState('Tunai');
  const [pid, setPid] = useState('');
  const [qty, setQty] = useState(1);
  const [cart, setCart] = useState([]); // [{ product_id, qty }]
  const [error, setError] = useState('');
  const [ok, setOk] = useState('');

  const loadSales = () => api.get('/sales').then(setSales);
  useEffect(() => {
    api.get('/products').then((p) => { setProducts(p); if (p[0]) setPid(String(p[0].id)); });
    loadSales();
  }, []);

  const byId = (id) => products.find((p) => p.id === Number(id));
  const lines = cart.map((c) => ({ ...c, p: byId(c.product_id) })).filter((l) => l.p);
  const total = lines.reduce((a, l) => a + l.qty * l.p.price, 0);

  const addToCart = () => {
    const q = Math.floor(Number(qty));
    if (!pid || q < 1) return;
    const exist = cart.find((c) => c.product_id === Number(pid));
    setCart(exist ? cart.map((c) => (c === exist ? { ...c, qty: c.qty + q } : c)) : [...cart, { product_id: Number(pid), qty: q }]);
    setQty(1);
  };

  const save = async () => {
    setError(''); setOk('');
    try {
      const r = await api.post('/sales', { date, payment_method: payment, items: cart.map(({ product_id, qty }) => ({ product_id, qty })) });
      setOk(`Transaksi #${r.id} tersimpan (${rupiah(r.total)})`);
      setCart([]);
      loadSales();
    } catch (e) { setError(e.message); }
  };

  const remove = async (s) => {
    if (!confirm(`Hapus transaksi #${s.id}?`)) return;
    await api.del(`/sales/${s.id}`);
    loadSales();
  };

  return (
    <>
      <section className="panel">
        <h2>Catat Transaksi Baru</h2>
        <div className="formgrid">
          <label>Tanggal<input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></label>
          <label>Metode Pembayaran
            <select value={payment} onChange={(e) => setPayment(e.target.value)}>{PAYMENTS.map((m) => <option key={m}>{m}</option>)}</select>
          </label>
          <label>Produk
            <select value={pid} onChange={(e) => setPid(e.target.value)}>
              {products.map((p) => <option key={p.id} value={p.id}>{p.name} — {rupiah(p.price)}</option>)}
            </select>
          </label>
          <label>Jumlah<input type="number" min="1" value={qty} onChange={(e) => setQty(e.target.value)} /></label>
          <div className="actions"><button type="button" className="btn" onClick={addToCart}>+ Tambah ke Daftar</button></div>
        </div>

        {lines.length > 0 && (
          <table className="cart">
            <thead><tr><th>Produk</th><th className="r">Harga</th><th className="r">Jumlah</th><th className="r">Subtotal</th><th></th></tr></thead>
            <tbody>
              {lines.map((l) => (
                <tr key={l.product_id}>
                  <td>{l.p.name}</td><td className="r">{rupiah(l.p.price)}</td><td className="r">{l.qty}</td>
                  <td className="r">{rupiah(l.qty * l.p.price)}</td>
                  <td className="r"><button className="btn sm danger" onClick={() => setCart(cart.filter((c) => c.product_id !== l.product_id))}>✕</button></td>
                </tr>
              ))}
              <tr className="totalrow"><td colSpan="3">Total</td><td className="r">{rupiah(total)}</td><td></td></tr>
            </tbody>
          </table>
        )}
        <div className="actions" style={{ marginTop: 12 }}>
          <button className="btn primary" disabled={!cart.length} onClick={save}>Simpan Transaksi</button>
        </div>
        {error && <p className="alert">{error}</p>}
        {ok && <p className="success">{ok}</p>}
      </section>

      <section className="panel">
        <h2>Riwayat Transaksi (100 terbaru)</h2>
        <div className="tablewrap">
          <table>
            <thead><tr><th>#</th><th>Tanggal</th><th>Item</th><th>Pembayaran</th><th className="r">Total</th><th></th></tr></thead>
            <tbody>
              {sales.map((s) => (
                <tr key={s.id}>
                  <td>{s.id}</td><td>{fullDate(s.date)}</td>
                  <td>{s.items.map((i) => `${i.product_name} ×${i.qty}`).join(', ')}</td>
                  <td><span className="tag">{s.payment_method}</span></td>
                  <td className="r">{rupiah(s.total)}</td>
                  <td className="r"><button className="btn sm danger" onClick={() => remove(s)}>Hapus</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
