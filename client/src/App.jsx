import { useState } from 'react';
import Login from './pages/Login.jsx';
import Dashboard from './pages/Dashboard.jsx';
import Products from './pages/Products.jsx';
import Sales from './pages/Sales.jsx';
import Expenses from './pages/Expenses.jsx';
import Reports from './pages/Reports.jsx';

const MENU = [
  { id: 'dashboard', label: 'Dashboard', icon: '📊', page: Dashboard },
  { id: 'sales', label: 'Transaksi Penjualan', icon: '🧾', page: Sales },
  { id: 'products', label: 'Produk', icon: '🍜', page: Products },
  { id: 'expenses', label: 'Pengeluaran', icon: '💸', page: Expenses },
  { id: 'reports', label: 'Laporan Keuangan', icon: '📈', page: Reports },
];

export default function App() {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [active, setActive] = useState('dashboard');
  const current = MENU.find((m) => m.id === active);
  const Page = current.page;

  if (!isAuthenticated) {
    return <Login onLogin={() => setIsAuthenticated(true)} />;
  }

  return (
    <div className="layout">
      <aside className={`sidebar${collapsed ? ' collapsed' : ''}`}>
        <div className="brand">
          <span className="logo">🍜</span>
          <div className="brand-text">
            <strong>Warmindo Bekawan</strong>
            <small>Financial Dashboard</small>
          </div>
        </div>
        <button className="collapse-btn" onClick={() => setCollapsed(!collapsed)} title={collapsed ? 'Perluas menu' : 'Kecilkan menu'}>
          {collapsed ? '▶' : '◀'}
        </button>
        <nav>
          {MENU.map((m) => (
            <button key={m.id} className={m.id === active ? 'active' : ''} onClick={() => setActive(m.id)} title={m.label}>
              <span>{m.icon}</span> <span className="nav-label">{m.label}</span>
            </button>
          ))}
        </nav>
      </aside>

      <div className="main">
        <header className="topbar">
          <h1>{current.label}</h1>
          <span className="biz">Warmindo Bekawan</span>
        </header>
        <main className="content">
          <Page />
        </main>
      </div>
    </div>
  );
}
