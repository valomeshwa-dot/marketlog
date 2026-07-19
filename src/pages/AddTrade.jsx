import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useTrades } from '../contexts/TradeContext';
import { useFundedAccounts } from '../contexts/FundedAccountContext';
import { calculateRiskAmount, calculateRiskPercent } from '../utils/riskCalc';
import { 
  Calendar as CalIcon, Clock, ChevronDown, ChevronLeft, ChevronRight, CheckCircle, 
  UploadCloud, Tag, Plus, TrendingUp, TrendingDown, Crosshair, DollarSign, Briefcase, Search
} from 'lucide-react';
import './AddTrade.css';

const SYMBOLS = [
  { pair: 'EURUSD', flag: '🇺🇸', type: 'Forex' },
  { pair: 'GBPUSD', flag: '🇺🇸', type: 'Forex' },
  { pair: 'USDJPY', flag: '🇺🇸', type: 'Forex' },
  { pair: 'AUDUSD', flag: '🇺🇸', type: 'Forex' },
  { pair: 'NZDUSD', flag: '🇺🇸', type: 'Forex' },
  { pair: 'USDCAD', flag: '🇺🇸', type: 'Forex' },
  { pair: 'USDCHF', flag: '🇺🇸', type: 'Forex' },
  { pair: 'XAUUSD', flag: '🥇', type: 'Gold' },
  { pair: 'XAGUSD', flag: '🥈', type: 'Silver' },
  { pair: 'US100',  flag: '📈', type: 'Nasdaq' },
  { pair: 'US30',   flag: '📈', type: 'Dow Jones' },
  { pair: 'US500',  flag: '📈', type: 'S&P500' },
  { pair: 'GER40',  flag: '📈', type: 'Indices' },
  { pair: 'BTCUSD', flag: '₿', type: 'Bitcoin' },
  { pair: 'ETHUSD', flag: 'Ξ', type: 'Ethereum' },
  { pair: 'SOLUSD', flag: '☀️', type: 'Crypto' },
];

const SESSIONS = ['Tokyo', 'London', 'New York', 'Crypto'];
const TAGS = ['A+', 'FOMO', 'News', 'SMC', 'ICT', 'Liquidity Sweep', 'Breakout', 'Pullback', 'Overtrading', 'Revenge'];
const STRATEGIES = ['Breakout', 'Mean Reversion', 'Trend Following', 'Scalping', 'SMC', 'ICT'];

const toNum = (val) => {
  if (val === '' || val === null || val === undefined) return null;
  const n = parseFloat(val);
  return isFinite(n) ? n : null;
};

