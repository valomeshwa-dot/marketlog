import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTrades } from '../contexts/TradeContext';
import { useFundedAccounts } from '../contexts/FundedAccountContext';
import { useTradeStats } from '../hooks/useTradeStats';
import { 
  Target, ShieldCheck, Flame, TrendingDown, Check,
  PlusCircle, BarChart2, Calculator, History, Sparkles, Briefcase, Calendar,
  ChevronDown, ChevronLeft, ChevronRight, Activity, Percent, Crosshair, AlertTriangle
} from 'lucide-react';
import AccountSelector from '../components/AccountSelector';
import './PerformanceCenter.css';

const fmt = (n, dec = 2) => Number(n || 0).toLocaleString(undefined, { minimumFractionDigits: dec, maximumFractionDigits: dec });
const fmtPnl = (n) => { const v = Number(n) || 0; return `${v >= 0 ? '+' : ''}$${fmt(Math.abs(v))}`; };

const DEFAULT_CHECKLIST = [
  { id: 1, text: 'Wait for confirmation', checked: false },
  { id: 2, text: 'Risk below 1%', checked: false },
  { id: 3, text: 'No revenge trading', checked: false },
  { id: 4, text: 'Follow trading plan', checked: false },
  { id: 5, text: 'Stop after max daily loss', checked: false },
];

