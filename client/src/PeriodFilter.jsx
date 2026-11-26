import { useEffect, useMemo, useRef, useState } from 'react';
import { addDays, monthRange, todayISO, pad, shortDate } from './util';

const MONTH_NAMES = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
];

const DAY_NAMES = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];

export function usePeriod() {
  const [mode, setMode] = useState('monthly');
  const [date, setDate] = useState(todayISO());
  const [month, setMonth] = useState(todayISO().slice(0, 7));
  const [selectedDates, setSelectedDates] = useState([]);

  // State kalender popover multi-select
  const [isOpen, setIsOpen] = useState(false);
  const [pendingDates, setPendingDates] = useState([]);
  const today = todayISO();
  const [todayY, todayM] = today.split('-').map(Number);
  const [viewYear, setViewYear] = useState(todayY);
  const [viewMonth, setViewMonth] = useState(todayM);

  const popoverRef = useRef(null);

  // Tutup kalender saat klik di luar area
  useEffect(() => {
    function handleClickOutside(e) {
      if (popoverRef.current && !popoverRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    }
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isOpen]);

  // Buka kalender dan inisialisasi seleksi pending
  const openPopover = () => {
    setPendingDates([...selectedDates]);
    if (selectedDates.length > 0) {
      const last = selectedDates[selectedDates.length - 1];
      const [y, m] = last.split('-').map(Number);
      setViewYear(y);
      setViewMonth(m);
    } else {
      const [y, m] = today.split('-').map(Number);
      setViewYear(y);
      setViewMonth(m);
    }
    setIsOpen(true);
  };

  // Navigasi bulan di kalender
  const prevMonthNav = () => {
    if (viewMonth === 1) {
      setViewMonth(12);
      setViewYear(viewYear - 1);
    } else {
      setViewMonth(viewMonth - 1);
    }
  };

  const nextMonthNav = () => {
    if (viewMonth === 12) {
      setViewMonth(1);
      setViewYear(viewYear + 1);
    } else {
      setViewMonth(viewMonth + 1);
    }
  };

  // Toggle tanggal pada seleksi pending di kalender
  const toggleDate = (iso) => {
    if (pendingDates.includes(iso)) {
      setPendingDates(pendingDates.filter((d) => d !== iso));
    } else {
      setPendingDates([...pendingDates, iso].sort());
    }
  };

  // Pilih semua tanggal dalam bulan yang sedang dilihat
  const selectAllCurrentMonth = () => {
    const daysInMonth = new Date(viewYear, viewMonth, 0).getDate();
    const monthDates = [];
    for (let d = 1; d <= daysInMonth; d++) {
      monthDates.push(`${viewYear}-${pad(viewMonth)}-${pad(d)}`);
    }
    setPendingDates([...new Set([...pendingDates, ...monthDates])].sort());
  };

  // Hapus semua tanggal bulan yang sedang dilihat dari seleksi pending
  const deselectCurrentMonth = () => {
    const prefix = `${viewYear}-${pad(viewMonth)}-`;
    setPendingDates(pendingDates.filter((d) => !d.startsWith(prefix)));
  };

  // Terapkan pilihan tanggal ke filter aktif
  const applySelection = () => {
    setSelectedDates([...pendingDates].sort());
    setIsOpen(false);
  };

  // Hapus tanggal dari chip
  const removeDate = (iso) => {
    setSelectedDates(selectedDates.filter((d) => d !== iso));
  };

  // Reset seluruh tanggal
  const clearAllDates = () => {
    setSelectedDates([]);
    setPendingDates([]);
  };

  // Hitung grid kalender bulan aktif
  const firstDayOfWeek = new Date(viewYear, viewMonth - 1, 1).getDay();
  const daysInMonth = new Date(viewYear, viewMonth, 0).getDate();

  const calendarDays = [];
  for (let i = 0; i < firstDayOfWeek; i++) {
    calendarDays.push(null);
  }
  for (let d = 1; d <= daysInMonth; d++) {
    calendarDays.push(`${viewYear}-${pad(viewMonth)}-${pad(d)}`);
  }

  const range = useMemo(() => {
    if (mode === 'daily') {
      return { mode: 'daily', from: date, to: date, chartFrom: addDays(date, -6), chartTo: date };
    }
    if (mode === 'monthly') {
      const m = monthRange(month);
      return { mode: 'monthly', ...m, chartFrom: m.from, chartTo: m.to };
    }
    // mode === 'multi'
    const sorted = [...selectedDates].sort();
    return {
      mode: 'multi',
      dates: sorted.join(','),
      from: sorted[0] || todayISO(),
      to: sorted[sorted.length - 1] || todayISO(),
    };
  }, [mode, date, month, selectedDates]);

  const ui = (
    <div className="filter-wrapper">
      <div className="filter">
        <div className="seg">
          <button className={mode === 'daily' ? 'on' : ''} onClick={() => setMode('daily')}>Harian</button>
          <button className={mode === 'monthly' ? 'on' : ''} onClick={() => setMode('monthly')}>Bulanan</button>
          <button className={mode === 'multi' ? 'on' : ''} onClick={() => setMode('multi')}>Multi-Tanggal</button>
        </div>

        {mode === 'daily' && (
          <input type="date" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} />
        )}

        {mode === 'monthly' && (
          <input type="month" value={month} onChange={(e) => e.target.value && setMonth(e.target.value)} />
        )}

        {mode === 'multi' && (
          <div className="multi-picker-box" ref={popoverRef}>
            <button
              type="button"
              className={`multi-trigger-btn ${isOpen ? 'active' : ''}`}
              onClick={() => (isOpen ? setIsOpen(false) : openPopover())}
            >
              <span>📅</span>
              <strong>
                {selectedDates.length === 0
                  ? 'Pilih Tanggal'
                  : `${selectedDates.length} tanggal dipilih`}
              </strong>
              <span className="arrow">{isOpen ? '▲' : '▼'}</span>
            </button>

            {isOpen && (
              <div className="multi-popover">
                <div className="cal-header">
                  <button type="button" className="cal-nav" onClick={prevMonthNav} title="Bulan sebelumnya">◀</button>
                  <span className="cal-title">{MONTH_NAMES[viewMonth - 1]} {viewYear}</span>
                  <button type="button" className="cal-nav" onClick={nextMonthNav} title="Bulan berikutnya">▶</button>
                </div>

                <div className="cal-quick">
                  <button type="button" className="btn-text" onClick={selectAllCurrentMonth}>Pilih Semua Bulan Ini</button>
                  <button type="button" className="btn-text" onClick={deselectCurrentMonth}>Hapus Bulan Ini</button>
                  <button type="button" className="btn-text danger" onClick={() => setPendingDates([])}>Reset Pilihan</button>
                </div>

                <div className="cal-grid">
                  {DAY_NAMES.map((name) => (
                    <div key={name} className="cal-day-header">{name}</div>
                  ))}
                  {calendarDays.map((iso, idx) => {
                    if (!iso) {
                      return <div key={`empty-${idx}`} className="cal-day empty" />;
                    }
                    const dayNum = parseInt(iso.slice(8), 10);
                    const isSelected = pendingDates.includes(iso);
                    const isToday = iso === today;
                    return (
                      <button
                        key={iso}
                        type="button"
                        className={`cal-day ${isSelected ? 'selected' : ''} ${isToday ? 'today' : ''}`}
                        onClick={() => toggleDate(iso)}
                        title={iso}
                      >
                        {dayNum}
                      </button>
                    );
                  })}
                </div>

                <div className="cal-footer">
                  <span className="cal-count">
                    <strong>{pendingDates.length}</strong> tanggal dipilih
                  </span>
                  <div className="cal-footer-actions">
                    <button type="button" className="btn sm" onClick={() => setIsOpen(false)}>Batal</button>
                    <button type="button" className="btn sm primary" onClick={applySelection}>Terapkan</button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {mode === 'multi' && selectedDates.length > 0 && (
        <div className="chips-container">
          <span className="chips-label">Tanggal Aktif:</span>
          <div className="chips-list">
            {selectedDates.map((iso) => (
              <span key={iso} className="date-chip">
                <span>{shortDate(iso)}</span>
                <button
                  type="button"
                  onClick={() => removeDate(iso)}
                  title={`Hapus tanggal ${iso}`}
                >
                  ✕
                </button>
              </span>
            ))}
          </div>
          <button type="button" className="btn-clear-all" onClick={clearAllDates}>
            Reset Semua
          </button>
        </div>
      )}
    </div>
  );

  return { range, ui };
}

export const periodQuery = (r) => {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(r || {})) {
    if (v !== undefined && v !== null && v !== '') {
      p.set(k, v);
    }
  }
  return p.toString();
};
