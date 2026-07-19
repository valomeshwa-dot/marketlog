import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  X, Save, Trash2, CheckCircle2, TrendingUp, TrendingDown,
  DollarSign, Calendar, Clock, Briefcase, Tag, Image as ImageIcon,
  ChevronDown, UploadCloud, ZoomIn, RefreshCw
} from 'lucide-react';
import { useTrades } from '../contexts/TradeContext';
import { useFundedAccounts } from '../contexts/FundedAccountContext';
import { calculateRiskAmount, calculateRiskPercent } from '../utils/riskCalc';
import './EditTradeModal.css';

// ─── Constants ────────────────────────────────────────────────────────────────
const TAGS = ['A+', 'FOMO', 'News', 'SMC', 'ICT', 'Liquidity Sweep', 'Breakout', 'Pullback', 'Overtrading', 'Revenge'];
const SESSIONS = ['Tokyo', 'London', 'New York', 'Crypto'];
const STRATEGIES = ['Breakout', 'Mean Reversion', 'Trend Following', 'Scalping', 'SMC', 'ICT', 'Reversal', 'Continuation'];
const PAIRS = ['EURUSD', 'GBPUSD', 'USDJPY', 'XAUUSD', 'BTCUSD', 'US100', 'US30', 'AUDUSD', 'NZDUSD', 'USDCAD', 'USDCHF'];

const toNum = (v) => {
  if (v === '' || v == null) return null;
  const n = parseFloat(v);
  return isFinite(n) ? n : null;
};

const fmt = (n, d = 2) => Number(n || 0).toLocaleString(undefined, { minimumFractionDigits: d, maximumFractionDigits: d });

