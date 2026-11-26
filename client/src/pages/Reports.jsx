import { useEffect, useState } from 'react';
import { api } from '../api';
import { usePeriod, periodQuery } from '../PeriodFilter.jsx';
import { rupiah, fullDate } from '../util';

export default function Reports() {
  const { range, ui } = usePeriod();
  const [data, setData] = useState(null);

  useEffect(() => { api.get('/dashboard?' + periodQuery(range)).then(setData); }, [range]);
  if (!data) return <p>Memuat data...</p>;
  const s = data.summary;
  const margin = s.totalSales ? ((s.netProfit / s.totalSales) * 100).toFixed(1) : '0.0';
  const periode = range.from === range.to ? fullDate(range.from) : `${fullDate(range.from)} – ${fullDate(range.to)}`;

  return (
    <>
      {ui}
      <section className="panel">
        <div className="rowbetween">
          <h2>Laporan Laba Rugi — {periode}</h2>
          <button className="btn" onClick={() => window.print()}>Cetak</button>
        </div>
        <table className="report">
          <tbody>
            <tr><td>Total Penjualan ({s.transactions} transaksi)</td><td className="r">{rupiah(s.totalSales)}</td></tr>
            <tr><td>Harga Pokok Penjualan (HPP)</td><td className="r">− {rupiah(s.cogs)}</td></tr>
            <tr className="sub"><td>Laba Kotor</td><td className="r">{rupiah(s.grossProfit)}</td></tr>
            <tr><td>Pengeluaran Operasional</td><td className="r">− {rupiah(s.expenses)}</td></tr>
            <tr className={'total ' + (s.netProfit >= 0 ? 'good' : 'bad')}><td>Estimasi Laba Bersih</td><td className="r">{rupiah(s.netProfit)}</td></tr>
          </tbody>
        </table>
        <p className="muted">Margin laba bersih: {margin}% dari penjualan. Laba Kotor = Penjualan − HPP; Laba Bersih = Laba Kotor − Pengeluaran Operasional.</p>
      </section>

      <section className="panel">
        <h2>Rincian Pengeluaran per Kategori</h2>
        {data.expenseByCategory.length === 0 ? (
          <p className="muted">Tidak ada pengeluaran pada periode ini.</p>
        ) : (
          <table>
            <thead><tr><th>Kategori</th><th className="r">Total</th></tr></thead>
            <tbody>{data.expenseByCategory.map((c) => <tr key={c.category}><td>{c.category}</td><td className="r">{rupiah(c.total)}</td></tr>)}</tbody>
          </table>
        )}
      </section>
    </>
  );
}
