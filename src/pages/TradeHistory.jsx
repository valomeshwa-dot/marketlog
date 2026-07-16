import React, { useState, useMemo } from 'react';
import { useTrades } from '../contexts/TradeContext';
import { useFundedAccounts } from '../contexts/FundedAccountContext';
import { 
  Search, Download, Trash2, X, Sparkles, Edit2
} from 'lucide-react';
import EditTradeModal from '../components/EditTradeModal';
import AccountSelector from '../components/AccountSelector';
import './TradeHistory.css';

const SYMBOL_MAP = {
  'EURUSD': '🇪🇺', 'GBPUSD': '🇬🇧', 'USDJPY': '🇯🇵', 'AUDUSD': '🇦🇺', 
  'NZDUSD': '🇳🇿', 'USDCAD': '🇨🇦', 'USDCHF': '🇨🇭',
  'XAUUSD': '🥇', 'XAGUSD': '🥈',
  'US100': '🇺🇸', 'US30': '🇺🇸', 'US500': '🇺🇸', 'GER40': '🇩🇪',
  'BTCUSD': '₿', 'ETHUSD': 'Ξ', 'SOLUSD': '☀️'
};

const fmt = (n, dec = 2) => Number(n || 0).toLocaleString(undefined, { minimumFractionDigits: dec, maximumFractionDigits: dec });
const fmtPnl = (n) => { const v = Number(n) || 0; return `${v >= 0 ? '+' : ''}$${fmt(Math.abs(v))}`; };

