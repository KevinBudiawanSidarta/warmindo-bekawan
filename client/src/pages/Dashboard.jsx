import { useEffect, useState } from 'react';
import { Bar } from 'react-chartjs-2';
import { Chart as ChartJS, CategoryScale, LinearScale, BarElement, Tooltip } from 'chart.js';
import { api } from '../api';
import { usePeriod, periodQuery } from '../PeriodFilter.jsx';
import { rupiah, shortDate } from '../util';

ChartJS.register(CategoryScale, LinearScale, BarElement, Tooltip);

const compact = (v) => (v >= 1e6 ? v / 1e6 + ' jt' : v >= 1e3 ? v / 1e3 + ' rb' : v);
const pct = (a, b) => (b ? ((a / b) * 100).toFixed(1) + '%' : '–');

// === Reusable feedback logic ===
function getFeedback(curr, prev, label, goodUp = true) {
  if (prev === undefined || prev === null || prev === 0) {
    return { tone: 'fb-neutral', pctText: '–', msg: 'Belum ada data pembanding.', dir: 0 };
  }
  const diff = curr - prev;
  if (diff === 0) {
    return { tone: 'fb-neutral', pctText: '0%', msg: label + ' relatif stabil dibandingkan periode sebelumnya.', dir: 0 };
  }
  const up = diff > 0;
  const isGood = goodUp ? up : !up;
  const pctVal = ((Math.abs(diff) / Math.abs(prev)) * 100).toFixed(1);
  const pctText = pctVal + '%';
  const tone = isGood ? 'fb-good' : 'fb-bad';
  const dir = up ? 1 : -1;
  const verb = up ? (goodUp ? 'meningkat' : 'naik') : (goodUp ? 'menurun' : 'turun');
  const warn = !isGood ? ' Perlu evaluasi.' : '';
  const msg = `${label} ${verb} sebesar ${pctVal}% dibandingkan periode sebelumnya.${warn}`;
  return { tone, pctText, msg, dir };
}

// === Trending icons (SVG inline) ===
const IconUp = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
    <polyline points="23 6 13.5 15.5 8.5 10.5 1 18" /><polyline points="17 6 23 6 23 12" />
  </svg>
);
const IconDown = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
    <polyline points="23 18 13.5 8.5 8.5 13.5 1 6" /><polyline points="17 18 23 18 23 12" />
  </svg>
);
const IconStable = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
    <line x1="5" y1="12" x2="19" y2="12" />
  </svg>
);

function Card({ label, value, tone = '', feedback, onClick }) {
  return (
    <div className={'card card-click ' + tone} onClick={onClick}>
      <span>{label}</span>
      <strong>{value}</strong>
      {feedback && (
        <div className={'card-fb ' + feedback.tone}>
          <div className="card-fb-head">
            {feedback.dir > 0 ? <IconUp /> : feedback.dir < 0 ? <IconDown /> : <IconStable />}
            <span>{feedback.pctText}</span>
          </div>
          <div className="card-fb-msg">{feedback.msg}</div>
        </div>
      )}
    </div>
  );
}

function ChangeBadge({ curr, prev, goodUp = true }) {
  if (prev === undefined || prev === null || prev === 0) return <span className="chg-neutral">Belum ada data pembanding</span>;
  const diff = curr - prev;
  if (diff === 0) return <span className="chg-neutral">0% vs periode lalu</span>;
  const up = diff > 0;
  const arrow = up ? '↑' : '↓';
  const isGood = goodUp ? up : !up;
  const pctVal = ((Math.abs(diff) / Math.abs(prev)) * 100).toFixed(1) + '%';
  return <span className={isGood ? 'chg-good' : 'chg-bad'}>{arrow} {pctVal} vs periode lalu</span>;
}