const PerformanceCenter = () => {
  const navigate = useNavigate();
  const { accounts } = useFundedAccounts();

  // Account Switcher State
  const [selectedAccountId, setSelectedAccountId] = useState(() => {
    return localStorage.getItem('marketlog_pc_account') || 'ALL';
  });
  const [isAnimating, setIsAnimating] = useState(false);

  useEffect(() => {
    localStorage.setItem('marketlog_pc_account', selectedAccountId);
    setIsAnimating(true);
    const t = setTimeout(() => setIsAnimating(false), 300);
    return () => clearTimeout(t);
  }, [selectedAccountId]);

  // Use Centralized Hook for Stats
  const {
    loadingTrades, totalTrades, winRate, totalPnl,
    avgRR, avgRisk, winStreak, loseStreak,
    todayPnl, monthPnl, recentTrades, aiInsights
  } = useTradeStats(selectedAccountId);

  // Local Storage State for Goals & Checklist
  const [checklist, setChecklist] = useState(() => {
    const saved = localStorage.getItem('marketlog_checklist');
    if (saved) {
      const parsed = JSON.parse(saved);
      const lastDate = localStorage.getItem('marketlog_checklist_date');
      const today = new Date().toDateString();
      if (lastDate !== today) {
        localStorage.setItem('marketlog_checklist_date', today);
        return DEFAULT_CHECKLIST;
      }
      return parsed;
    }
    localStorage.setItem('marketlog_checklist_date', new Date().toDateString());
    return DEFAULT_CHECKLIST;
  });

  const [goals, setGoals] = useState(() => {
    const saved = localStorage.getItem('marketlog_goals');
    return saved ? JSON.parse(saved) : { profit: 5000, maxDrawdown: 2500, maxTrades: 3, avgRR: 2 };
  });

  useEffect(() => { localStorage.setItem('marketlog_checklist', JSON.stringify(checklist)); }, [checklist]);
  useEffect(() => { localStorage.setItem('marketlog_goals', JSON.stringify(goals)); }, [goals]);

  // Account Navigation
  const handlePrevAccount = () => {
    if (selectedAccountId === 'ALL') {
      setSelectedAccountId('personal');
    } else if (selectedAccountId === 'personal') {
      if (accounts.length > 0) {
        setSelectedAccountId(accounts[accounts.length - 1].id);
      } else {
        setSelectedAccountId('ALL');
      }
    } else {
      const idx = accounts.findIndex(a => a.id === selectedAccountId);
      if (idx === 0) setSelectedAccountId('ALL');
      else setSelectedAccountId(accounts[idx - 1].id);
    }
  };

  const handleNextAccount = () => {
    if (selectedAccountId === 'ALL') {
      if (accounts.length > 0) {
        setSelectedAccountId(accounts[0].id);
      } else {
        setSelectedAccountId('personal');
      }
    } else {
      const idx = accounts.findIndex(a => a.id === selectedAccountId);
      if (idx === accounts.length - 1) {
        setSelectedAccountId('personal');
      } else if (selectedAccountId === 'personal') {
        setSelectedAccountId('ALL');
      } else {
        setSelectedAccountId(accounts[idx + 1].id);
      }
    }
  };

  // ── Hero Card Stats logic ──
  let accStats = null;
  if (accounts.length > 0) {
    if (selectedAccountId === 'ALL') {
      let sumStart = 0; let sumCurrentOverallPnl = 0; let sumTargetAmt = 0;
      let sumMaxDailyAmt = 0; let sumMaxOverallAmt = 0; let sumCurrentDailyPnl = 0;
      
      accounts.forEach(a => {
        const size = Number(a.account_size) || 0;
        const start = Number(a.starting_balance) || size;
        sumStart += start;
        sumCurrentOverallPnl += Number(a.current_overall_pnl) || 0;
        sumCurrentDailyPnl += Number(a.current_daily_pnl) || 0;
        sumTargetAmt += size * ((Number(a.profit_target_pct) || 0) / 100);
        sumMaxDailyAmt += start * ((Number(a.max_daily_dd_pct) || 0) / 100);
        sumMaxOverallAmt += size * ((Number(a.max_overall_dd_pct) || 0) / 100);
      });
      
      accStats = {
        name: 'Combined Portfolio',
        broker: 'Multiple Brokers',
        platform: 'Multiple',
        phase: 'Aggregated',
        status: 'Active',
        startBal: sumStart,
        balance: sumStart + sumCurrentOverallPnl,
        equity: sumStart + sumCurrentOverallPnl, // Using balance as equity for now since no floating tracked
        net: sumCurrentOverallPnl,
        targetProgress: sumTargetAmt > 0 ? Math.min(100, Math.max(0, (sumCurrentOverallPnl / sumTargetAmt) * 100)) : 0,
        targetAmt: sumTargetAmt,
        targetRemaining: Math.max(0, sumTargetAmt - sumCurrentOverallPnl),
        dailyLeft: sumMaxDailyAmt + sumCurrentDailyPnl,
        maxLeft: sumMaxOverallAmt + sumCurrentOverallPnl,
        totalLimitDaily: sumMaxDailyAmt,
        totalLimitOverall: sumMaxOverallAmt
      };
    } else if (selectedAccountId === 'personal') {
      accStats = {
        name: 'Personal Portfolio',
        broker: 'Self Funded',
        platform: 'MetaTrader / Other',
        phase: 'Personal',
        status: 'Active',
        startBal: 0,
        balance: totalPnl,
        equity: totalPnl,
        net: totalPnl,
        targetProgress: 0,
        targetAmt: 0,
        targetRemaining: 0,
        dailyLeft: 0,
        maxLeft: 0,
        totalLimitDaily: 0,
        totalLimitOverall: 0
      };
    } else {
      const a = accounts.find(acc => acc.id === selectedAccountId);
      if (a) {
        const size = Number(a.account_size) || 0;
        const startBal = Number(a.starting_balance) || size;
        const currentOverallPnl = Number(a.current_overall_pnl) || 0;
        const currentDailyPnl = Number(a.current_daily_pnl) || 0;
        
        const targetAmt = size * ((Number(a.profit_target_pct) || 0) / 100);
        const maxDailyDDAmt = startBal * ((Number(a.max_daily_dd_pct) || 0) / 100);
        const maxOverallDDAmt = size * ((Number(a.max_overall_dd_pct) || 0) / 100);

        accStats = {
          name: a.account_name,
          broker: a.broker || 'Unknown',
          platform: a.platform || 'MetaTrader 5', // fallback
          phase: a.phase,
          status: a.status,
          startBal: startBal,
          balance: startBal + currentOverallPnl,
          equity: startBal + currentOverallPnl,
          net: currentOverallPnl,
          targetProgress: targetAmt > 0 ? Math.min(100, Math.max(0, (currentOverallPnl / targetAmt) * 100)) : 0,
          targetAmt: targetAmt,
          targetRemaining: Math.max(0, targetAmt - currentOverallPnl),
          dailyLeft: maxDailyDDAmt + currentDailyPnl,
          maxLeft: maxOverallDDAmt + currentOverallPnl,
          totalLimitDaily: maxDailyDDAmt,
          totalLimitOverall: maxOverallDDAmt
        };
      } else {
        setSelectedAccountId('ALL');
      }
    }
  }

  const toggleCheck = (id) => {
    setChecklist(checklist.map(c => c.id === id ? { ...c, checked: !c.checked } : c));
  };

  const handleAddTrade = () => {
    const qs = selectedAccountId !== 'ALL' ? `?account=${selectedAccountId}` : '';
    navigate('/add-trade' + qs);
  };

  const todayCount = recentTrades.filter(t => t.date === new Date().toISOString().slice(0, 10)).length;

  if (loadingTrades) {
    return <div style={{ padding: '48px', textAlign: 'center', color: 'var(--text-secondary)' }}>Loading Performance Center...</div>;
  }

  return (
    <div className="page-container pc-container">
      <div className="pc-header">
        <div>
          <h1 className="page-title">Performance Center</h1>
          <p className="page-subtitle">Your trading home base. Track goals, checklists, and active accounts.</p>
        </div>
        <div style={{ display: 'flex', gap: '16px' }}>
          <div className="pc-kpi-card" style={{ padding: '8px 16px', flexDirection: 'row', alignItems: 'center', gap: '12px' }}>
            <div style={{ padding: '8px', background: 'rgba(8,153,129,0.1)', borderRadius: '8px', color: 'var(--trade-profit)' }}><Flame size={20}/></div>
            <div>
              <div className="pc-kpi-label">Win Streak</div>
              <div className="pc-kpi-val" style={{ fontSize: '18px', color: 'var(--trade-profit)' }}>{winStreak}</div>
            </div>
          </div>
          <div className="pc-kpi-card" style={{ padding: '8px 16px', flexDirection: 'row', alignItems: 'center', gap: '12px' }}>
            <div style={{ padding: '8px', background: 'rgba(242,54,69,0.1)', borderRadius: '8px', color: 'var(--trade-loss)' }}><TrendingDown size={20}/></div>
            <div>
              <div className="pc-kpi-label">Loss Streak</div>
              <div className="pc-kpi-val" style={{ fontSize: '18px', color: 'var(--trade-loss)' }}>{loseStreak}</div>
            </div>
          </div>
        </div>
      </div>

      {accounts.length === 0 ? (
        <div className="pc-panel" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: '300px', textAlign: 'center' }}>
          <Briefcase size={48} style={{ color: 'var(--text-secondary)', margin: '0 auto 16px' }} />
          <h2 style={{ fontSize: '20px', color: '#fff', marginBottom: '8px' }}>No funded accounts found.</h2>
          <p style={{ color: 'var(--text-secondary)', marginBottom: '24px' }}>Track your capital and monitor drawdown limits automatically.</p>
          <button className="btn btn-primary" onClick={() => navigate('/funded')}>+ Add Your First Funded Account</button>
        </div>
      ) : (
        <div className={isAnimating ? 'fade-transition' : ''}>
          
          {/* ── Account Switcher ── */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '16px', background: 'var(--bg-panel)', padding: '12px 16px', borderRadius: '12px', border: '1px solid var(--border-color)', width: 'fit-content' }}>
            {accounts.length > 1 && <button style={{ background: 'transparent', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer' }} onClick={handlePrevAccount}><ChevronLeft size={18}/></button>}
            <div style={{ position: 'relative', width: '280px' }}>
              <AccountSelector
                value={selectedAccountId}
                onChange={setSelectedAccountId}
                accounts={accounts}
                includePersonal={true}
              />
            </div>
            {accounts.length > 1 && <button style={{ background: 'transparent', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer' }} onClick={handleNextAccount}><ChevronRight size={18}/></button>}
          </div>

          {/* ── Super Detailed Hero Account Card ── */}
          {accStats && (
            <div className="pc-panel" style={{ background: 'linear-gradient(145deg, rgba(30, 34, 45, 0.8), rgba(20, 22, 30, 0.9))', border: '1px solid rgba(41, 98, 255, 0.3)', padding: '24px', marginBottom: '24px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '24px' }}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
                    <ShieldCheck size={24} color="var(--accent-primary)" />
                    <h2 style={{ fontSize: '22px', fontWeight: 700, color: '#fff' }}>{accStats.name}</h2>
                    <span className="badge badge-pending">{accStats.phase}</span>
                    <span className={'badge ' + (accStats.status === 'Active' ? 'badge-long' : 'badge-short')}>{accStats.status}</span>
                  </div>
                  <div style={{ display: 'flex', gap: '16px', color: 'var(--text-secondary)', fontSize: '13px' }}>
                    <span><strong style={{color:'#fff'}}>Broker:</strong> {accStats.broker}</span>
                    <span><strong style={{color:'#fff'}}>Platform:</strong> {accStats.platform}</span>
                  </div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontSize: '12px', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '1px' }}>Net Profit</div>
                  <div style={{ fontSize: '28px', fontWeight: 700, color: accStats.net >= 0 ? 'var(--trade-profit)' : 'var(--trade-loss)' }}>{fmtPnl(accStats.net)}</div>
                </div>
              </div>

              {/* Advanced Metrics Grid inside Hero */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '16px', marginBottom: '24px', paddingBottom: '24px', borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                <div><div style={{fontSize:'11px', color:'var(--text-secondary)', textTransform:'uppercase'}}>Starting Bal</div><div style={{fontSize:'16px', fontWeight:600, color:'#fff'}}>${fmt(accStats.startBal)}</div></div>
                <div><div style={{fontSize:'11px', color:'var(--text-secondary)', textTransform:'uppercase'}}>Current Bal</div><div style={{fontSize:'16px', fontWeight:600, color:'#fff'}}>${fmt(accStats.balance)}</div></div>
                <div><div style={{fontSize:'11px', color:'var(--text-secondary)', textTransform:'uppercase'}}>Current Equity</div><div style={{fontSize:'16px', fontWeight:600, color:'#fff'}}>${fmt(accStats.equity)}</div></div>
                <div><div style={{fontSize:'11px', color:'var(--text-secondary)', textTransform:'uppercase'}}>Profit Target</div><div style={{fontSize:'16px', fontWeight:600, color:'#fff'}}>${fmt(accStats.targetAmt)}</div></div>
                <div><div style={{fontSize:'11px', color:'var(--text-secondary)', textTransform:'uppercase'}}>Trade Count</div><div style={{fontSize:'16px', fontWeight:600, color:'#fff'}}>{totalTrades}</div></div>
                <div><div style={{fontSize:'11px', color:'var(--text-secondary)', textTransform:'uppercase'}}>Win Rate</div><div style={{fontSize:'16px', fontWeight:600, color: winRate>=50?'var(--trade-profit)':'var(--trade-loss)'}}>{winRate.toFixed(1)}%</div></div>
                <div><div style={{fontSize:'11px', color:'var(--text-secondary)', textTransform:'uppercase'}}>Average RR</div><div style={{fontSize:'16px', fontWeight:600, color:'var(--accent-primary)'}}>{avgRR ? '1:' + avgRR.toFixed(2) : '—'}</div></div>
                <div><div style={{fontSize:'11px', color:'var(--text-secondary)', textTransform:'uppercase'}}>Average Risk</div><div style={{fontSize:'16px', fontWeight:600, color:'#ff8a00'}}>{avgRisk ? avgRisk.toFixed(2) + '%' : '—'}</div></div>
              </div>
              
              <div className="pc-kpi-strip">
                <div className="pc-progress-wrap" style={{ margin: 0 }}>
                  <div className="pc-progress-labels">
                    <span style={{ color: 'var(--text-secondary)' }}>Target Progress</span>
                    <span style={{ color: 'var(--trade-profit)', fontWeight: 600 }}>{accStats.targetProgress.toFixed(1)}%</span>
                  </div>
                  <div className="pc-progress-bar-bg">
                    <div className="pc-progress-bar-fill" style={{ width: accStats.targetProgress + '%', background: 'var(--trade-profit)' }}></div>
                  </div>
                  <div style={{ fontSize: '11px', color: 'var(--text-secondary)', marginTop: '4px' }}>${fmt(accStats.targetRemaining)} remaining</div>
                </div>
                
                <div className="pc-progress-wrap" style={{ margin: 0 }}>
                  <div className="pc-progress-labels">
                    <span style={{ color: 'var(--text-secondary)' }}>Daily Drawdown Left</span>
                    <span style={{ color: 'var(--trade-loss)', fontWeight: 600 }}>${fmt(accStats.dailyLeft)}</span>
                  </div>
                  <div className="pc-progress-bar-bg">
                    <div className="pc-progress-bar-fill" style={{ width: (accStats.totalLimitDaily > 0 ? Math.max(0, Math.min(100, (accStats.dailyLeft / accStats.totalLimitDaily) * 100)) : 0) + '%', background: 'var(--trade-loss)' }}></div>
                  </div>
                </div>

                <div className="pc-progress-wrap" style={{ margin: 0 }}>
                  <div className="pc-progress-labels">
                    <span style={{ color: 'var(--text-secondary)' }}>Overall Drawdown Left</span>
                    <span style={{ color: 'var(--trade-loss)', fontWeight: 600 }}>${fmt(accStats.maxLeft)}</span>
                  </div>
                  <div className="pc-progress-bar-bg">
                    <div className="pc-progress-bar-fill" style={{ width: (accStats.totalLimitOverall > 0 ? Math.max(0, Math.min(100, (accStats.maxLeft / accStats.totalLimitOverall) * 100)) : 0) + '%', background: 'var(--trade-loss)' }}></div>
                  </div>
                </div>
              </div>
            </div>
          )}

          <div className="pc-grid">
            {/* Main Column */}
            <div className="pc-main-col">
              
              <div className="pc-kpi-strip">
                <div className="pc-kpi-card">
                  <span className="pc-kpi-label">Today's Trades</span>
                  <span className="pc-kpi-val">{todayCount}</span>
                </div>
                <div className="pc-kpi-card">
                  <span className="pc-kpi-label">Today's P&L</span>
                  <span className="pc-kpi-val" style={{ color: todayPnl >= 0 ? 'var(--trade-profit)' : 'var(--trade-loss)' }}>{fmtPnl(todayPnl)}</span>
                </div>
                <div className="pc-kpi-card">
                  <span className="pc-kpi-label">Monthly P&L</span>
                  <span className="pc-kpi-val" style={{ color: monthPnl >= 0 ? 'var(--trade-profit)' : 'var(--trade-loss)' }}>{fmtPnl(monthPnl)}</span>
                </div>
              </div>

              <div className="pc-panel">
                <div className="pc-panel-title"><Target size={18} color="var(--accent-primary)"/> Monthly Goals <span style={{ fontSize: '11px', fontWeight: 400, color: 'var(--text-secondary)', marginLeft: 'auto', cursor: 'pointer' }} onClick={() => {
                  const p = prompt("Enter Monthly Profit Goal ($):", goals.profit);
                  const m = prompt("Enter Monthly Max Drawdown ($):", goals.maxDrawdown);
                  if(p && m) setGoals({...goals, profit: Number(p), maxDrawdown: Number(m)});
                }}>Edit Goals</span></div>
                
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '32px' }}>
                  <div>
                    <div className="pc-progress-wrap">
                      <div className="pc-progress-labels">
                        <span style={{ color: 'var(--text-secondary)' }}>Profit Goal (${fmt(goals.profit)})</span>
                        <span style={{ color: 'var(--trade-profit)', fontWeight: 600 }}>{Math.min(100, Math.max(0, (monthPnl / goals.profit) * 100)).toFixed(1)}%</span>
                      </div>
                      <div className="pc-progress-bar-bg">
                        <div className="pc-progress-bar-fill" style={{ width: Math.min(100, Math.max(0, (monthPnl / goals.profit) * 100)) + '%', background: 'var(--trade-profit)' }}></div>
                      </div>
                    </div>
                    
                    <div className="pc-progress-wrap">
                      <div className="pc-progress-labels">
                        <span style={{ color: 'var(--text-secondary)' }}>Max Drawdown Limit (${fmt(goals.maxDrawdown)})</span>
                        <span style={{ color: 'var(--trade-loss)', fontWeight: 600 }}>{monthPnl < 0 ? Math.min(100, (Math.abs(monthPnl) / goals.maxDrawdown) * 100).toFixed(1) : 0}%</span>
                      </div>
                      <div className="pc-progress-bar-bg">
                        <div className="pc-progress-bar-fill" style={{ width: (monthPnl < 0 ? Math.min(100, (Math.abs(monthPnl) / goals.maxDrawdown) * 100) : 0) + '%', background: 'var(--trade-loss)' }}></div>
                      </div>
                    </div>
                  </div>

                  <div>
                    <div className="pc-progress-wrap">
                      <div className="pc-progress-labels">
                        <span style={{ color: 'var(--text-secondary)' }}>Max Trades/Day ({goals.maxTrades})</span>
                        <span style={{ color: todayCount > goals.maxTrades ? 'var(--trade-loss)' : '#fff', fontWeight: 600 }}>{todayCount} / {goals.maxTrades}</span>
                      </div>
                      <div className="pc-progress-bar-bg">
                        <div className="pc-progress-bar-fill" style={{ width: Math.min(100, (todayCount / goals.maxTrades) * 100) + '%', background: todayCount > goals.maxTrades ? 'var(--trade-loss)' : 'var(--accent-primary)' }}></div>
                      </div>
                    </div>
                    
                    <div className="pc-progress-wrap">
                      <div className="pc-progress-labels">
                        <span style={{ color: 'var(--text-secondary)' }}>Average RR Goal (1:{goals.avgRR})</span>
                        <span style={{ color: avgRR >= goals.avgRR ? 'var(--trade-profit)' : '#fff', fontWeight: 600 }}>1:{avgRR ? avgRR.toFixed(1) : '0'}</span>
                      </div>
                      <div className="pc-progress-bar-bg">
                        <div className="pc-progress-bar-fill" style={{ width: (avgRR ? Math.min(100, (avgRR / goals.avgRR) * 100) : 0) + '%', background: avgRR >= goals.avgRR ? 'var(--trade-profit)' : 'var(--accent-primary)' }}></div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="pc-panel">
                <div className="pc-panel-title"><History size={18} color="var(--text-secondary)"/> Recent Activity <span style={{ fontSize: '11px', fontWeight: 400, color: 'var(--accent-primary)', marginLeft: 'auto', cursor: 'pointer' }} onClick={() => navigate('/history')}>View All</span></div>
                {recentTrades.length === 0 ? <div style={{ color: 'var(--text-secondary)', fontSize: '13px' }}>No trades logged yet.</div> : (
                  <div style={{ display: 'flex', flexDirection: 'column' }}>
                    {recentTrades.map(t => {
                      const accName = selectedAccountId === 'ALL' ? (accounts.find(a => a.id === t.funded_account_id)?.account_name || 'Personal') : null;
                      return (
                        <div key={t.id} className="pc-trade-row" onClick={() => navigate('/history')}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                            <div style={{ width: '40px', height: '40px', borderRadius: '8px', background: 'rgba(255,255,255,0.05)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '10px', fontWeight: 700, color: t.type === 'Buy' ? 'var(--trade-profit)' : 'var(--trade-loss)' }}>{t.type?.toUpperCase()}</div>
                            <div>
                              <div style={{ fontWeight: 600, color: '#fff', fontSize: '14px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                                {t.pair}
                                {accName && <span style={{ fontSize: '10px', padding: '2px 6px', background: 'rgba(255,255,255,0.1)', borderRadius: '4px', color: 'var(--text-secondary)', fontWeight: 500 }}>{accName}</span>}
                              </div>
                              <div style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>{t.date} • {t.session || 'No Session'}</div>
                            </div>
                          </div>
                          <div style={{ textAlign: 'right' }}>
                            <div style={{ fontWeight: 700, color: t.pnl >= 0 ? 'var(--trade-profit)' : 'var(--trade-loss)', fontSize: '14px' }}>{fmtPnl(t.pnl)}</div>
                            <div style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>{t.rr ? '+' + t.rr + 'R' : '—'}</div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

            </div>

            {/* Side Column */}
            <div className="pc-side-col">
              
              <div className="pc-quick-grid">
                <div className="pc-quick-btn" onClick={handleAddTrade}><PlusCircle size={24}/> <span style={{ fontSize: '12px', fontWeight: 600 }}>Add Trade</span></div>
                <div className="pc-quick-btn" onClick={() => navigate('/analytics')}><BarChart2 size={24}/> <span style={{ fontSize: '12px', fontWeight: 600 }}>Analytics</span></div>
                <div className="pc-quick-btn" onClick={() => navigate('/risk-calculator')}><Calculator size={24}/> <span style={{ fontSize: '12px', fontWeight: 600 }}>Risk Calc</span></div>
                <div className="pc-quick-btn" onClick={() => navigate('/history')}><History size={24}/> <span style={{ fontSize: '12px', fontWeight: 600 }}>History</span></div>
              </div>

              <div className="pc-panel">
                <div className="pc-panel-title">Today's Checklist</div>
                <div style={{ display: 'flex', flexDirection: 'column' }}>
                  {checklist.map(c => (
                    <div key={c.id} className={`pc-check-item ${c.checked ? 'checked' : ''}`} onClick={() => toggleCheck(c.id)}>
                      <div className="pc-checkbox"><Check size={14}/></div>
                      <span className="pc-check-label">{c.text}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="pc-panel" style={{ border: '1px solid rgba(41,98,255,0.3)', background: 'rgba(41,98,255,0.02)' }}>
                <div className="pc-panel-title" style={{ color: 'var(--accent-primary)' }}><Sparkles size={18}/> AI Coach Summary</div>
                {totalTrades < 5 ? <div style={{ color: 'var(--text-secondary)', fontSize: '13px' }}>Not enough trading history on this account yet. Log more trades to unlock AI coaching.</div> : (
                  <div>
                    <div className="pc-ai-insight">
                      <span className="pc-ai-label" style={{ color: 'var(--trade-profit)' }}>Best Strategy</span>
                      <span className="pc-ai-val" style={{ fontWeight: 600 }}>{aiInsights.bestStrategy}</span>
                    </div>
                    <div className="pc-ai-insight">
                      <span className="pc-ai-label" style={{ color: 'var(--accent-primary)' }}>Best Session</span>
                      <span className="pc-ai-val" style={{ fontWeight: 600 }}>{aiInsights.bestSession}</span>
                    </div>
                    <div className="pc-ai-insight">
                      <span className="pc-ai-label" style={{ color: 'var(--trade-loss)' }}>Biggest Leak</span>
                      <span className="pc-ai-val">{aiInsights.largestMistake}</span>
                    </div>
                    <div className="pc-ai-insight">
                      <span className="pc-ai-label" style={{ color: 'var(--text-secondary)' }}>Recommendation for Today</span>
                      <span className="pc-ai-val">{aiInsights.suggestedImprovement}</span>
                    </div>
                  </div>
                )}
              </div>

              <div className="pc-panel">
                <div className="pc-panel-title"><Calendar size={18} color="var(--text-secondary)"/> Upcoming Events</div>
                <div style={{ padding: '16px', background: 'rgba(255,255,255,0.02)', borderRadius: '8px', border: '1px dashed rgba(255,255,255,0.1)', textAlign: 'center', color: 'var(--text-secondary)', fontSize: '13px' }}>
                  Economic calendar integration coming soon.
                </div>
              </div>

            </div>
          </div>
        </div>
      )}
      
      <style dangerouslySetInnerHTML={{__html:`
        .fade-transition { animation: quickFade 0.3s ease; }
        @keyframes quickFade {
          0% { opacity: 0; transform: translateY(10px); }
          100% { opacity: 1; transform: translateY(0); }
        }
      `}}/>
    </div>
  );
};

export default PerformanceCenter;