const formatDate = (dateStr) => {
  if (!dateStr) return '';
  const [y, m, d] = dateStr.split('-');
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${d} ${months[parseInt(m, 10) - 1]} ${y}`;
};

const AddTrade = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { addTrade } = useTrades();
  const { accounts } = useFundedAccounts();
  const [loading, setLoading] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);

  // Form State
  const [formData, setFormData] = useState({
    date: new Date().toISOString().slice(0, 10),
    time: new Date().toTimeString().slice(0, 5),
    pair: '',
    type: 'Buy',
    session: '',
    strategy: '',
    entry: '',
    stop_loss: '',
    take_profit: '',
    lot_size: '',
    brokerage_fee: '0',
    result: 'Pending',
    pnl: '',
    notes: '',
    funded_account_id: new URLSearchParams(location.search).get('account') || '',
  });

  // Separate manual balance state — used when no funded account is selected
  const [manualBalance, setManualBalance] = useState('');

  // UI State
  const [showPairDrop, setShowPairDrop] = useState(false);
  const [pairSearch, setPairSearch] = useState('');
  
  const [showStratDrop, setShowStratDrop] = useState(false);
  const [stratSearch, setStratSearch] = useState('');
  
  const [showAccountDrop, setShowAccountDrop] = useState(false);

  const [showDatePicker, setShowDatePicker] = useState(false);
  const [calMonth, setCalMonth] = useState(new Date().getMonth());
  const [calYear, setCalYear] = useState(new Date().getFullYear());

  const [showTimePicker, setShowTimePicker] = useState(false);

  const [screenshotPreview, setScreenshotPreview] = useState(null);

  const wrapperRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target)) {
        setShowPairDrop(false);
        setShowStratDrop(false);
        setShowAccountDrop(false);
        setShowDatePicker(false);
        setShowTimePicker(false);
      }
    };
    
    const handlePaste = (e) => {
      const items = (e.clipboardData || e.originalEvent.clipboardData).items;
      for (const item of items) {
        if (item.type.indexOf('image') === 0) {
          const file = item.getAsFile();
          const reader = new FileReader();
          reader.onloadend = () => setScreenshotPreview(reader.result);
          reader.readAsDataURL(file);
        }
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('paste', handlePaste);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('paste', handlePaste);
    };
  }, []);

  // ── Auto Calculations ──────────────────────────────────────────────────────

  // 1. Auto-calculate RR from Entry / SL / TP
  useEffect(() => {
    const entry = toNum(formData.entry);
    const sl = toNum(formData.stop_loss);
    const tp = toNum(formData.take_profit);

    if (entry !== null && sl !== null && tp !== null && entry !== sl) {
      const risk   = Math.abs(entry - sl);
      const reward = Math.abs(tp - entry);
      if (risk > 0) {
        setFormData(prev => ({ ...prev, rr: (reward / risk).toFixed(2) }));
      }
    } else if (!formData.entry || !formData.stop_loss || !formData.take_profit) {
      setFormData(prev => ({ ...prev, rr: '' }));
    }
  }, [formData.entry, formData.stop_loss, formData.take_profit]);

  // 2. Auto-calculate Risk Amount from Entry / SL / Lot Size / Pair
  const calcRiskAmount = (() => {
    const entry   = toNum(formData.entry);
    const sl      = toNum(formData.stop_loss);
    const lotSize = toNum(formData.lot_size);
    if (!formData.pair || entry === null || sl === null || lotSize === null || lotSize <= 0) return null;
    return calculateRiskAmount({ pair: formData.pair, entry, sl, lotSize });
  })();

  // 3. Resolve current account balance for Risk % calc
  const activeAcc = accounts.find(a => a.id === formData.funded_account_id);
  const accountBalance = (() => {
    if (activeAcc) {
      return (Number(activeAcc.starting_balance) || Number(activeAcc.account_size) || 0)
           + (Number(activeAcc.current_overall_pnl) || 0);
    }
    return toNum(manualBalance) || null;
  })();

  // 4. Auto-calculate Risk %
  const calcRiskPercent = calculateRiskPercent(calcRiskAmount, accountBalance);

  // 5. Derived Net P&L (uses calcRiskAmount, never the old manual risk_amount)
  const calcPnl = (() => {
    const risk      = calcRiskAmount;
    const rrVal     = toNum(formData.rr);
    const brokerage = toNum(formData.brokerage_fee) || 0;
    const { result } = formData;
    if (result === 'Pending') return null;
    if (result === 'Breakeven') return parseFloat((0 - brokerage).toFixed(2));
    if (risk === null) return null;
    if (result === 'Win') return rrVal === null ? null : parseFloat(((risk * rrVal) - brokerage).toFixed(2));
    if (result === 'Loss') return parseFloat((-Math.abs(risk) - brokerage).toFixed(2));
    return null;
  })();

  // Helper: format calcPnl for display
  const pnlDisplay = (() => {
    const { result, rr } = formData;
    if (result === 'Pending') return '';
    if (result === 'Win' && (toNum(rr) === null)) return 'Enter RR';
    if (calcPnl === null) return '—';
    if (calcPnl === 0) return '+$0.00';
    if (calcPnl >= 0) return `+$${calcPnl.toFixed(2)}`;
    return `-$${Math.abs(calcPnl).toFixed(2)}`;
  })();

  const fmt2 = (n) => Number(n || 0).toFixed(2);

  // ── Handlers ──
  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const setField = (name, value) => {
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const toggleTag = (tag) => {
    const currentNotes = formData.notes || '';
    if (currentNotes.includes(`#${tag}`)) {
      setField('notes', currentNotes.replace(`#${tag}`, '').trim());
    } else {
      setField('notes', (currentNotes + ` #${tag}`).trim());
    }
  };

  const handleScreenshotUpload = (e) => {
    const file = e.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => setScreenshotPreview(reader.result);
      reader.readAsDataURL(file);
    }
  };

  const handleSubmit = async (e) => {
    if (e) e.preventDefault();
    setLoading(true);

    const payload = {
      ...formData,
      entry:         toNum(formData.entry),
      stop_loss:     toNum(formData.stop_loss),
      take_profit:   toNum(formData.take_profit),
      lot_size:      toNum(formData.lot_size),
      risk_amount:   calcRiskAmount,          // always auto-calculated
      risk_percent:  calcRiskPercent,         // always auto-calculated
      rr:            toNum(formData.rr),
      brokerage_fee: toNum(formData.brokerage_fee) || 0,
      pnl:           calcPnl,                 // always derived
      funded_account_id: formData.funded_account_id || null,
    };

    const { success, error } = await addTrade(payload);

    if (success) {
      setShowSuccess(true);
      setTimeout(() => {
        setShowSuccess(false);
        navigate('/history');
      }, 2000);
    } else {
      alert(`Error adding trade: ${error?.message || 'Unknown error'}`);
    }
    setLoading(false);
  };

  // Filtered lists
  const filteredPairs = SYMBOLS.filter(s => s.pair.toLowerCase().includes(pairSearch.toLowerCase()));
  const filteredStrats = STRATEGIES.filter(s => s.toLowerCase().includes(stratSearch.toLowerCase()));

  // (activeAcc already derived above in auto-calc section)

  // Build Calendar Days
  const getDaysInMonth = (month, year) => {
    const d = new Date(year, month + 1, 0);
    return d.getDate();
  };
  const getFirstDayOfMonth = (month, year) => {
    const d = new Date(year, month, 1);
    return (d.getDay() + 6) % 7; // Mon=0
  };
  const calDays = [];
  const totalDays = getDaysInMonth(calMonth, calYear);
  const startOffset = getFirstDayOfMonth(calMonth, calYear);
  for (let i = 0; i < startOffset; i++) calDays.push(null);
  for (let i = 1; i <= totalDays; i++) calDays.push(i);

  const monthsList = ['January','February','March','April','May','June','July','August','September','October','November','December'];

  return (
    <div className="add-trade-container page-container" ref={wrapperRef}>
      
      <div className="page-header" style={{ marginBottom: '32px' }}>
        <div>
          <h1 className="page-title">New Execution</h1>
          <p className="page-subtitle">Log your trade into the premium journal.</p>
        </div>
      </div>

      <div className="flex flex-col gap-6">
        
        {/* ── Block 1: Basic Details ── */}
        <div className="premium-card">
          <div className="section-label">1. Basic Details</div>
          
          <div className="form-row" style={{ marginBottom: '24px' }}>
            {/* Custom Date Picker */}
            <div className="form-group flex-1" style={{ position: 'relative' }}>
              <label className="form-label" style={{ fontSize: '12px' }}>Date</label>
              <div className="custom-input-wrap clickable" onClick={() => setShowDatePicker(!showDatePicker)}>
                <CalIcon className="custom-input-icon" size={18} />
                <div className="custom-input" style={{ userSelect: 'none' }}>
                  {formatDate(formData.date)}
                </div>
              </div>
              
              {showDatePicker && (
                <div className="popup-container">
                  <div className="cal-header">
                    <button onClick={() => { if(calMonth===0) {setCalMonth(11);setCalYear(y=>y-1)} else setCalMonth(m=>m-1) }}><ChevronLeft size={16}/></button>
                    <span style={{ fontWeight: 600, color: '#fff', fontSize: '14px' }}>{monthsList[calMonth]} {calYear}</span>
                    <button onClick={() => { if(calMonth===11) {setCalMonth(0);setCalYear(y=>y+1)} else setCalMonth(m=>m+1) }}><ChevronRight size={16}/></button>
                  </div>
                  <div className="cal-grid">
                    {['Mo','Tu','We','Th','Fr','Sa','Su'].map(d => <div key={d} className="cal-day-label">{d}</div>)}
                    {calDays.map((d, i) => {
                      if (!d) return <div key={i} className="cal-day empty"></div>;
                      const dStr = `${calYear}-${String(calMonth+1).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
                      return (
                        <div key={i} className={`cal-day ${formData.date === dStr ? 'active' : ''}`} onClick={() => { setField('date', dStr); setShowDatePicker(false); }}>
                          {d}
                        </div>
                      );
                    })}
                  </div>
                  <div style={{ display: 'flex', gap: '8px', marginTop: '12px' }}>
                    <button className="pill flex-1" style={{ justifyContent: 'center' }} onClick={() => { setField('date', new Date().toISOString().slice(0,10)); setShowDatePicker(false); }}>Today</button>
                    <button className="pill flex-1" style={{ justifyContent: 'center' }} onClick={() => { const y = new Date(); y.setDate(y.getDate()-1); setField('date', y.toISOString().slice(0,10)); setShowDatePicker(false); }}>Yesterday</button>
                  </div>
                </div>
              )}
            </div>

            {/* Custom Time Picker */}
            <div className="form-group flex-1" style={{ position: 'relative' }}>
              <label className="form-label" style={{ fontSize: '12px' }}>Time</label>
              <div className="custom-input-wrap clickable" onClick={() => setShowTimePicker(!showTimePicker)}>
                <Clock className="custom-input-icon" size={18} />
                <div className="custom-input" style={{ userSelect: 'none' }}>
                  {formData.time}
                </div>
              </div>

              {showTimePicker && (
                <div className="popup-container">
                  <div style={{ fontWeight: 600, color: '#fff', marginBottom: '12px', textAlign: 'center' }}>Select Time</div>
                  <div className="time-cols">
                    <div className="time-col">
                      {Array.from({length: 24}).map((_, i) => {
                        const h = String(i).padStart(2,'0');
                        const isAct = formData.time.startsWith(h + ':');
                        return (
                          <button key={`h-${h}`} className={`time-btn ${isAct ? 'active' : ''}`} onClick={() => { setField('time', `${h}:${formData.time.split(':')[1]}`); }}>
                            {h}
                          </button>
                        );
                      })}
                    </div>
                    <div style={{ color: 'var(--text-secondary)', alignSelf: 'center', fontSize: '20px' }}>:</div>
                    <div className="time-col">
                      {Array.from({length: 60}).map((_, i) => {
                        const m = String(i).padStart(2,'0');
                        const isAct = formData.time.endsWith(':' + m);
                        return (
                          <button key={`m-${m}`} className={`time-btn ${isAct ? 'active' : ''}`} onClick={() => { setField('time', `${formData.time.split(':')[0]}:${m}`); }}>
                            {m}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  <button className="pill" style={{ width: '100%', justifyContent: 'center', marginTop: '16px' }} onClick={() => setShowTimePicker(false)}>Done</button>
                </div>
              )}
            </div>
          </div>

          <div className="form-row">
            <div className="form-group flex-1" style={{ position: 'relative' }}>
              <label className="form-label" style={{ fontSize: '12px' }}>Asset</label>
              <div className="custom-input-wrap" onClick={() => setShowPairDrop(true)}>
                <Search className="custom-input-icon" size={18} />
                <input 
                  type="text" 
                  className="custom-input" 
                  placeholder="Search pair... (e.g. BTCUSD)" 
                  value={showPairDrop ? pairSearch : formData.pair}
                  onChange={(e) => {
                    setPairSearch(e.target.value);
                    if (!showPairDrop) setShowPairDrop(true);
                  }}
                />
              </div>
              
              {showPairDrop && (
                <div className="search-dropdown">
                  {filteredPairs.map(s => (
                    <div key={s.pair} className="search-item" onClick={() => { setField('pair', s.pair); setShowPairDrop(false); }}>
                      <span>{s.flag}</span>
                      <span>{s.pair}</span>
                      <span className="search-item-meta">{s.type}</span>
                    </div>
                  ))}
                  {filteredPairs.length === 0 && pairSearch && (
                    <div className="search-item" onClick={() => { setField('pair', pairSearch.toUpperCase()); setShowPairDrop(false); }}>
                      <Plus size={16} /> Add Custom "{pairSearch.toUpperCase()}"
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="form-group flex-1">
              <label className="form-label" style={{ fontSize: '12px' }}>Direction</label>
              <div className="toggle-group">
                <div className={`toggle-btn buy ${formData.type === 'Buy' ? 'active' : ''}`} onClick={() => setField('type', 'Buy')}>
                  <TrendingUp size={20} /> BUY
                </div>
                <div className={`toggle-btn sell ${formData.type === 'Sell' ? 'active' : ''}`} onClick={() => setField('type', 'Sell')}>
                  <TrendingDown size={20} /> SELL
                </div>
              </div>
            </div>
          </div>

          <div style={{ marginTop: '24px' }}>
            <label className="form-label" style={{ fontSize: '12px' }}>Trading Session</label>
            <div className="pill-group">
              {SESSIONS.map(s => (
                <div key={s} className={`pill ${formData.session === s ? 'active' : ''}`} onClick={() => setField('session', s)}>
                  {s}
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* ── Block 2: Funded Account ── */}
        <div className="premium-card">
          <div className="section-label">2. Funded Account</div>
          
          <div className="form-group" style={{ position: 'relative' }}>
            <div className="custom-input-wrap clickable" onClick={() => setShowAccountDrop(!showAccountDrop)}>
              <Briefcase className="custom-input-icon" size={18} />
              <div className="custom-input" style={{ userSelect: 'none', color: activeAcc ? '#fff' : 'var(--text-secondary)' }}>
                {activeAcc ? `${activeAcc.account_name} (${activeAcc.broker})` : '— Personal / No account linked —'}
              </div>
              <ChevronDown className="custom-input-icon" size={18} style={{ left: 'auto', right: '14px' }} />
            </div>

            {showAccountDrop && (
              <div className="search-dropdown">
                <div className="search-item" onClick={() => { setField('funded_account_id', ''); setShowAccountDrop(false); }}>
                  — Personal / No account linked —
                </div>
                {accounts.map(acc => (
                  <div key={acc.id} className="search-item" style={{ borderTop: '1px solid var(--border-color)' }} onClick={() => { setField('funded_account_id', acc.id); setShowAccountDrop(false); }}>
                    <div>
                      <div style={{ fontSize: '14px', fontWeight: 600 }}>{acc.account_name}</div>
                      <div style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>{acc.broker} • {acc.phase}</div>
                    </div>
                    <div style={{ marginLeft: 'auto', textAlign: 'right' }}>
                      <span className={`badge ${acc.status === 'Active' ? 'badge-long' : 'badge-short'}`}>{acc.status}</span>
                      <div style={{ fontSize: '12px', marginTop: '4px' }}>${((Number(acc.starting_balance) || Number(acc.account_size)) + (Number(acc.current_overall_pnl) || 0)).toLocaleString()}</div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {activeAcc && (
            <div className="acc-summary-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '14px', fontWeight: 600, color: '#fff' }}>Account Summary</span>
                <span className="badge" style={{ background: 'rgba(255,255,255,0.1)' }}>{activeAcc.phase}</span>
              </div>
              <div className="acc-summary-grid">
                <div>
                  <div style={{ fontSize: '11px', color: 'var(--text-secondary)', marginBottom: '2px' }}>Current Balance</div>
                  <div style={{ fontSize: '15px', color: '#fff', fontWeight: 600 }}>${((Number(activeAcc.starting_balance) || Number(activeAcc.account_size)) + (Number(activeAcc.current_overall_pnl) || 0)).toLocaleString()}</div>
                </div>
                <div>
                  <div style={{ fontSize: '11px', color: 'var(--text-secondary)', marginBottom: '2px' }}>Target Remaining</div>
                  <div style={{ fontSize: '15px', color: 'var(--trade-profit)', fontWeight: 600 }}>${Math.max(0, (Number(activeAcc.account_size) * (Number(activeAcc.profit_target_pct) / 100)) - Number(activeAcc.current_overall_pnl)).toLocaleString()}</div>
                </div>
                <div>
                  <div style={{ fontSize: '11px', color: 'var(--text-secondary)', marginBottom: '2px' }}>Daily DD Left</div>
                  <div style={{ fontSize: '15px', color: 'var(--trade-loss)', fontWeight: 600 }}>${((Number(activeAcc.starting_balance) * (Number(activeAcc.max_daily_dd_pct)/100)) + Number(activeAcc.current_daily_pnl)).toLocaleString()}</div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* ── Block 3: Parameters & Risk ── */}
        <div className="premium-card">
          <div className="section-label">3. Trade Parameters</div>

          <div className="form-group" style={{ position: 'relative', marginBottom: '24px' }}>
            <label className="form-label" style={{ fontSize: '12px' }}>Strategy</label>
            <div className="custom-input-wrap" onClick={() => setShowStratDrop(true)}>
              <Crosshair className="custom-input-icon" size={18} />
              <input 
                type="text" 
                className="custom-input" 
                placeholder="Search or add strategy..." 
                value={showStratDrop ? stratSearch : formData.strategy}
                onChange={(e) => {
                  setStratSearch(e.target.value);
                  if (!showStratDrop) setShowStratDrop(true);
                }}
              />
            </div>
            {showStratDrop && (
              <div className="search-dropdown">
                {filteredStrats.map(s => (
                  <div key={s} className="search-item" onClick={() => { setField('strategy', s); setShowStratDrop(false); }}>
                    {s}
                  </div>
                ))}
                {filteredStrats.length === 0 && stratSearch && (
                  <div className="search-item" onClick={() => { setField('strategy', stratSearch); setShowStratDrop(false); }}>
                    <Plus size={16} /> Add Custom "{stratSearch}"
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="form-row" style={{ marginBottom: '24px' }}>
            <div className="form-group flex-1">
              <label className="form-label" style={{ fontSize: '12px' }}>Entry Price</label>
              <div className="custom-input-wrap">
                <DollarSign className="custom-input-icon" size={16} />
                <input type="number" step="any" name="entry" value={formData.entry} onChange={handleChange} className="custom-input" placeholder="0.00" required />
              </div>
            </div>
            <div className="form-group flex-1">
              <label className="form-label" style={{ fontSize: '12px' }}>Stop Loss</label>
              <div className="custom-input-wrap">
                <DollarSign className="custom-input-icon" size={16} />
                <input type="number" step="any" name="stop_loss" value={formData.stop_loss} onChange={handleChange} className="custom-input" placeholder="0.00" />
              </div>
            </div>
            <div className="form-group flex-1">
              <label className="form-label" style={{ fontSize: '12px' }}>Take Profit</label>
              <div className="custom-input-wrap">
                <DollarSign className="custom-input-icon" size={16} />
                <input type="number" step="any" name="take_profit" value={formData.take_profit} onChange={handleChange} className="custom-input" placeholder="0.00" />
              </div>
            </div>
          </div>

          {/* Lot Size — the primary input. Risk % and Risk Amount are auto-calculated */}
          <div className="form-row" style={{ marginBottom: '24px' }}>
            <div className="form-group flex-1">
              <label className="form-label" style={{ fontSize: '12px' }}>Lot Size</label>
              <input
                type="number"
                step="any"
                name="lot_size"
                value={formData.lot_size}
                onChange={handleChange}
                className="custom-input"
                style={{ paddingLeft: '14px' }}
                placeholder="0.01"
              />
            </div>
          </div>

          {/* If no funded account, allow manual balance for Risk % calc */}
          {!activeAcc && (
            <div className="form-group" style={{ marginBottom: '24px' }}>
              <label className="form-label" style={{ fontSize: '12px' }}>Account Balance <span style={{ color: 'var(--text-secondary)', fontWeight: 400 }}>— for Risk % calc</span></label>
              <div className="custom-input-wrap">
                <DollarSign className="custom-input-icon" size={16} />
                <input
                  type="number"
                  step="any"
                  value={manualBalance}
                  onChange={e => setManualBalance(e.target.value)}
                  className="custom-input"
                  placeholder="e.g. 10000"
                />
              </div>
            </div>
          )}

          {/* Auto-calculated display cards */}
          <div className="calc-display-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '12px', marginBottom: '24px' }}>
            <div className="calc-display">
              <span className="calc-label">Risk Amount</span>
              <span className="calc-val" style={{ color: calcRiskAmount ? 'var(--trade-loss)' : '#fff' }}>
                {calcRiskAmount !== null ? `$${fmt2(calcRiskAmount)}` : '—'}
              </span>
            </div>
            <div className="calc-display">
              <span className="calc-label">Risk %</span>
              <span className="calc-val" style={{ color: calcRiskPercent ? 'var(--trade-loss)' : '#fff' }}>
                {calcRiskPercent !== null ? `${calcRiskPercent}%` : '—'}
              </span>
            </div>
            <div className="calc-display">
              <span className="calc-label">RR</span>
              <span className="calc-val">{formData.rr ? `1:${formData.rr}` : '—'}</span>
            </div>
            <div className="calc-display" style={{ borderLeftColor: calcPnl !== null && calcPnl >= 0 ? 'var(--trade-profit)' : calcPnl !== null ? 'var(--trade-loss)' : 'var(--accent-primary)' }}>
              <span className="calc-label">Net P&amp;L</span>
              <span className="calc-val" style={{ color: calcPnl !== null && calcPnl >= 0 ? 'var(--trade-profit)' : calcPnl !== null ? 'var(--trade-loss)' : '#fff' }}>
                {pnlDisplay || '—'}
              </span>
            </div>
          </div>

          {/* Brokerage Fee */}
          <div className="form-row" style={{ marginBottom: '0' }}>
            <div className="form-group flex-1">
              <label className="form-label" style={{ fontSize: '12px' }}>Brokerage Fee</label>
              <div className="custom-input-wrap">
                <DollarSign className="custom-input-icon" size={16} />
                <input
                  type="number"
                  step="any"
                  name="brokerage_fee"
                  value={formData.brokerage_fee}
                  onChange={handleChange}
                  className="custom-input"
                  placeholder="0.00"
                />
              </div>
            </div>
          </div>
        </div>

        {/* ── Block 4: Outcome & Notes ── */}
        <div className="premium-card" style={{ marginBottom: '60px' }}>
          <div className="section-label">4. Outcome & Journal</div>
          
          <div className="form-row" style={{ marginBottom: '24px' }}>
            <div className="form-group flex-1">
              <label className="form-label" style={{ fontSize: '12px' }}>Result</label>
              <select name="result" value={formData.result} onChange={handleChange} className="custom-input" style={{ paddingLeft: '14px' }}>
                <option value="Pending">Pending / Open</option>
                <option value="Win">Win</option>
                <option value="Loss">Loss</option>
                <option value="Breakeven">Breakeven</option>
              </select>
            </div>
          </div>

          <div className="form-group" style={{ marginBottom: '24px' }}>
            <label className="form-label" style={{ fontSize: '12px', display: 'flex', justifyContent: 'space-between' }}>
              <span>Journal Notes</span>
              <span style={{ color: 'var(--text-secondary)', fontWeight: 500 }}><Tag size={12} style={{ display: 'inline', margin: '0 4px -2px 0' }}/> Quick Tags</span>
            </label>
            <div className="pill-group" style={{ marginBottom: '12px' }}>
              {TAGS.map(tag => (
                <button type="button" key={tag} className="tag-btn" onClick={() => toggleTag(tag)}>#{tag}</button>
              ))}
            </div>
            <textarea 
              name="notes" 
              value={formData.notes} 
              onChange={handleChange} 
              className="custom-input" 
              style={{ paddingLeft: '14px', minHeight: '160px', resize: 'vertical' }} 
              placeholder="Record your emotions, mistakes, and lessons..."
            />
          </div>

          <div className="form-group">
            <label className="form-label" style={{ fontSize: '12px' }}>Chart Screenshot</label>
            <label className="screenshot-dropzone">
              <UploadCloud size={32} color="var(--text-secondary)" />
              <div style={{ color: '#fff', fontWeight: 600 }}>Click or drag screenshot here</div>
              <div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>Supports Paste (Ctrl+V)</div>
              <input type="file" accept="image/*" style={{ display: 'none' }} onChange={handleScreenshotUpload} />
            </label>
            {screenshotPreview && (
              <img src={screenshotPreview} alt="Preview" className="screenshot-preview" />
            )}
          </div>
        </div>
      </div>

      {/* ── Sticky Save Bar ── */}
      <div className="save-action-bar">
        <div className="save-action-details">
          <div style={{ fontWeight: 600, color: '#fff' }}>{formData.pair || 'New Trade'}</div>
          <div style={{ fontSize: '12px', display: 'flex', alignItems: 'center', gap: '6px' }}>
            <span style={{ color: 'var(--text-secondary)' }}>{formData.type.toUpperCase()}</span>
            <span style={{ color: 'var(--text-secondary)' }}>•</span>
            <span style={{
              color:
                formData.result === 'Win' ? 'var(--trade-profit)' :
                formData.result === 'Loss' ? 'var(--trade-loss)' :
                formData.result === 'Breakeven' ? '#a0aec0' :
                'var(--text-secondary)'
            }}>{formData.result.toUpperCase()}</span>
            <span style={{ color: 'var(--text-secondary)' }}>•</span>
            <span style={{
              fontWeight: 700,
              color:
                formData.result === 'Win' ? 'var(--trade-profit)' :
                formData.result === 'Loss' ? 'var(--trade-loss)' :
                formData.result === 'Breakeven' ? '#a0aec0' :
                'var(--text-secondary)'
            }}>
              {pnlDisplay || '—'}
            </span>
          </div>
        </div>
        <div className="save-action-buttons">
          <button type="button" className="btn btn-secondary" onClick={() => navigate('/history')}>Cancel</button>
          <button type="button" className="btn btn-primary" style={{ minWidth: '140px', justifyContent: 'center' }} onClick={handleSubmit} disabled={loading}>
            {loading ? 'Saving...' : 'Save Trade'}
          </button>
        </div>
      </div>

      {/* ── Success Animation ── */}
      {showSuccess && (
        <div className="success-overlay">
          <div className="success-icon-wrap">
            <CheckCircle size={40} />
          </div>
          <h2 style={{ color: '#fff', fontSize: '24px', fontWeight: 700 }}>Trade Saved!</h2>
          <p style={{ color: 'var(--text-secondary)' }}>Generating AI Insights...</p>
        </div>
      )}

    </div>
  );
};

export default AddTrade;
