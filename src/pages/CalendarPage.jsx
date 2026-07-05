import React, { useState, useMemo } from 'react';
import { useTrades } from '../contexts/TradeContext';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import './CalendarPage.css';

// ── helpers ───────────────────────────────────────────────────────────────────

const MONTHS = [
  'January','February','March','April','May','June',
  'July','August','September','October','November','December',
];
const WEEKDAYS = ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];

const dateKey = (y, m, d) =>
  `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;

const fmt = (n) =>
  Number(n || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const dayPnlColor = (pnl) => {
  if (pnl > 0) return 'day-profit';
  if (pnl < 0) return 'day-loss';
  return 'day-breakeven';
};

// ── build calendar grid (Mon-start) ──────────────────────────────────────────

const buildCalendarDays = (year, month) => {
  const firstDay = new Date(year, month, 1);
  const lastDay  = new Date(year, month + 1, 0);

  // JS: Sun=0 … Sat=6  →  Mon-start offset: (day + 6) % 7
  const startOffset = (firstDay.getDay() + 6) % 7;
  const totalDays   = lastDay.getDate();

  const days = [];

  // blanks before 1st
  for (let i = 0; i < startOffset; i++) days.push(null);

  // actual days
  for (let d = 1; d <= totalDays; d++) days.push(d);

  return days;
};

// ── day cell ──────────────────────────────────────────────────────────────────

const DayCell = ({ day, trades, totalPnl, onClick }) => {
  if (day === null) return <div className="cal-cell cal-cell-empty" />;

  const hasTrades = trades.length > 0;
  const colorClass = hasTrades ? dayPnlColor(totalPnl) : '';

  return (
    <div
      className={`cal-cell ${hasTrades ? 'cal-cell-active' : ''} ${colorClass}`}
      onClick={hasTrades ? onClick : undefined}
      role={hasTrades ? 'button' : undefined}
      tabIndex={hasTrades ? 0 : undefined}
    >
      <span className="cal-day-num">{day}</span>
      {hasTrades && (
        <div className="cal-day-meta">
          <span className="cal-trade-count">{trades.length} trade{trades.length > 1 ? 's' : ''}</span>
          <span className={`cal-day-pnl ${totalPnl >= 0 ? 'text-profit' : 'text-loss'}`}>
            {totalPnl >= 0 ? '+' : ''}${fmt(totalPnl)}
          </span>
        </div>
      )}
    </div>
  );
};

// ── detail drawer ─────────────────────────────────────────────────────────────

const DayDrawer = ({ dateStr, trades, onClose }) => {
  const totalPnl = trades.reduce((s, t) => s + (Number(t.pnl) || 0), 0);

  return (
    <div className="drawer-backdrop" onClick={onClose}>
      <div className="drawer-panel" onClick={(e) => e.stopPropagation()}>
        <div className="drawer-header">
          <div>
            <h2 className="drawer-title">{dateStr}</h2>
            <span className="drawer-subtitle">
              {trades.length} trade{trades.length !== 1 ? 's' : ''} ·{' '}
              <span className={totalPnl >= 0 ? 'text-profit' : 'text-loss'}>
                {totalPnl >= 0 ? '+' : ''}${fmt(totalPnl)}
              </span>
            </span>
          </div>
          <button className="action-btn" onClick={onClose}><X size={20} /></button>
        </div>

        <div className="drawer-trades">
          {trades.map((t) => {
            const pnl = Number(t.pnl) || 0;
            return (
              <div key={t.id} className="drawer-trade-card">
                <div className="drawer-trade-top">
                  <span className="drawer-pair">{t.pair}</span>
                  <span className={`badge ${t.type === 'Buy' || t.type === 'Long' ? 'badge-long' : 'badge-short'}`}>
                    {t.type}
                  </span>
                </div>
                <div className="drawer-trade-grid">
                  <div>
                    <span className="drawer-label">Entry</span>
                    <span className="drawer-val">${fmt(t.entry)}</span>
                  </div>
                  <div>
                    <span className="drawer-label">Strategy</span>
                    <span className="drawer-val">{t.strategy || '—'}</span>
                  </div>
                  <div>
                    <span className="drawer-label">Session</span>
                    <span className="drawer-val">{t.session || '—'}</span>
                  </div>
                  <div>
                    <span className="drawer-label">Result</span>
                    <span className={`drawer-val ${t.result === 'Win' ? 'text-profit' : t.result === 'Loss' ? 'text-loss' : ''}`}>
                      {t.result}
                    </span>
                  </div>
                  <div>
                    <span className="drawer-label">RR</span>
                    <span className="drawer-val">{t.rr ?? '—'}</span>
                  </div>
                  <div>
                    <span className="drawer-label">P&L</span>
                    <span className={`drawer-val ${pnl >= 0 ? 'text-profit' : 'text-loss'}`}>
                      {pnl >= 0 ? '+' : ''}${fmt(Math.abs(pnl))}
                    </span>
                  </div>
                </div>
                {t.notes && <p className="drawer-notes">{t.notes}</p>}
                
                {t.ai_review && (
                  <div style={{ marginTop: '16px', paddingTop: '16px', borderTop: '1px solid var(--border-color)', fontSize: '13px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px' }}>
                      <div style={{ background: 'linear-gradient(90deg, #ff8a00, #e52e71)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', fontWeight: 'bold' }}>
                        AI Review
                      </div>
                      <div style={{ display: 'flex', gap: '12px', marginLeft: 'auto', fontSize: '11px', color: 'var(--text-secondary)' }}>
                        <span>Confidence: <strong style={{color: '#fff'}}>{t.ai_review.confidence_score}/10</strong></span>
                        <span>Discipline: <strong style={{color: '#fff'}}>{t.ai_review.discipline_score}/10</strong></span>
                      </div>
                    </div>
                    
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                      {t.ai_review.what_went_well && (
                        <div>
                          <strong style={{ color: 'var(--trade-profit)', fontSize: '11px', textTransform: 'uppercase', display: 'block', marginBottom: '2px' }}>What Went Well</strong>
                          <span style={{ color: 'var(--text-secondary)' }}>{t.ai_review.what_went_well}</span>
                        </div>
                      )}
                      {t.ai_review.mistakes && (
                        <div>
                          <strong style={{ color: 'var(--trade-loss)', fontSize: '11px', textTransform: 'uppercase', display: 'block', marginBottom: '2px' }}>Mistakes</strong>
                          <span style={{ color: 'var(--text-secondary)' }}>{t.ai_review.mistakes}</span>
                        </div>
                      )}
                      {t.ai_review.suggestions && (
                        <div>
                          <strong style={{ color: 'var(--accent-primary)', fontSize: '11px', textTransform: 'uppercase', display: 'block', marginBottom: '2px' }}>Suggestions</strong>
                          <span style={{ color: 'var(--text-secondary)' }}>{t.ai_review.suggestions}</span>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

// ── main page ─────────────────────────────────────────────────────────────────

const CalendarPage = () => {
  const { trades, loadingTrades } = useTrades();

  const now = new Date();
  const [year, setYear]   = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth());
  const [selectedDate, setSelectedDate] = useState(null);

  // Group trades by date string
  const tradesByDate = useMemo(() => {
    const map = {};
    for (const t of trades) {
      const key = String(t.date); // "YYYY-MM-DD"
      if (!map[key]) map[key] = [];
      map[key].push(t);
    }
    return map;
  }, [trades]);

  const calendarDays = useMemo(() => buildCalendarDays(year, month), [year, month]);

  const prevMonth = () => {
    if (month === 0) { setMonth(11); setYear(y => y - 1); }
    else setMonth(m => m - 1);
  };
  const nextMonth = () => {
    if (month === 11) { setMonth(0); setYear(y => y + 1); }
    else setMonth(m => m + 1);
  };
  const goToday = () => { setYear(now.getFullYear()); setMonth(now.getMonth()); };

  // Month-level stats
  const monthTrades = useMemo(() => {
    const prefix = `${year}-${String(month + 1).padStart(2, '0')}`;
    return trades.filter(t => String(t.date).startsWith(prefix));
  }, [trades, year, month]);

  const monthPnl    = monthTrades.reduce((s, t) => s + (Number(t.pnl) || 0), 0);
  const monthWins   = monthTrades.filter(t => t.result === 'Win').length;
  const monthLosses = monthTrades.filter(t => t.result === 'Loss').length;

  // Trades for the selected day
  const selectedTrades = selectedDate ? (tradesByDate[selectedDate] || []) : [];

  if (loadingTrades) {
    return <div style={{ padding: 48, textAlign: 'center', color: 'var(--text-secondary)' }}>Loading calendar...</div>;
  }

  return (
    <div className="page-container">
      <div className="page-header">
        <div>
          <h1 className="page-title">Trade Calendar</h1>
          <p className="page-subtitle">Visualise your trading activity day by day.</p>
        </div>
      </div>

      {/* Month controls */}
      <div className="cal-controls">
        <button className="cal-nav-btn" onClick={prevMonth}><ChevronLeft size={20} /></button>
        <div className="cal-month-label">
          <h2>{MONTHS[month]} {year}</h2>
          <button className="cal-today-btn" onClick={goToday}>Today</button>
        </div>
        <button className="cal-nav-btn" onClick={nextMonth}><ChevronRight size={20} /></button>
      </div>

      {/* Month summary strip */}
      <div className="cal-summary-strip">
        <div className="cal-summary-item">
          <span className="cal-summary-label">Trades</span>
          <span className="cal-summary-value">{monthTrades.length}</span>
        </div>
        <div className="cal-summary-item">
          <span className="cal-summary-label">Wins</span>
          <span className="cal-summary-value text-profit">{monthWins}</span>
        </div>
        <div className="cal-summary-item">
          <span className="cal-summary-label">Losses</span>
          <span className="cal-summary-value text-loss">{monthLosses}</span>
        </div>
        <div className="cal-summary-item">
          <span className="cal-summary-label">Net P&L</span>
          <span className={`cal-summary-value ${monthPnl >= 0 ? 'text-profit' : 'text-loss'}`}>
            {monthPnl >= 0 ? '+' : ''}${fmt(monthPnl)}
          </span>
        </div>
      </div>

      {/* Calendar grid */}
      <div className="cal-grid-wrap bg-panel">
        <div className="cal-weekday-row">
          {WEEKDAYS.map(d => <div key={d} className="cal-weekday">{d}</div>)}
        </div>
        <div className="cal-grid">
          {calendarDays.map((day, idx) => {
            const key = day ? dateKey(year, month, day) : `blank-${idx}`;
            const dayTrades = day ? (tradesByDate[key] || []) : [];
            const dayPnl = dayTrades.reduce((s, t) => s + (Number(t.pnl) || 0), 0);
            return (
              <DayCell
                key={key}
                day={day}
                trades={dayTrades}
                totalPnl={dayPnl}
                onClick={() => setSelectedDate(key)}
              />
            );
          })}
        </div>
      </div>

      {/* Day detail drawer */}
      {selectedDate && selectedTrades.length > 0 && (
        <DayDrawer
          dateStr={selectedDate}
          trades={selectedTrades}
          onClose={() => setSelectedDate(null)}
        />
      )}
    </div>
  );
};

export default CalendarPage;
