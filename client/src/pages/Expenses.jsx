import { useEffect, useState } from 'react';
import { api } from '../api';
import { rupiah, todayISO, fullDate, EXPENSE_CATEGORIES } from '../util';

const blank = () => ({ date: todayISO(), category: EXPENSE_CATEGORIES[0], description: '', amount: '' });

export default function Expenses() {
  const [list, setList] = useState([]);
  const [form, setForm] = useState(blank());
  const [error, setError] = useState('');

  const load = () => api.get('/expenses').then(setList);
  useEffect(() => { load(); }, []);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await api.post('/expenses', { ...form, amount: Number(form.amount) });
      setForm(blank());
      load();
    } catch (err) { setError(err.message); }
  };

  const remove = async (x) => {
    if (!confirm('Hapus pengeluaran ini?')) return;
    await api.del(`/expenses/${x.id}`);
    load();
  };

  return (
    <>
      <section className="panel">
        <h2>Catat Pengeluaran Operasional</h2>
        <p className="muted">Jangan masukkan pembelian bahan baku di sini, karena biaya bahan sudah dihitung sebagai HPP.</p>
        <form className="formgrid" onSubmit={submit}>
          <label>Tanggal<input type="date" required value={form.date} onChange={set('date')} /></label>
          <label>Kategori
            <select value={form.category} onChange={set('category')}>{EXPENSE_CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select>
          </label>
          <label>Deskripsi<input value={form.description} onChange={set('description')} placeholder="mis. Gas LPG 3 kg" /></label>
          <label>Nominal (Rp)<input type="number" min="1" required value={form.amount} onChange={set('amount')} /></label>
          <div className="actions"><button className="btn primary">Simpan Pengeluaran</button></div>
        </form>
        {error && <p className="alert">{error}</p>}
      </section>

      <section className="panel">
        <h2>Riwayat Pengeluaran (200 terbaru)</h2>
        <div className="tablewrap">
          <table>
            <thead><tr><th>Tanggal</th><th>Kategori</th><th>Deskripsi</th><th className="r">Nominal</th><th></th></tr></thead>
            <tbody>
              {list.map((x) => (
                <tr key={x.id}>
                  <td>{fullDate(x.date)}</td><td><span className="tag">{x.category}</span></td><td>{x.description}</td>
                  <td className="r">{rupiah(x.amount)}</td>
                  <td className="r"><button className="btn sm danger" onClick={() => remove(x)}>Hapus</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