export default function Dashboard() {
  const { range, ui } = usePeriod();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [modal, setModal] = useState(null);

  useEffect(() => {
    const h = (e) => { if (e.key === 'Escape') setModal(null); };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, []);

  useEffect(() => {
    setError('');
    api.get('/dashboard?' + periodQuery(range)).then(setData).catch((e) => setError(e.message));
  }, [range]);

  if (error) return <p className="alert">{error}</p>;
  if (!data) return <p>Memuat data...</p>;

  const s = data.summary;
  const ps = data.prevSummary;
  const dc = data.dayCount || 1;
  const pb = data.paymentBreakdown || [];
  const tc = data.topCogs || [];
  const ec = data.expenseByCategory || [];

  // --- Dynamic feedback per card ---
  const fbSales = getFeedback(s.totalSales, ps ? ps.totalSales : null, 'Pendapatan', true);
  const fbTx = getFeedback(s.transactions, ps ? ps.transactions : null, 'Transaksi', true);
  const fbCogs = getFeedback(s.cogs, ps ? ps.cogs : null, 'HPP', false);
  const fbExp = getFeedback(s.expenses, ps ? ps.expenses : null, 'Pengeluaran', false);
  const fbProfit = getFeedback(s.netProfit, ps ? ps.netProfit : null, 'Laba bersih', true);

  // --- Chart (tidak berubah) ---
  const chart = {
    labels: data.series.map((d) => shortDate(d.date)),
    datasets: [{ label: 'Penjualan', data: data.series.map((d) => d.total), backgroundColor: '#e8590c', borderRadius: 4 }],
  };
  const options = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: { tooltip: { callbacks: { label: (c) => ' ' + rupiah(c.parsed.y) } } },
    scales: { y: { beginAtZero: true, ticks: { callback: compact } } },
  };

  return (
    <>
      {ui}
      {range.mode === 'multi' && (!range.dates || range.dates.length === 0) && (
        <div className="alert" style={{ background: '#fdf6e2', color: '#8a6d3b', borderColor: '#faebcc', marginTop: 0, marginBottom: 16 }}>
          ℹ️ Mode <strong>Multi-Tanggal</strong> aktif. Silakan klik tombol <strong>Pilih Tanggal</strong> di atas untuk memilih satu atau beberapa tanggal yang ingin dianalisis.
        </div>
      )}
      {range.mode === 'multi' && range.dates && s.transactions === 0 && (
        <div className="alert" style={{ background: '#f4f6f8', color: '#5a6268', borderColor: '#e1e4e8', marginTop: 0, marginBottom: 16 }}>
          ℹ️ Tidak ada transaksi tercatat pada tanggal yang dipilih.
        </div>
      )}
      <div className="cards">
        <Card label="Total Penjualan" value={rupiah(s.totalSales)} feedback={fbSales} onClick={() => setModal('sales')} />
        <Card label="Jumlah Transaksi" value={s.transactions} feedback={fbTx} onClick={() => setModal('transactions')} />
        <Card label="HPP" value={rupiah(s.cogs)} feedback={fbCogs} onClick={() => setModal('cogs')} />
        <Card label="Pengeluaran Operasional" value={rupiah(s.expenses)} feedback={fbExp} onClick={() => setModal('expenses')} />
        <Card label="Estimasi Laba Bersih" value={rupiah(s.netProfit)} tone={s.netProfit >= 0 ? 'good' : 'bad'} feedback={fbProfit} onClick={() => setModal('profit')} />
      </div>

      {/* === MODAL DETAIL === */}
      {modal && <div className="modal-ov" onClick={() => setModal(null)}>
        <div className="modal-box" onClick={(e) => e.stopPropagation()}>
          <div className="modal-hd">
            <h3>{
              modal === 'sales' ? 'Detail Total Penjualan' :
              modal === 'transactions' ? 'Detail Jumlah Transaksi' :
              modal === 'cogs' ? 'Detail HPP (Harga Pokok Penjualan)' :
              modal === 'expenses' ? 'Detail Pengeluaran Operasional' :
              'Detail Estimasi Laba Bersih'
            }</h3>
            <button className="modal-close" onClick={() => setModal(null)}>✕</button>
          </div>
          <div className="modal-bd">

            {/* --- Total Penjualan --- */}
            {modal === 'sales' && (<>
              <div className="modal-stat-row">
                <div className="modal-stat"><span>Total Penjualan</span><strong>{rupiah(s.totalSales)}</strong></div>
                <div className="modal-stat"><span>Rata-rata/Hari</span><strong>{rupiah(s.totalSales / dc)}</strong></div>
                <div className="modal-stat"><span>Jumlah Hari</span><strong>{dc}</strong></div>
              </div>
              {pb.length > 0 ? (<>
                <h4>Rincian Metode Pembayaran</h4>
                <table><thead><tr><th>Metode</th><th className="r">Transaksi</th><th className="r">Total</th></tr></thead>
                <tbody>{pb.map((p) => <tr key={p.method}><td>{p.method}</td><td className="r">{p.count}</td><td className="r">{rupiah(p.total)}</td></tr>)}</tbody></table>
              </>) : <p className="muted">Belum ada data pembayaran pada periode ini.</p>}
              {ps && (<>
                <h4>Perbandingan Periode Sebelumnya</h4>
                <table><thead><tr><th>Keterangan</th><th className="r">Sekarang</th><th className="r">Sebelumnya</th><th className="r">Selisih</th></tr></thead>
                <tbody><tr><td>Total Penjualan</td><td className="r">{rupiah(s.totalSales)}</td><td className="r">{rupiah(ps.totalSales)}</td><td className="r"><ChangeBadge curr={s.totalSales} prev={ps.totalSales} goodUp={true} /></td></tr></tbody></table>
              </>)}
            </>)}

            {/* --- Jumlah Transaksi --- */}
            {modal === 'transactions' && (<>
              <div className="modal-stat-row">
                <div className="modal-stat"><span>Total Transaksi</span><strong>{s.transactions}</strong></div>
                <div className="modal-stat"><span>Rata-rata/Hari</span><strong>{(s.transactions / dc).toFixed(1)}</strong></div>
                <div className="modal-stat"><span>Rata-rata/Transaksi</span><strong>{s.transactions > 0 ? rupiah(s.totalSales / s.transactions) : 'Rp 0'}</strong></div>
              </div>
              {pb.length > 0 && (<>
                <h4>Transaksi per Metode Pembayaran</h4>
                <table><thead><tr><th>Metode</th><th className="r">Jumlah</th><th className="r">Total</th></tr></thead>
                <tbody>{pb.map((p) => <tr key={p.method}><td>{p.method}</td><td className="r">{p.count}</td><td className="r">{rupiah(p.total)}</td></tr>)}</tbody></table>
              </>)}
              {ps && (<>
                <h4>Perbandingan Periode Sebelumnya</h4>
                <table><thead><tr><th>Keterangan</th><th className="r">Sekarang</th><th className="r">Sebelumnya</th><th className="r">Selisih</th></tr></thead>
                <tbody><tr><td>Jumlah Transaksi</td><td className="r">{s.transactions}</td><td className="r">{ps.transactions}</td><td className="r"><ChangeBadge curr={s.transactions} prev={ps.transactions} goodUp={true} /></td></tr></tbody></table>
              </>)}
            </>)}

            {/* --- HPP --- */}
            {modal === 'cogs' && (<>
              <div className="modal-stat-row">
                <div className="modal-stat"><span>Total HPP</span><strong>{rupiah(s.cogs)}</strong></div>
                <div className="modal-stat"><span>% terhadap Penjualan</span><strong>{pct(s.cogs, s.totalSales)}</strong></div>
                <div className="modal-stat"><span>Laba Kotor</span><strong>{rupiah(s.grossProfit)}</strong></div>
              </div>
              {tc.length > 0 ? (<>
                <h4>Produk dengan HPP Terbesar</h4>
                <table><thead><tr><th>#</th><th>Produk</th><th className="r">Qty</th><th className="r">HPP</th><th className="r">% HPP</th></tr></thead>
                <tbody>{tc.map((p, i) => <tr key={p.name}><td>{i + 1}</td><td>{p.name}</td><td className="r">{p.qty}</td><td className="r">{rupiah(p.cogs)}</td><td className="r">{pct(p.cogs, s.cogs)}</td></tr>)}</tbody></table>
              </>) : <p className="muted">Belum ada data HPP pada periode ini.</p>}
              {ps && (<>
                <h4>Perbandingan Periode Sebelumnya</h4>
                <table><thead><tr><th>Keterangan</th><th className="r">Sekarang</th><th className="r">Sebelumnya</th><th className="r">Selisih</th></tr></thead>
                <tbody><tr><td>Total HPP</td><td className="r">{rupiah(s.cogs)}</td><td className="r">{rupiah(ps.cogs)}</td><td className="r"><ChangeBadge curr={s.cogs} prev={ps.cogs} goodUp={false} /></td></tr></tbody></table>
              </>)}
            </>)}

            {/* --- Pengeluaran Operasional --- */}
            {modal === 'expenses' && (<>
              <div className="modal-stat-row">
                <div className="modal-stat"><span>Total Pengeluaran</span><strong>{rupiah(s.expenses)}</strong></div>
                <div className="modal-stat"><span>% terhadap Penjualan</span><strong>{pct(s.expenses, s.totalSales)}</strong></div>
                {ec.length > 0 && <div className="modal-stat"><span>Kategori Terbesar</span><strong>{ec[0].category}</strong></div>}
              </div>
              {ec.length > 0 ? (<>
                <h4>Rincian per Kategori</h4>
                <table><thead><tr><th>Kategori</th><th className="r">Jumlah</th><th className="r">% Total</th></tr></thead>
                <tbody>{ec.map((e) => <tr key={e.category}><td>{e.category}</td><td className="r">{rupiah(e.total)}</td><td className="r">{pct(e.total, s.expenses)}</td></tr>)}</tbody></table>
              </>) : <p className="muted">Belum ada data pengeluaran pada periode ini.</p>}
              {ps && (<>
                <h4>Perbandingan Periode Sebelumnya</h4>
                <table><thead><tr><th>Keterangan</th><th className="r">Sekarang</th><th className="r">Sebelumnya</th><th className="r">Selisih</th></tr></thead>
                <tbody><tr><td>Total Pengeluaran</td><td className="r">{rupiah(s.expenses)}</td><td className="r">{rupiah(ps.expenses)}</td><td className="r"><ChangeBadge curr={s.expenses} prev={ps.expenses} goodUp={false} /></td></tr></tbody></table>
              </>)}
            </>)}

            {/* --- Estimasi Laba Bersih --- */}
            {modal === 'profit' && (<>
              <div className="modal-stat-row">
                <div className="modal-stat"><span>Estimasi Laba Bersih</span><strong style={{ color: s.netProfit >= 0 ? 'var(--good)' : 'var(--bad)' }}>{rupiah(s.netProfit)}</strong></div>
                <div className="modal-stat"><span>Margin Keuntungan</span><strong>{pct(s.netProfit, s.totalSales)}</strong></div>
              </div>
              <h4>Rincian Perhitungan</h4>
              <table className="report">
                <tbody>
                  <tr><td>Total Penjualan</td><td className="r">{rupiah(s.totalSales)}</td></tr>
                  <tr><td>− HPP</td><td className="r">{rupiah(s.cogs)}</td></tr>
                  <tr className="sub"><td>= Laba Kotor</td><td className="r">{rupiah(s.grossProfit)}</td></tr>
                  <tr><td>− Pengeluaran Operasional</td><td className="r">{rupiah(s.expenses)}</td></tr>
                  <tr className={'total ' + (s.netProfit >= 0 ? 'good' : 'bad')}><td>= Estimasi Laba Bersih</td><td className="r">{rupiah(s.netProfit)}</td></tr>
                </tbody>
              </table>
              {ps && (<>
                <h4>Perbandingan Periode Sebelumnya</h4>
                <table><thead><tr><th>Keterangan</th><th className="r">Sekarang</th><th className="r">Sebelumnya</th><th className="r">Selisih</th></tr></thead>
                <tbody><tr><td>Laba Bersih</td><td className="r">{rupiah(s.netProfit)}</td><td className="r">{rupiah(ps.netProfit)}</td><td className="r"><ChangeBadge curr={s.netProfit} prev={ps.netProfit} goodUp={true} /></td></tr></tbody></table>
              </>)}
            </>)}

          </div>
        </div>
      </div>}

      <div className="grid2">
        <section className="panel">
          <h2>Grafik Penjualan per Tanggal</h2>
          <div className="chartbox"><Bar data={chart} options={options} /></div>
        </section>
        <section className="panel">
          <h2>Produk Terlaris</h2>
          {data.topProducts.length === 0 ? (
            <p className="muted">Belum ada penjualan pada periode ini.</p>
          ) : (
            <table>
              <thead><tr><th>#</th><th>Produk</th><th className="r">Terjual</th><th className="r">Pendapatan</th></tr></thead>
              <tbody>
                {data.topProducts.map((p, i) => (
                  <tr key={p.name}><td>{i + 1}</td><td>{p.name}</td><td className="r">{p.qty}</td><td className="r">{rupiah(p.revenue)}</td></tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      </div>
    </>
  );
}