// ─── EditTradeModal ───────────────────────────────────────────────────────────
const EditTradeModal = ({ trade, onClose }) => {
  const { updateTrade, deleteTrade } = useTrades();
  const { accounts } = useFundedAccounts();

  const [form, setForm] = useState({
    ...trade,
    brokerage_fee: trade.brokerage_fee !== undefined && trade.brokerage_fee !== null ? trade.brokerage_fee : 0,
    // Backward compat: if trade has no lot_size, keep stored risk_amount as-is
    lot_size: trade.lot_size !== undefined && trade.lot_size !== null ? trade.lot_size : '',
  });
  const [manualBalance, setManualBalance] = useState('');
  const [status, setStatus] = useState('idle'); // idle | saving | success | deleting
  const [showAccDrop, setShowAccDrop] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [imageViewOpen, setImageViewOpen] = useState(false);

  const fileInputRef = useRef(null);
  const accDropRef = useRef(null);
  const modalRef = useRef(null);

  // ── 1. Auto-calculate RR from Entry / SL / TP ──
  useEffect(() => {
    const en = toNum(form.entry);
    const sl = toNum(form.stop_loss);
    const tp = toNum(form.take_profit);
    if (en && sl && tp && en !== sl) {
      const risk = Math.abs(en - sl);
      const reward = Math.abs(tp - en);
      if (risk > 0) {
        setForm(p => ({ ...p, rr: (reward / risk).toFixed(2) }));
      }
    }
  }, [form.entry, form.stop_loss, form.take_profit]);

  // ── 2. Auto-calculate Risk Amount if lot_size is provided ──
  // Falls back to stored risk_amount for backward compat (trades without lot_size)
  const calcRiskAmount = (() => {
    const lotSize = toNum(form.lot_size);
    const entry   = toNum(form.entry);
    const sl      = toNum(form.stop_loss);
    if (form.pair && lotSize !== null && lotSize > 0 && entry !== null && sl !== null) {
      return calculateRiskAmount({ pair: form.pair, entry, sl, lotSize });
    }
    return toNum(form.risk_amount); // backward compat
  })();

  // ── 3. Resolve account balance ──
  const activeAcc = accounts.find(a => a.id === form.funded_account_id);
  const accountBalance = (() => {
    if (activeAcc) {
      return (Number(activeAcc.starting_balance) || Number(activeAcc.account_size) || 0)
           + (Number(activeAcc.current_overall_pnl) || 0);
    }
    return toNum(manualBalance) || null;
  })();

  // ── 4. Auto-calculate Risk % ──
  const calcRiskPercent = calculateRiskPercent(calcRiskAmount, accountBalance);

  // ── 5. Derived Net P&L ──
  const calcPnl = (() => {
    const risk      = calcRiskAmount;
    const rrVal     = toNum(form.rr);
    const brokerage = toNum(form.brokerage_fee) || 0;
    const { result } = form;
    if (result === 'Pending') return null;
    if (result === 'Breakeven') return parseFloat((0 - brokerage).toFixed(2));
    if (risk === null) return null;
    if (result === 'Win') return rrVal === null ? null : parseFloat(((risk * rrVal) - brokerage).toFixed(2));
    if (result === 'Loss') return parseFloat((-Math.abs(risk) - brokerage).toFixed(2));
    return null;
  })();

  const pnlClass = calcPnl === null ? '' : calcPnl > 0 ? 'profit' : calcPnl < 0 ? 'loss' : 'neutral';
  const pnlDisplay = (() => {
    if (form.result === 'Pending') return '—';
    if (calcPnl === null) return '—';
    return calcPnl >= 0 ? `+$${fmt(calcPnl)}` : `-$${fmt(Math.abs(calcPnl))}`;
  })();
  const fmt2 = (n) => Number(n || 0).toFixed(2);

  // ── Close dropdown on outside click ──
  useEffect(() => {
    const handler = (e) => {
      if (accDropRef.current && !accDropRef.current.contains(e.target)) {
        setShowAccDrop(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  // ── Paste image anywhere in modal ──
  useEffect(() => {
    const handler = (e) => {
      for (const item of (e.clipboardData?.items || [])) {
        if (item.type.startsWith('image/')) {
          const file = item.getAsFile();
          const reader = new FileReader();
          reader.onloadend = () => setForm(p => ({ ...p, screenshot_url: reader.result }));
          reader.readAsDataURL(file);
        }
      }
    };
    document.addEventListener('paste', handler);
    return () => document.removeEventListener('paste', handler);
  }, []);

  // ── Keyboard: Escape to close ──
  useEffect(() => {
    const handler = (e) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, [onClose]);

  // ── Handlers ──
  const set = (field, val) => setForm(p => ({ ...p, [field]: val }));

  const handleChange = (e) => {
    const { name, value } = e.target;
    set(name, value);
  };

  const toggleTag = (tag) => {
    const notes = form.notes || '';
    if (notes.includes(`[${tag}]`)) {
      set('notes', notes.replace(`[${tag}]`, '').trim());
    } else {
      set('notes', (notes + ` [${tag}]`).trim());
    }
  };

  const handleImageFile = (file) => {
    if (!file || !file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onloadend = () => setForm(p => ({ ...p, screenshot_url: reader.result }));
    reader.readAsDataURL(file);
  };

  const handleDrop = useCallback((e) => {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (file) handleImageFile(file);
  }, []);

  // ── Save ──
  const handleSave = async () => {
    setStatus('saving');
    const lotSize = toNum(form.lot_size);
    const payload = {
      ...form,
      lot_size:      lotSize,
      // If lot_size provided, store the auto-calculated values; else keep stored values
      risk_amount:   calcRiskAmount,
      risk_percent:  calcRiskPercent !== null ? calcRiskPercent : toNum(form.risk_percent),
      brokerage_fee: toNum(form.brokerage_fee) || 0,
    };
    // Always use auto-calculated P&L as the source of truth
    if (calcPnl !== null) payload.pnl = calcPnl;
    delete payload.ai_review; // Let backend regenerate
    const res = await updateTrade(trade.id, payload);
    if (res.success) {
      setStatus('success');
      setTimeout(onClose, 1600);
    } else {
      alert('Failed to update trade.');
      setStatus('idle');
    }
  };

  // ── Delete ──
  const handleDelete = async () => {
    if (!window.confirm('Delete this trade? This cannot be undone.')) return;
    setStatus('deleting');
    await deleteTrade(trade.id);
    onClose();
  };

  // ── Active account info — derived in calc section above ──

  return (
    <div className="etm-overlay" onClick={onClose}>
      <div
        className="etm-modal"
        ref={modalRef}
        onClick={e => e.stopPropagation()}
      >

        {/* ── FIXED HEADER ── */}
        <div className="etm-header">
          <div>
            <h2 className="etm-title">Edit Trade</h2>
            <p className="etm-subtitle">Changes save instantly. AI review regenerates automatically.</p>
          </div>
          <button className="etm-close" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        {/* ── SUCCESS STATE ── */}
        {status === 'success' ? (
          <div className="etm-success">
            <div className="etm-success-icon">
              <CheckCircle2 size={32} />
            </div>
            <h3 style={{ fontSize: '20px', color: '#fff', fontWeight: 700, margin: 0 }}>Trade Updated</h3>
            <p style={{ color: 'var(--text-secondary)', margin: 0, fontSize: '14px' }}>
              All dashboards refreshed instantly.
            </p>
          </div>
        ) : (

          /* ── SCROLLABLE BODY ── */
          <div className="etm-body">

            {/* ═══ SECTION 1: Basic Details ═══ */}
            <div className="etm-section">
              <div className="etm-section-label"><Calendar size={13} /> Basic Details</div>
              <div className="etm-grid-4">

                {/* Date */}
                <div className="etm-group">
                  <label className="etm-label">Date</label>
                  <div className="etm-input-wrap">
                    <Calendar size={15} className="etm-input-icon" />
                    <input
                      type="date"
                      name="date"
                      value={form.date || ''}
                      onChange={handleChange}
                      className="etm-input"
                    />
                  </div>
                </div>

                {/* Time */}
                <div className="etm-group">
                  <label className="etm-label">Time</label>
                  <div className="etm-input-wrap">
                    <Clock size={15} className="etm-input-icon" />
                    <input
                      type="time"
                      name="time"
                      value={form.time || ''}
                      onChange={handleChange}
                      className="etm-input"
                    />
                  </div>
                </div>

                {/* Pair */}
                <div className="etm-group">
                  <label className="etm-label">Asset / Pair</label>
                  <input
                    type="text"
                    list="etm-pairs"
                    name="pair"
                    value={form.pair || ''}
                    onChange={handleChange}
                    className="etm-input"
                    placeholder="e.g. XAUUSD"
                    style={{ paddingLeft: '14px' }}
                  />
                  <datalist id="etm-pairs">
                    {PAIRS.map(p => <option key={p} value={p} />)}
                  </datalist>
                </div>

                {/* Session */}
                <div className="etm-group">
                  <label className="etm-label">Session</label>
                  <select name="session" value={form.session || ''} onChange={handleChange} className="etm-select" style={{ paddingLeft: '14px' }}>
                    <option value="">Select session...</option>
                    {SESSIONS.map(s => <option key={s} value={s}>{s}</option>)}
                  </select>
                </div>
              </div>

              {/* Direction + Strategy on a 2-col row */}
              <div className="etm-grid-2" style={{ marginTop: '16px' }}>
                <div className="etm-group">
                  <label className="etm-label">Direction</label>
                  <div className="etm-direction-group">
                    <button
                      type="button"
                      className={`etm-dir-btn buy${form.type === 'Buy' ? ' active' : ''}`}
                      onClick={() => set('type', 'Buy')}
                    >
                      <TrendingUp size={16} /> BUY
                    </button>
                    <button
                      type="button"
                      className={`etm-dir-btn sell${form.type === 'Sell' ? ' active' : ''}`}
                      onClick={() => set('type', 'Sell')}
                    >
                      <TrendingDown size={16} /> SELL
                    </button>
                  </div>
                </div>

                <div className="etm-group">
                  <label className="etm-label">Strategy</label>
                  <input
                    type="text"
                    list="etm-strats"
                    name="strategy"
                    value={form.strategy || ''}
                    onChange={handleChange}
                    className="etm-input"
                    placeholder="Search or type custom..."
                    style={{ paddingLeft: '14px' }}
                  />
                  <datalist id="etm-strats">
                    {STRATEGIES.map(s => <option key={s} value={s} />)}
                  </datalist>
                </div>
              </div>
            </div>

            {/* ═══ SECTION 2: Funded Account ═══ */}
            <div className="etm-section">
              <div className="etm-section-label"><Briefcase size={13} /> Funded Account</div>

              {/* Custom dropdown */}
              <div className="etm-group" style={{ position: 'relative' }} ref={accDropRef}>
                <label className="etm-label">Linked Account</label>
                <div
                  className={`etm-acc-trigger${showAccDrop ? ' open' : ''}`}
                  onClick={() => setShowAccDrop(s => !s)}
                  role="button"
                >
                  <Briefcase size={15} style={{ color: 'var(--text-secondary)', marginRight: '10px', flexShrink: 0 }} />
                  <span style={{ flex: 1, color: activeAcc ? '#fff' : 'var(--text-secondary)' }}>
                    {activeAcc ? `${activeAcc.account_name} — ${activeAcc.broker}` : '— Personal / No account —'}
                  </span>
                  <ChevronDown size={14} style={{ color: 'var(--text-secondary)', flexShrink: 0, transition: 'transform 0.2s', transform: showAccDrop ? 'rotate(180deg)' : 'none' }} />
                </div>

                {showAccDrop && (
                  <div className="etm-acc-dropdown">
                    <div
                      className={`etm-acc-option${!form.funded_account_id ? ' selected' : ''}`}
                      onClick={() => { set('funded_account_id', null); setShowAccDrop(false); }}
                    >
                      <span style={{ color: 'var(--text-secondary)' }}>— Personal / No account —</span>
                    </div>
                    {accounts.map(acc => (
                      <div
                        key={acc.id}
                        className={`etm-acc-option${form.funded_account_id === acc.id ? ' selected' : ''}`}
                        onClick={() => { set('funded_account_id', acc.id); setShowAccDrop(false); }}
                      >
                        <div style={{ flex: 1 }}>
                          <div style={{ fontWeight: 600, fontSize: '14px' }}>{acc.account_name}</div>
                          <div style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>
                            {acc.broker} • {acc.phase} • Balance: ${fmt((Number(acc.starting_balance) || Number(acc.account_size)) + (Number(acc.current_overall_pnl) || 0))}
                          </div>
                        </div>
                        <span className="etm-acc-badge">{acc.status}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Account summary when one is selected */}
              {activeAcc && (
                <div style={{
                  marginTop: '14px',
                  background: 'linear-gradient(145deg, rgba(30,34,45,0.8), rgba(20,22,30,0.9))',
                  border: '1px solid rgba(41,98,255,0.25)',
                  borderRadius: '10px',
                  padding: '14px 16px',
                  display: 'grid',
                  gridTemplateColumns: 'repeat(3, 1fr)',
                  gap: '12px',
                }}>
                  {[
                    { label: 'Current Balance', val: `$${fmt((Number(activeAcc.starting_balance) || Number(activeAcc.account_size)) + (Number(activeAcc.current_overall_pnl) || 0))}`, col: '#fff' },
                    { label: 'Target Remaining', val: `$${fmt(Math.max(0, (Number(activeAcc.account_size) * (Number(activeAcc.profit_target_pct) / 100)) - (Number(activeAcc.current_overall_pnl) || 0)))}`, col: 'var(--trade-profit)' },
                    { label: 'Daily DD Left', val: `$${fmt(Math.max(0, (Number(activeAcc.starting_balance) * (Number(activeAcc.max_daily_dd_pct) / 100)) + (Number(activeAcc.current_daily_pnl) || 0)))}`, col: 'var(--trade-loss)' },
                  ].map(({ label, val, col }) => (
                    <div key={label}>
                      <div style={{ fontSize: '10px', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.7px', marginBottom: '4px' }}>{label}</div>
                      <div style={{ fontSize: '15px', fontWeight: 700, color: col }}>{val}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* ═══ SECTION 3: Trade Parameters ═══ */}
            <div className="etm-section">
              <div className="etm-section-label"><DollarSign size={13} /> Trade Parameters</div>
              <div className="etm-grid-3">
                {[
                  { label: 'Entry Price', name: 'entry' },
                  { label: 'Stop Loss',   name: 'stop_loss' },
                  { label: 'Take Profit', name: 'take_profit' },
                ].map(({ label, name }) => (
                  <div className="etm-group" key={name}>
                    <label className="etm-label">{label}</label>
                    <div className="etm-input-wrap">
                      <DollarSign size={14} className="etm-input-icon" />
                      <input
                        type="number"
                        step="any"
                        name={name}
                        value={form[name] || ''}
                        onChange={handleChange}
                        className="etm-input"
                        placeholder="0.00"
                      />
                    </div>
                  </div>
                ))}
              </div>

              {/* Calculated RR display */}
              {form.rr && (
                <div style={{
                  marginTop: '14px',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '8px',
                  background: 'rgba(41,98,255,0.08)',
                  border: '1px solid rgba(41,98,255,0.25)',
                  borderRadius: '8px',
                  padding: '8px 14px',
                  fontSize: '13px',
                  color: 'var(--accent-primary)',
                  fontWeight: 600,
                }}>
                  <span style={{ color: 'var(--text-secondary)', fontWeight: 400 }}>Calculated RR</span>
                  &nbsp;1 : {form.rr}
                </div>
              )}
            </div>

            {/* ═══ SECTION 4: Risk Management ═══ */}
            <div className="etm-section">
              <div className="etm-section-label">Risk Management</div>

              {/* Lot Size — primary input */}
              <div className="etm-grid-2">
                <div className="etm-group">
                  <label className="etm-label">Lot Size</label>
                  <input
                    type="number"
                    step="any"
                    name="lot_size"
                    value={form.lot_size !== undefined && form.lot_size !== null ? form.lot_size : ''}
                    onChange={handleChange}
                    className="etm-input"
                    placeholder="0.01"
                    style={{ paddingLeft: '14px' }}
                  />
                </div>
                <div className="etm-group">
                  <label className="etm-label">RR Ratio</label>
                  <input
                    type="number"
                    step="any"
                    name="rr"
                    value={form.rr || ''}
                    onChange={handleChange}
                    className="etm-input"
                    placeholder="auto"
                    style={{ paddingLeft: '14px', color: 'var(--accent-primary)', fontWeight: 700 }}
                  />
                </div>
              </div>

              {/* If no funded account, allow manual balance for Risk % calc */}
              {!activeAcc && (
                <div className="etm-group" style={{ marginTop: '14px' }}>
                  <label className="etm-label">Account Balance <span style={{ opacity: 0.6, fontWeight: 400 }}>— for Risk % calc</span></label>
                  <div className="etm-input-wrap">
                    <DollarSign size={14} className="etm-input-icon" />
                    <input
                      type="number"
                      step="any"
                      value={manualBalance}
                      onChange={e => setManualBalance(e.target.value)}
                      className="etm-input"
                      placeholder="e.g. 10000"
                    />
                  </div>
                </div>
              )}

              {/* Auto-calculated read-only cards */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '10px', marginTop: '16px' }}>
                {[
                  { label: 'Risk Amount', val: calcRiskAmount !== null ? `$${fmt2(calcRiskAmount)}` : '—', col: calcRiskAmount ? 'var(--trade-loss)' : '#fff' },
                  { label: 'Risk %',      val: calcRiskPercent !== null ? `${calcRiskPercent}%` : '—', col: calcRiskPercent ? 'var(--trade-loss)' : '#fff' },
                  { label: 'RR',          val: form.rr ? `1:${form.rr}` : '—', col: '#fff' },
                  { label: 'Net P&L',     val: pnlDisplay, col: calcPnl !== null && calcPnl >= 0 ? 'var(--trade-profit)' : calcPnl !== null ? 'var(--trade-loss)' : '#fff' },
                ].map(({ label, val, col }) => (
                  <div key={label} style={{ background: 'rgba(255,255,255,0.03)', borderRadius: '8px', padding: '10px 12px', borderLeft: '3px solid var(--accent-primary)' }}>
                    <div style={{ fontSize: '10px', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.7px', marginBottom: '4px' }}>{label}</div>
                    <div style={{ fontSize: '14px', fontWeight: 700, color: col }}>{val}</div>
                  </div>
                ))}
              </div>

              {/* Brokerage Fee */}
              <div className="etm-grid-2" style={{ marginTop: '16px' }}>
                <div className="etm-group">
                  <label className="etm-label">Brokerage Fee ($)</label>
                  <div className="etm-input-wrap">
                    <DollarSign size={14} className="etm-input-icon" />
                    <input
                      type="number"
                      step="any"
                      name="brokerage_fee"
                      value={form.brokerage_fee !== undefined && form.brokerage_fee !== null ? form.brokerage_fee : '0'}
                      onChange={handleChange}
                      className="etm-input"
                      placeholder="0.00"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* ═══ SECTION 5: Outcome ═══ */}
            <div className="etm-section">
              <div className="etm-section-label">Outcome</div>
              <div className="etm-grid-2">
                <div className="etm-group">
                  <label className="etm-label">Result</label>
                  <select name="result" value={form.result || ''} onChange={handleChange} className="etm-select" style={{ paddingLeft: '14px' }}>
                    <option value="Pending">Pending / Open</option>
                    <option value="Win">Win</option>
                    <option value="Loss">Loss</option>
                    <option value="Breakeven">Breakeven</option>
                  </select>
                </div>

                {/* Auto-calculated P&L display */}
                <div className="etm-group">
                  <label className="etm-label">Net P&L <span style={{ textTransform: 'none', fontWeight: 400, fontSize: '10px', opacity: 0.7 }}>— auto</span></label>
                  <div className={`etm-pnl-display ${pnlClass}`}>
                    <span className="etm-pnl-label">Calculated from Risk × RR</span>
                    <span className={`etm-pnl-val ${pnlClass}`}>{pnlDisplay}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* ═══ SECTION 6: Journal & Notes ═══ */}
            <div className="etm-section">
              <div className="etm-section-label"><Tag size={13} /> Journal Notes</div>

              {/* Quick Tags */}
              <div className="etm-tags" style={{ marginBottom: '14px' }}>
                {TAGS.map(tag => (
                  <span
                    key={tag}
                    className={`etm-tag${(form.notes || '').includes(`[${tag}]`) ? ' active' : ''}`}
                    onClick={() => toggleTag(tag)}
                  >
                    {tag}
                  </span>
                ))}
              </div>

              <textarea
                name="notes"
                value={form.notes || ''}
                onChange={handleChange}
                className="etm-textarea"
                placeholder="Record your rationale, emotions, mistakes, and lessons learned..."
                style={{ minHeight: '140px' }}
              />
            </div>

            {/* ═══ SECTION 7: Screenshot ═══ */}
            <div className="etm-section">
              <div className="etm-section-label"><ImageIcon size={13} /> Chart Screenshot</div>

              <div
                className={`etm-screenshot-zone${dragOver ? ' drag-over' : ''}`}
                onDragOver={e => { e.preventDefault(); setDragOver(true); }}
                onDragLeave={() => setDragOver(false)}
                onDrop={handleDrop}
                onClick={() => !form.screenshot_url && fileInputRef.current?.click()}
              >
                {form.screenshot_url ? (
                  <div className="etm-screenshot-preview">
                    <img src={form.screenshot_url} alt="Trade screenshot" />
                    <div className="etm-screenshot-actions">
                      <button
                        className="etm-screenshot-action-btn replace"
                        onClick={e => { e.stopPropagation(); fileInputRef.current?.click(); }}
                      >
                        <RefreshCw size={12} /> Replace
                      </button>
                      <button
                        className="etm-screenshot-action-btn remove"
                        onClick={e => { e.stopPropagation(); set('screenshot_url', null); }}
                      >
                        <Trash2 size={12} /> Remove
                      </button>
                      <button
                        className="etm-screenshot-action-btn replace"
                        onClick={e => { e.stopPropagation(); setImageViewOpen(true); }}
                      >
                        <ZoomIn size={12} /> Full Size
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="etm-screenshot-empty">
                    <UploadCloud size={36} color="var(--text-secondary)" />
                    <span>Click to upload or drag & drop</span>
                    <small>Paste with Ctrl+V also works · PNG, JPG, WebP</small>
                  </div>
                )}
              </div>

              <input
                type="file"
                accept="image/*"
                ref={fileInputRef}
                style={{ display: 'none' }}
                onChange={e => { const f = e.target.files?.[0]; if (f) handleImageFile(f); }}
              />
            </div>

          </div>
        )}

        {/* ── FIXED FOOTER ── */}
        {status !== 'success' && (
          <div className="etm-footer">
            {/* Delete — left */}
            <button
              className="etm-btn del"
              onClick={handleDelete}
              disabled={status === 'saving' || status === 'deleting'}
            >
              {status === 'deleting' ? <span className="etm-spinner" /> : <Trash2 size={15} />}
              Delete Trade
            </button>

            {/* Cancel + Save — right */}
            <div className="etm-footer-right">
              <button
                className="etm-btn cancel"
                onClick={onClose}
                disabled={status === 'saving'}
              >
                Cancel
              </button>
              <button
                className="etm-btn save"
                onClick={handleSave}
                disabled={status === 'saving'}
              >
                {status === 'saving'
                  ? <><span className="etm-spinner" /> Saving...</>
                  : <><Save size={15} /> Save Changes</>
                }
              </button>
            </div>
          </div>
        )}
      </div>

      {/* ── Full-Size Image Lightbox ── */}
      {imageViewOpen && form.screenshot_url && (
        <div
          style={{
            position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.92)',
            zIndex: 10000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '20px',
          }}
          onClick={() => setImageViewOpen(false)}
        >
          <img
            src={form.screenshot_url}
            alt="Full size"
            style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain', borderRadius: '8px' }}
          />
          <button
            style={{
              position: 'absolute', top: '20px', right: '20px',
              background: 'rgba(255,255,255,0.12)', border: '1px solid rgba(255,255,255,0.2)',
              color: '#fff', borderRadius: '10px', width: '40px', height: '40px',
              display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer',
            }}
            onClick={() => setImageViewOpen(false)}
          >
            <X size={18} />
          </button>
        </div>
      )}
    </div>
  );
};

export default EditTradeModal;