const TradeHistory = () => {
  const { trades, loadingTrades, deleteTrade, updateTrade } = useTrades();
  const { accounts } = useFundedAccounts();
  
  const [search, setSearch] = useState('');
  const [dateFilter, setDateFilter] = useState('All');
  const [assetFilter, setAssetFilter] = useState('');
  const [accountFilter, setAccountFilter] = useState('');
  const [strategyFilter, setStrategyFilter] = useState('');
  const [sessionFilter, setSessionFilter] = useState('');
  const [resultFilter, setResultFilter] = useState('');
  
  const [expandedRow, setExpandedRow] = useState(null);
  const [selectedTrades, setSelectedTrades] = useState([]);
  const [editingTrade, setEditingTrade] = useState(null);
  
  const filteredTrades = useMemo(() => {
    let result = [...trades];
    if (search) {
      const q = search.toLowerCase();
      result = result.filter(t => t.pair?.toLowerCase().includes(q) || t.strategy?.toLowerCase().includes(q) || t.notes?.toLowerCase().includes(q));
    }
    if (dateFilter !== 'All') {
      const cutoff = new Date();
      if (dateFilter === 'Today') cutoff.setDate(cutoff.getDate() - 1);
      if (dateFilter === 'Last 7 Days') cutoff.setDate(cutoff.getDate() - 7);
      if (dateFilter === 'Last 30 Days') cutoff.setDate(cutoff.getDate() - 30);
      result = result.filter(t => t.date >= cutoff.toISOString().slice(0, 10));
    }
    if (assetFilter) result = result.filter(t => t.pair === assetFilter);
    if (accountFilter) {
      if (accountFilter === 'personal') {
        result = result.filter(t => !t.funded_account_id);
      } else {
        result = result.filter(t => t.funded_account_id === accountFilter);
      }
    }
    if (strategyFilter) result = result.filter(t => t.strategy === strategyFilter);
    if (sessionFilter) result = result.filter(t => t.session === sessionFilter);
    if (resultFilter) result = result.filter(t => t.result === resultFilter);
    return result.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }, [trades, search, dateFilter, assetFilter, accountFilter, strategyFilter, sessionFilter, resultFilter]);

  const stats = useMemo(() => {
    let wins = 0; let pnl = 0; let rrSum = 0; let rrCount = 0; let riskSum = 0; let riskCount = 0; let maxWin = 0; let maxLoss = 0;
    filteredTrades.forEach(t => {
      const v = Number(t.pnl) || 0; pnl += v;
      if (t.result === 'Win') wins++;
      if (v > maxWin) maxWin = v; if (v < maxLoss) maxLoss = v;
      if (t.rr) { rrSum += Number(t.rr); rrCount++; }
      if (t.risk_percent) { riskSum += Number(t.risk_percent); riskCount++; }
    });
    const total = filteredTrades.length;
    return {
      total, winRate: total > 0 ? ((wins / total) * 100).toFixed(1) : 0, pnl,
      avgRR: rrCount > 0 ? (rrSum / rrCount).toFixed(2) : 0, avgRisk: riskCount > 0 ? (riskSum / riskCount).toFixed(2) : 0, maxWin, maxLoss
    };
  }, [filteredTrades]);

  const toggleRow = (id) => setExpandedRow(expandedRow === id ? null : id);
  const toggleSelect = (id) => setSelectedTrades(selectedTrades.includes(id) ? selectedTrades.filter(i => i !== id) : [...selectedTrades, id]);
  const toggleSelectAll = () => setSelectedTrades(selectedTrades.length === filteredTrades.length ? [] : filteredTrades.map(t => t.id));

  const handleBulkDelete = async () => {
    if (!window.confirm(`Delete ${selectedTrades.length} trades?`)) return;
    for (const id of selectedTrades) await deleteTrade(id);
    setSelectedTrades([]);
  };

  const handleExportCSV = () => {
    const rows = filteredTrades.map(t => [t.date, t.pair, t.type, t.result, t.pnl, `"${(t.notes || '').replace(/"/g, '""')}"`]);
    const csv = ['Date,Pair,Type,Result,PnL,Notes', ...rows.map(r => r.join(','))].join('\n');
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); a.download = 'trades.csv'; a.click();
  };

  const getPct = (t) => {
    if (!t.risk_percent) return null;
    if (t.result === 'Loss') return `-${t.risk_percent}%`;
    if (t.rr && t.result === 'Win') return `+${(Number(t.risk_percent) * Number(t.rr)).toFixed(2)}%`;
    return null;
  };

  return (
    <div className="page-container history-page">
      <div className="page-header" style={{ marginBottom: '0' }}>
        <div><h1 className="page-title">Trade Journal</h1><p className="page-subtitle">Premium execution log and analytics.</p></div>
      </div>

      <div className="filter-toolbar">
        <div className="filter-search-wrap"><Search size={16} /><input type="text" className="filter-input" placeholder="Search..." value={search} onChange={e => setSearch(e.target.value)} /></div>
        <select className="filter-select" value={dateFilter} onChange={e => setDateFilter(e.target.value)}>{['All', 'Today', 'Last 7 Days', 'Last 30 Days'].map(o => <option key={o} value={o}>{o}</option>)}</select>
        <div style={{ minWidth: '220px', display: 'inline-block' }}>
          <AccountSelector
            value={accountFilter || ''}
            onChange={setAccountFilter}
            accounts={accounts}
            includePersonal={true}
            allValue=""
            allLabel="All Accounts"
          />
        </div>
        <select className="filter-select" value={assetFilter} onChange={e => setAssetFilter(e.target.value)}><option value="">All Assets</option>{[...new Set(trades.map(t=>t.pair))].filter(Boolean).map(a => <option key={a} value={a}>{a}</option>)}</select>
        <select className="filter-select" value={strategyFilter} onChange={e => setStrategyFilter(e.target.value)}><option value="">All Strategies</option>{[...new Set(trades.map(t=>t.strategy))].filter(Boolean).map(s => <option key={s} value={s}>{s}</option>)}</select>
        <select className="filter-select" value={resultFilter} onChange={e => setResultFilter(e.target.value)}><option value="">All Results</option>{['Win', 'Loss', 'Breakeven', 'Pending'].map(r => <option key={r} value={r}>{r}</option>)}</select>
        <button className="filter-btn" onClick={() => {setSearch('');setDateFilter('All');setAccountFilter('');setAssetFilter('');setStrategyFilter('');setResultFilter('');}}><X size={14}/> Reset</button>
      </div>

      <div className="summary-strip">
        <div className="summary-card"><span className="summary-lbl">Total Trades</span><span className="summary-val">{stats.total}</span></div>
        <div className="summary-card"><span className="summary-lbl">Win Rate</span><span className="summary-val" style={{ color: stats.winRate >= 50 ? 'var(--trade-profit)' : 'var(--trade-loss)' }}>{stats.winRate}%</span></div>
        <div className="summary-card"><span className="summary-lbl">Net P&L</span><span className="summary-val" style={{ color: stats.pnl >= 0 ? 'var(--trade-profit)' : 'var(--trade-loss)' }}>{fmtPnl(stats.pnl)}</span></div>
        <div className="summary-card"><span className="summary-lbl">Average RR</span><span className="summary-val">1:{stats.avgRR}</span></div>
        <div className="summary-card"><span className="summary-lbl">Avg Risk</span><span className="summary-val">{stats.avgRisk}%</span></div>
        <div className="summary-card"><span className="summary-lbl">Largest Win</span><span className="summary-val" style={{ color: 'var(--trade-profit)' }}>+{fmtPnl(stats.maxWin)}</span></div>
      </div>

      {selectedTrades.length > 0 && (
        <div className="bulk-banner">
          <span className="bulk-label">{selectedTrades.length} trades selected</span>
          <button className="filter-btn danger" onClick={handleBulkDelete}><Trash2 size={14}/> Delete</button>
          <button className="filter-btn" onClick={handleExportCSV}><Download size={14}/> Export</button>
        </div>
      )}
      {selectedTrades.length === 0 && <div style={{ display: 'flex', justifyContent: 'flex-end' }}><button className="filter-btn" onClick={handleExportCSV}><Download size={14}/> Export CSV</button></div>}

      <div className="table-panel">
        <table className="premium-table">
          <thead>
            <tr>
              <th style={{ width: '40px', textAlign: 'center' }}><input type="checkbox" className="chk" checked={selectedTrades.length === filteredTrades.length && filteredTrades.length > 0} onChange={toggleSelectAll} /></th>
              <th>Date / Account</th><th>Asset</th><th>Direction</th><th>Session / Strategy</th><th>Entry / Exit</th><th>Risk / Reward</th><th>Result</th><th style={{ textAlign: 'right' }}>Net P&L</th>
            </tr>
          </thead>
          <tbody>
            {loadingTrades ? Array(5).fill(0).map((_,i) => <tr key={i} className="skeleton-row"><td colSpan="9"><div className="skeleton"></div></td></tr>) : 
            filteredTrades.length === 0 ? <tr><td colSpan="9" style={{ textAlign: 'center', padding: '48px', color: 'var(--text-secondary)' }}>No trades found.</td></tr> :
            filteredTrades.map(t => {
              const isExp = expandedRow === t.id;
              const acc = accounts.find(a => a.id === t.funded_account_id);
              return (
                <React.Fragment key={t.id}>
                  <tr className={`p-row ${isExp ? 'is-expanded' : ''}`} onClick={() => toggleRow(t.id)}>
                    <td style={{ textAlign: 'center' }} onClick={e => e.stopPropagation()}><input type="checkbox" className="chk" checked={selectedTrades.includes(t.id)} onChange={() => toggleSelect(t.id)} /></td>
                    <td><div className="c-stack"><span style={{ fontWeight: 600, color: '#fff' }}>{t.date}</span><span className="mini-tag account">{acc ? acc.account_name : 'Personal'}</span></div></td>
                    <td><div className="pair-cell"><span className="pair-icon">{SYMBOL_MAP[t.pair] || ''}</span><span className="pair-name">{t.pair}</span></div></td>
                    <td><div className={`direction-pill ${t.type?.toLowerCase()}`}>{t.type === 'Buy' ? '🟢 BUY' : '🔴 SELL'}</div></td>
                    <td><div className="c-stack"><span className="mini-tag session">{t.session || 'N/A'}</span><span className="mini-tag">{t.strategy || 'N/A'}</span></div></td>
                    <td><div className="c-stack"><span style={{ color: '#fff' }}>En: {t.entry || '—'}</span><span style={{ color: 'var(--text-secondary)' }}>Ex: {t.result==='Win'?t.take_profit:t.result==='Loss'?t.stop_loss:'—'}</span></div></td>
                    <td><div className="c-stack"><span style={{ color: 'var(--text-secondary)' }}>Risk: {t.risk_percent ? `${t.risk_percent}%` : '—'}</span><span className="rr-val">RR: {t.rr ? `+${t.rr}R` : '—'}</span></div></td>
                    <td><span className={`result-chip ${t.result?.toLowerCase()}`}>{t.result}</span></td>
                    <td style={{ textAlign: 'right' }}><div className="c-stack" style={{ alignItems: 'flex-end' }}><span className={`pnl-main ${t.pnl>0?'text-profit':t.pnl<0?'text-loss':'text-secondary'}`}>{t.pnl ? fmtPnl(t.pnl) : '—'}</span><span className={`pnl-pct ${t.pnl>0?'text-profit':t.pnl<0?'text-loss':'text-secondary'}`}>{getPct(t)}</span></div></td>
                  </tr>
                  {isExp && (
                    <tr className="expand-row"><td colSpan="9"><div className="expand-inner">
                      <div className="expand-section">
                        <div className="expand-title">Journal Notes</div>
                        <p style={{ color: 'var(--text-secondary)', fontSize: '13px', whiteSpace: 'pre-wrap' }}>{t.notes || 'No notes.'}</p>
                        <div className="expand-row-actions" style={{ marginTop: 'auto', paddingTop: '16px' }}>
                          <button className="filter-btn" onClick={(e) => { e.stopPropagation(); setEditingTrade(t); }} style={{ background: 'var(--accent-primary)', color: '#fff', borderColor: 'transparent' }}><Edit2 size={14}/> Edit Trade</button>
                          <button className="filter-btn" onClick={(e) => { e.stopPropagation(); deleteTrade(t.id); }} style={{ color: 'var(--trade-loss)' }}><Trash2 size={14}/> Delete</button>
                        </div>
                      </div>
                      <div className="expand-section">
                        <div className="expand-title">AI Review</div>
                        {t.ai_review ? (
                          <div className="ai-box">
                            <div className="ai-box-header"><span style={{ color: '#fff', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '6px' }}><Sparkles size={14} color="var(--accent-primary)"/> AI Analysis</span><div className="ai-scores"><span className="ai-score-chip">Conf: <strong>{t.ai_review.confidence_score}/10</strong></span><span className="ai-score-chip">Disc: <strong>{t.ai_review.discipline_score}/10</strong></span></div></div>
                            <div className="c-stack" style={{ gap: '12px' }}>
                              {t.ai_review.what_went_well && <div><div className="ai-section-title" style={{ color: 'var(--trade-profit)' }}>Strengths</div><div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>{t.ai_review.what_went_well}</div></div>}
                              {t.ai_review.mistakes && <div><div className="ai-section-title" style={{ color: 'var(--trade-loss)' }}>Mistakes</div><div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>{t.ai_review.mistakes}</div></div>}
                              {t.ai_review.suggestions && <div><div className="ai-section-title" style={{ color: 'var(--accent-primary)' }}>Suggestions</div><div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>{t.ai_review.suggestions}</div></div>}
                            </div>
                          </div>
                        ) : <div style={{ padding: '16px', background: 'rgba(0,0,0,0.2)', borderRadius: '8px', color: 'var(--text-secondary)', fontSize: '13px' }}>No AI Review generated.</div>}
                      </div>
                    </div></td></tr>
                  )}
                </React.Fragment>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="mobile-cards">
        {filteredTrades.map(t => {
          const isExp = expandedRow === t.id;
          const acc = accounts.find(a => a.id === t.funded_account_id);
          return (
            <div key={t.id} className="mobile-card" onClick={() => toggleRow(t.id)}>
              <div className="mc-top">
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <span style={{ fontSize: '16px' }}>{SYMBOL_MAP[t.pair]}</span>
                  <span style={{ fontWeight: 700, color: '#fff' }}>{t.pair}</span>
                  <div className={`direction-pill ${t.type?.toLowerCase()}`} style={{ fontSize: '10px', padding: '2px 8px' }}>{t.type}</div>
                </div>
                <span className={`result-chip ${t.result?.toLowerCase()}`}>{t.result}</span>
              </div>
              <div className="mc-body">
                <div className="mc-item"><span className="mc-label">Date</span><span className="mc-val">{t.date}</span></div>
                <div className="mc-item"><span className="mc-label">P&L</span><span className={`mc-val ${t.pnl>0?'text-profit':t.pnl<0?'text-loss':''}`}>{t.pnl ? fmtPnl(t.pnl) : '—'}</span></div>
                <div className="mc-item"><span className="mc-label">RR</span><span className="mc-val">{t.rr ? `+${t.rr}R` : '—'}</span></div>
              </div>
              
              {isExp && (
                <div className="mc-expanded" onClick={e => e.stopPropagation()}>
                  <div className="mc-expanded-grid">
                    <div className="mc-item"><span className="mc-label">Account</span><span className="mc-val">{acc ? acc.account_name : 'Personal'}</span></div>
                    <div className="mc-item"><span className="mc-label">Session / Strategy</span><span className="mc-val">{t.session || '—'} / {t.strategy || '—'}</span></div>
                    <div className="mc-item"><span className="mc-label">Entry Price</span><span className="mc-val">{t.entry || '—'}</span></div>
                    <div className="mc-item"><span className="mc-label">Exit Price</span><span className="mc-val">{t.result === 'Win' ? t.take_profit : t.result === 'Loss' ? t.stop_loss : '—'}</span></div>
                  </div>

                  <div className="expand-section">
                    <div className="expand-title">Journal Notes</div>
                    <p style={{ color: 'var(--text-secondary)', fontSize: '13px', whiteSpace: 'pre-wrap' }}>{t.notes || 'No notes.'}</p>
                  </div>

                  <div className="expand-section">
                    <div className="expand-title">AI Review</div>
                    {t.ai_review ? (
                      <div className="ai-box">
                        <div className="ai-box-header"><span style={{ color: '#fff', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '6px' }}><Sparkles size={14} color="var(--accent-primary)"/> Analysis</span><div className="ai-scores"><span className="ai-score-chip">Conf: <strong>{t.ai_review.confidence_score}/10</strong></span><span className="ai-score-chip">Disc: <strong>{t.ai_review.discipline_score}/10</strong></span></div></div>
                        <div className="c-stack" style={{ gap: '12px' }}>
                          {t.ai_review.what_went_well && <div><div className="ai-section-title" style={{ color: 'var(--trade-profit)' }}>Strengths</div><div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>{t.ai_review.what_went_well}</div></div>}
                          {t.ai_review.mistakes && <div><div className="ai-section-title" style={{ color: 'var(--trade-loss)' }}>Mistakes</div><div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>{t.ai_review.mistakes}</div></div>}
                          {t.ai_review.suggestions && <div><div className="ai-section-title" style={{ color: 'var(--accent-primary)' }}>Suggestions</div><div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>{t.ai_review.suggestions}</div></div>}
                        </div>
                      </div>
                    ) : <div style={{ padding: '12px', background: 'rgba(0,0,0,0.2)', borderRadius: '8px', color: 'var(--text-secondary)', fontSize: '13px' }}>No AI Review generated.</div>}
                  </div>

                  <div className="expand-row-actions" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr' }}>
                    <button className="filter-btn" onClick={() => setEditingTrade(t)} style={{ background: 'var(--accent-primary)', color: '#fff', borderColor: 'transparent', justifyContent: 'center' }}><Edit2 size={14}/> Edit</button>
                    <button className="filter-btn" onClick={() => deleteTrade(t.id)} style={{ color: 'var(--trade-loss)', justifyContent: 'center' }}><Trash2 size={14}/> Delete</button>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {editingTrade && <EditTradeModal trade={editingTrade} onClose={() => setEditingTrade(null)} />}
    </div>
  );
};

export default TradeHistory;
