import { useEffect, useState } from 'react';
import { api } from '../api';
import { rupiah, PRODUCT_CATEGORIES } from '../util';

const empty = { name: '', category: 'Makanan', price: '', cost: '' };

export default function Products() {
  const [list, setList] = useState([]);
  const [form, setForm] = useState(empty);
  const [editId, setEditId] = useState(null);
  const [error, setError] = useState('');

  const load = () => api.get('/products').then(setList);
  useEffect(() => { load(); }, []);

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    try {
      const body = { ...form, price: Number(form.price), cost: Number(form.cost) };
      if (editId) await api.put(`/products/${editId}`, body);
      else await api.post('/products', body);
      setForm(empty);
      setEditId(null);
      load();
    } catch (err) { setError(err.message); }
  };

  const edit = (p) => {
    setEditId(p.id);
    setForm({ name: p.name, category: p.category, price: p.price, cost: p.cost });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const remove = async (p) => {
    if (!confirm(`Hapus produk "${p.name}"? Riwayat transaksi lama tidak berubah.`)) return;
    await api.del(`/products/${p.id}`);
    load();
  };

  return (
    <>
      <section className="panel">
        <h2>{editId ? 'Ubah Produk' : 'Tambah Produk'}</h2>
        <form className="formgrid" onSubmit={submit}>
          <label>Nama Produk<input required value={form.name} onChange={set('name')} placeholder="mis. Indomie Goreng Telur" /></label>
          <label>Kategori
            <select value={form.category} onChange={set('category')}>
              {PRODUCT_CATEGORIES.map((c) => <option key={c}>{c}</option>)}
            </select>
          </label>
          <label>Harga Jual (Rp)<input required type="number" min="0" value={form.price} onChange={set('price')} /></label>
          <label>Estimasi Biaya Modal (Rp)<input required type="number" min="0" value={form.cost} onChange={set('cost')} /></label>
          <div className="actions">
            <button className="btn primary">{editId ? 'Simpan Perubahan' : 'Tambah Produk'}</button>
            {editId && <button type="button" className="btn" onClick={() => { setEditId(null); setForm(empty); }}>Batal</button>}
          </div>
        </form>
        {error && <p className="alert">{error}</p>}
      </section>

      <section className="panel">
        <h2>Daftar Produk ({list.length})</h2>
        <div className="tablewrap">
          <table>
            <thead><tr><th>Nama</th><th>Kategori</th><th className="r">Harga Jual</th><th className="r">Biaya Modal</th><th className="r">Margin</th><th></th></tr></thead>
            <tbody>
              {list.map((p) => (
                <tr key={p.id}>
                  <td>{p.name}</td><td><span className="tag">{p.category}</span></td>
                  <td className="r">{rupiah(p.price)}</td><td className="r">{rupiah(p.cost)}</td>
                  <td className="r">{rupiah(p.price - p.cost)}</td>
                  <td className="r"><button className="btn sm" onClick={() => edit(p)}>Ubah</button> <button className="btn sm danger" onClick={() => remove(p)}>Hapus</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
