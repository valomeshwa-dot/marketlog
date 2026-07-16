import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import {
  TrendingUp, TrendingDown, Target, Zap, Activity, AlertTriangle, ShieldAlert,
  Award, Crosshair, Briefcase, PlusCircle, CalendarDays, Calculator as CalcIcon, BarChart2, Sparkles,
  ChevronDown, ChevronLeft, ChevronRight
} from 'lucide-react';
import { useTradeStats } from '../hooks/useTradeStats';
import { useFundedAccounts } from '../contexts/FundedAccountContext';
import AccountSelector from '../components/AccountSelector';
import './Dashboard.css';

const fmt = (n, decimals = 2) => Number(n || 0).toLocaleString(undefined, { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
const fmtPnl = (n) => { const v = Number(n) || 0; return `${v >= 0 ? '+' : ''}$${fmt(Math.abs(v))}`; };

const Dashboard = () => {
  const navigate = useNavigate();
  const { accounts } = useFundedAccounts();

  // Selected Account State
  const [selectedAccountId, setSelectedAccountId] = useState(() => {
    return localStorage.getItem('marketlog_dashboard_account') || 'ALL';
  });

  const [timeFilter, setTimeFilter] = useState('ALL');
  const [isAnimating, setIsAnimating] = useState(false);

  // Hook handles filtering trades based on account ID
  const {
    loadingTrades, totalTrades, winCount, lossCount, winRate, totalPnl,
    avgRR, avgRisk, biggestWin, biggestLoss, winStreak, loseStreak,
    todayPnl, weekPnl, monthPnl, equityCurveAll, recentTrades, aiInsights
  } = useTradeStats(selectedAccountId);

  useEffect(() => {
    localStorage.setItem('marketlog_dashboard_account', selectedAccountId);
    setIsAnimating(true);
    const t = setTimeout(() => setIsAnimating(false), 300);
    return () => clearTimeout(t);
  }, [selectedAccountId]);

  if (loadingTrades) {
    return <div style={{ padding: '48px', textAlign: 'center', color: 'var(--text-secondary)' }}>Loading premium dashboard...</div>;
  }

  // ── Hero Metrics Calculation ──
  let heroMetrics = null;

  if (accounts.length > 0) {
    if (selectedAccountId === 'ALL') {
      let sumStart = 0; let sumCurrent = 0; let sumTargetAmt = 0; let sumCurrentOverallPnl = 0;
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
      
      sumCurrent = sumStart + sumCurrentOverallPnl;
      const targetProgressPct = sumTargetAmt > 0 ? Math.min(Math.max((sumCurrentOverallPnl / sumTargetAmt) * 100, 0), 100) : 0;
      
      heroMetrics = {
        name: 'Combined Portfolio',
        broker: 'Multiple Brokers',
        phase: 'Aggregated',
        status: 'Active',
        startBal: sumStart,
        currentBalance: sumCurrent,
        targetProgressPct,
        remainingTarget: Math.max(sumTargetAmt - sumCurrentOverallPnl, 0),
        remainingDailyDD: sumMaxDailyAmt + sumCurrentDailyPnl,
        remainingOverallDD: sumMaxOverallAmt + sumCurrentOverallPnl,
        targetPct: sumStart > 0 ? ((sumTargetAmt / sumStart) * 100).toFixed(1) : 0
      };
    } else if (selectedAccountId === 'personal') {
      heroMetrics = {
        name: 'Personal Portfolio',
        broker: 'Self Funded',
        phase: 'Personal',
        status: 'Active',
        startBal: 0,
        currentBalance: totalPnl,
        targetProgressPct: 0,
        remainingTarget: 0,
        remainingDailyDD: 0,
        remainingOverallDD: 0,
        targetPct: 0
      };
    } else {
      const activeAccount = accounts.find(a => a.id === selectedAccountId);
      if (activeAccount) {
        const size = Number(activeAccount.account_size) || 0;
        const startBal = Number(activeAccount.starting_balance) || size;
        const targetPct = Number(activeAccount.profit_target_pct) || 0;
        const currentOverallPnl = Number(activeAccount.current_overall_pnl) || 0;
        const currentDailyPnl = Number(activeAccount.current_daily_pnl) || 0;
        
        const targetAmt = size * (targetPct / 100);
        const maxDailyDDAmt = startBal * ((Number(activeAccount.max_daily_dd_pct) || 0) / 100);
        const maxOverallDDAmt = size * ((Number(activeAccount.max_overall_dd_pct) || 0) / 100);
        
        heroMetrics = {
          name: activeAccount.account_name,
          broker: activeAccount.broker || 'Unknown Broker',
          phase: activeAccount.phase,
          status: activeAccount.status,
          startBal,
          currentBalance: startBal + currentOverallPnl,
          targetProgressPct: targetAmt > 0 ? Math.min(Math.max((currentOverallPnl / targetAmt) * 100, 0), 100) : 0,
          remainingTarget: Math.max(targetAmt - currentOverallPnl, 0),
          remainingDailyDD: maxDailyDDAmt + currentDailyPnl,
          remainingOverallDD: maxOverallDDAmt + currentOverallPnl,
          targetPct
        };
      } else {
        // Fallback if ID invalid
        setSelectedAccountId('ALL');
      }
    }
  }

  // ── Account Switcher Logic ──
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

  // ── Equity Curve ──
  const getFilteredChartData = () => {
    if (timeFilter === 'ALL' || equityCurveAll.length === 0) return equityCurveAll;
    const now = new Date();
    let cutoff = new Date();
    if (timeFilter === '1D') cutoff.setDate(now.getDate() - 1);
    if (timeFilter === '1W') cutoff.setDate(now.getDate() - 7);
    if (timeFilter === '1M') cutoff.setMonth(now.getMonth() - 1);

    const cutoffStr = cutoff.toISOString().slice(0, 10);
    const filtered = equityCurveAll.filter(d => d.date >= cutoffStr);
    if (filtered.length > 0) {
      const baseBalance = equityCurveAll.find(d => d.date >= cutoffStr)?.balance || 0;
      return filtered.map(d => ({ ...d, relativeBalance: d.balance - baseBalance }));
    }
    return filtered;
  };
  const chartData = getFilteredChartData();

  return (
    <div className="dashboard page-container">
      
      {/* ── Top Bar & Quick Actions ── */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '24px', marginBottom: '32px' }}>
        <div>
          <h1 className="page-title">Overview</h1>
          <p className="page-subtitle">Premium Trading Hub</p>
        </div>
        <div className="quick-actions">
          <button className="action-pill primary" onClick={() => navigate('/add-trade')}><PlusCircle size={16}/> Add Trade</button>
          <button className="action-pill" onClick={() => navigate('/risk-calculator')}><CalcIcon size={16}/> Risk Calc</button>
          <button className="action-pill" onClick={() => navigate('/analytics')}><BarChart2 size={16}/> Analytics</button>
        </div>
      </div>

      {accounts.length === 0 ? (
        <div className="hero-card" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '300px' }}>
          <div style={{ textAlign: 'center' }}>
            <Briefcase size={48} style={{ color: 'var(--text-secondary)', margin: '0 auto 16px' }} />
            <div className="hero-title">No funded accounts yet.</div>
            <p style={{ color: 'var(--text-secondary)', marginBottom: '24px' }}>Track your capital and monitor drawdown limits automatically.</p>
            <button className="btn btn-primary" onClick={() => navigate('/funded')}>+ Create First Account</button>
          </div>
        </div>
      ) : (
        <div className={`dashboard-content ${isAnimating ? 'fade-transition' : ''}`}>
          
          {/* ── Account Switcher ── */}
          <div className="account-switcher-container">
            {accounts.length > 1 && <button className="btn-icon" onClick={handlePrevAccount}><ChevronLeft size={18}/></button>}
            <div style={{ position: 'relative', width: '280px' }}>
              <AccountSelector
                value={selectedAccountId}
                onChange={setSelectedAccountId}
                accounts={accounts}
                includePersonal={true}
              />
            </div>
            {accounts.length > 1 && <button className="btn-icon" onClick={handleNextAccount}><ChevronRight size={18}/></button>}
          </div>

          {/* ── Hero Funded Account Card ── */}
          {heroMetrics && (
            <div className="hero-card" style={{ animation: 'none' }}>
              <div className="hero-header">
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '8px' }}>
                    <h2 className="hero-title" style={{ margin: 0 }}>{heroMetrics.name}</h2>
                    <span className={`badge ${heroMetrics.status === 'Active' ? 'badge-long' : 'badge-short'}`}>{heroMetrics.status}</span>
                    <span className="badge" style={{ background: 'rgba(255,255,255,0.1)', color: '#fff' }}>{heroMetrics.phase}</span>
                    <span style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>{heroMetrics.broker}</span>
                  </div>
                  <div className="hero-subtitle">Starting Balance: ${fmt(heroMetrics.startBal)}</div>
                </div>
                <div className="hero-balance">
                  <div className="hero-balance-label">Current Balance</div>
                  <div className="hero-balance-value">${fmt(heroMetrics.currentBalance)}</div>
                </div>
              </div>

              <div className="hero-progress-wrap">
                <div className="hero-progress-labels">
                  <span>Target Progress ({heroMetrics.targetPct}%)</span>
                  <span style={{ color: '#fff', fontWeight: 600 }}>{heroMetrics.targetProgressPct.toFixed(1)}%</span>
                </div>
                <div className="hero-progress-bg">
                  <div className="hero-progress-fill" style={{ width: `${heroMetrics.targetProgressPct}%` }}></div>
                </div>
              </div>

              <div className="hero-metrics-grid">
                <div className="hero-metric">
                  <span className="hero-metric-label">Target Remaining</span>
                  <span className="hero-metric-value text-profit">${fmt(heroMetrics.remainingTarget)}</span>
                </div>
                <div className="hero-metric">
                  <span className="hero-metric-label">Daily DD Remaining</span>
                  <span className="hero-metric-value text-loss">${fmt(heroMetrics.remainingDailyDD)}</span>
                </div>
                <div className="hero-metric">
                  <span className="hero-metric-label">Overall DD Remaining</span>
                  <span className="hero-metric-value text-loss">${fmt(heroMetrics.remainingOverallDD)}</span>
                </div>
              </div>
            </div>
          )}

          {/* ── Single Responsive P&L Strip ── */}
          <div className="pnl-strip">
            <div className="pnl-card">
              <div className="pnl-label">Today's P&L</div>
              <div className={`pnl-value ${todayPnl >= 0 ? 'text-profit' : 'text-loss'}`}>{fmtPnl(todayPnl)}</div>
            </div>
            <div className="pnl-card">
              <div className="pnl-label">Weekly P&L</div>
              <div className={`pnl-value ${weekPnl >= 0 ? 'text-profit' : 'text-loss'}`}>{fmtPnl(weekPnl)}</div>
            </div>
            <div className="pnl-card">
              <div className="pnl-label">Monthly P&L</div>
              <div className={`pnl-value ${monthPnl >= 0 ? 'text-profit' : 'text-loss'}`}>{fmtPnl(monthPnl)}</div>
            </div>
            <div className="pnl-card" style={{ background: 'rgba(41, 98, 255, 0.05)', borderColor: 'rgba(41, 98, 255, 0.2)' }}>
              <div className="pnl-label" style={{ color: 'var(--accent-primary)' }}>Total P&L</div>
              <div className={`pnl-value ${totalPnl >= 0 ? 'text-profit' : 'text-loss'}`}>{fmtPnl(totalPnl)}</div>
            </div>
          </div>

          {/* ── KPI Grid ── */}
          <div className="kpi-grid">
            <div className="kpi-card">
              <div className="kpi-icon" style={{ background: 'rgba(255,255,255,0.05)', color: 'var(--text-primary)' }}><Activity size={20}/></div>
              <div className="kpi-content">
                <span className="kpi-label">Total Trades</span>
                <span className="kpi-val">{totalTrades} <span style={{fontSize: '11px', color: 'var(--text-secondary)', fontWeight: 500}}>({winCount}W {lossCount}L)</span></span>
              </div>
            </div>
            
            <div className="kpi-card">
              <div className="kpi-icon" style={{ background: winRate >= 50 ? 'rgba(8, 153, 129, 0.1)' : 'rgba(242, 54, 69, 0.1)', color: winRate >= 50 ? 'var(--trade-profit)' : 'var(--trade-loss)' }}><Target size={20}/></div>
              <div className="kpi-content">
                <span className="kpi-label">Win Rate</span>
                <span className="kpi-val">{winRate.toFixed(1)}%</span>
              </div>
            </div>

            <div className="kpi-card">
              <div className="kpi-icon" style={{ background: 'rgba(41, 98, 255, 0.1)', color: 'var(--accent-primary)' }}><Crosshair size={20}/></div>
              <div className="kpi-content">
                <span className="kpi-label">Average RR</span>
                <span className="kpi-val">{avgRR ? `1 : ${avgRR.toFixed(2)}` : '—'}</span>
              </div>
            </div>

            <div className="kpi-card">
              <div className="kpi-icon" style={{ background: 'rgba(255, 138, 0, 0.1)', color: '#ff8a00' }}><AlertTriangle size={20}/></div>
              <div className="kpi-content">
                <span className="kpi-label">Average Risk</span>
                <span className="kpi-val">{avgRisk ? `${avgRisk.toFixed(2)}%` : '—'}</span>
              </div>
            </div>

            <div className="kpi-card">
              <div className="kpi-icon" style={{ background: 'rgba(8, 153, 129, 0.1)', color: 'var(--trade-profit)' }}><Award size={20}/></div>
              <div className="kpi-content">
                <span className="kpi-label">Biggest Win</span>
                <span className="kpi-val text-profit">+{fmtPnl(biggestWin)}</span>
              </div>
            </div>

            <div className="kpi-card">
              <div className="kpi-icon" style={{ background: 'rgba(242, 54, 69, 0.1)', color: 'var(--trade-loss)' }}><TrendingDown size={20}/></div>
              <div className="kpi-content">
                <span className="kpi-label">Biggest Loss</span>
                <span className="kpi-val text-loss">-{fmtPnl(biggestLoss)}</span>
              </div>
            </div>

            <div className="kpi-card">
              <div className="kpi-icon" style={{ background: 'rgba(8, 153, 129, 0.1)', color: 'var(--trade-profit)' }}><Zap size={20}/></div>
              <div className="kpi-content">
                <span className="kpi-label">Win Streak</span>
                <span className="kpi-val">{winStreak}</span>
              </div>
            </div>

            <div className="kpi-card">
              <div className="kpi-icon" style={{ background: 'rgba(242, 54, 69, 0.1)', color: 'var(--trade-loss)' }}><ShieldAlert size={20}/></div>
              <div className="kpi-content">
                <span className="kpi-label">Loss Streak</span>
                <span className="kpi-val">{loseStreak}</span>
              </div>
            </div>
          </div>

          {/* ── Main Grid ── */}
          <div className="dashboard-main-grid">
            
            {/* Equity Curve */}
            <div className="chart-section">
              <div className="chart-header">
                <h2 className="chart-title">Equity Curve</h2>
                <div className="timeframe-filters">
                  <button className={`time-btn ${timeFilter === '1D' ? 'active' : ''}`} onClick={() => setTimeFilter('1D')}>1D</button>
                  <button className={`time-btn ${timeFilter === '1W' ? 'active' : ''}`} onClick={() => setTimeFilter('1W')}>1W</button>
                  <button className={`time-btn ${timeFilter === '1M' ? 'active' : ''}`} onClick={() => setTimeFilter('1M')}>1M</button>
                  <button className={`time-btn ${timeFilter === 'ALL' ? 'active' : ''}`} onClick={() => setTimeFilter('ALL')}>ALL</button>
                </div>
              </div>
              <div className="chart-container">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={chartData} margin={{ top: 10, right: 0, left: 0, bottom: 0 }}>
                    <defs>
                      <linearGradient id="colorBalance" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="var(--accent-primary)" stopOpacity={0.4} />
                        <stop offset="95%" stopColor="var(--accent-primary)" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" vertical={false} />
                    <XAxis dataKey="date" stroke="var(--text-secondary)" tick={{ fontSize: 11 }} tickLine={false} axisLine={false} minTickGap={30} />
                    <YAxis
                      stroke="var(--text-secondary)"
                      tick={{ fontSize: 11 }}
                      tickLine={false}
                      axisLine={false}
                      domain={['auto', 'auto']}
                      tickFormatter={(v) => `$${v}`}
                      width={60}
                    />
                    <Tooltip
                      contentStyle={{ backgroundColor: 'var(--bg-panel)', borderColor: 'var(--border-color)', borderRadius: '8px', color: '#fff' }}
                      itemStyle={{ color: 'var(--accent-primary)', fontWeight: 'bold' }}
                      formatter={(v) => [`$${fmt(v)}`, 'Net P&L']}
                      labelStyle={{ color: 'var(--text-secondary)', marginBottom: '4px' }}
                    />
                    <Area
                      type="monotone"
                      dataKey={timeFilter === 'ALL' ? 'balance' : 'relativeBalance'}
                      stroke="var(--accent-primary)"
                      strokeWidth={3}
                      fillOpacity={1}
                      fill="url(#colorBalance)"
                      activeDot={{ r: 6, fill: '#fff', stroke: 'var(--accent-primary)', strokeWidth: 2 }}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* AI Coach Insight */}
            <div className="ai-coach-card">
              <div className="ai-header">
                <div className="ai-icon-wrap"><Sparkles size={20} /></div>
                <span className="ai-title">AI Trading Coach</span>
                <span className="ai-score">Score: {aiInsights.avgConfidence}/10</span>
              </div>

              <div>
                <div className="ai-stat-row">
                  <span className="ai-stat-label">Best Strategy</span>
                  <span className="ai-stat-val text-profit">{aiInsights.bestStrategy}</span>
                </div>
                <div className="ai-stat-row">
                  <span className="ai-stat-label">Best Session</span>
                  <span className="ai-stat-val">{aiInsights.bestSession}</span>
                </div>
              </div>

              <div className="ai-insight">
                <span className="ai-insight-title" style={{ color: 'var(--trade-loss)' }}>Biggest Leak</span>
                <span className="ai-insight-text">{aiInsights.largestMistake}</span>
              </div>

              <div className="ai-insight">
                <span className="ai-insight-title" style={{ color: 'var(--accent-primary)' }}>Action Plan</span>
                <span className="ai-insight-text">{aiInsights.suggestedImprovement}</span>
              </div>
            </div>
          </div>

          {/* ── Recent Trades Redesign ── */}
          <div className="recent-trades-card">
            <div className="recent-trades-header">Recent Executions</div>
            {recentTrades.length === 0 ? (
              <div style={{ padding: '32px', textAlign: 'center', color: 'var(--text-secondary)' }}>No trades logged yet.</div>
            ) : (
              <div className="data-table-container">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Pair</th>
                      <th>Direction</th>
                      <th>Session & Strategy</th>
                      <th>RR</th>
                      <th>P&L</th>
                      <th style={{ textAlign: 'right' }}>Date</th>
                    </tr>
                  </thead>
                  <tbody>
                    {recentTrades.map((trade) => {
                      const pnl = Number(trade.pnl) || 0;
                      return (
                        <tr key={trade.id}>
                          <td data-label="Pair" style={{ fontWeight: 600, color: '#fff' }}>{trade.pair}</td>
                          <td data-label="Direction">
                            <span className={`badge ${trade.type === 'Buy' || trade.type === 'Long' ? 'badge-long' : 'badge-short'}`}>
                              {trade.type}
                            </span>
                          </td>
                          <td data-label="Session & Strategy">
                            <div style={{ color: '#fff', fontSize: '13px' }}>{trade.strategy || '—'}</div>
                            <div style={{ color: 'var(--text-secondary)', fontSize: '11px' }}>{trade.session || '—'}</div>
                          </td>
                          <td data-label="RR" style={{ color: 'var(--text-secondary)' }}>{trade.rr ? `1:${trade.rr}` : '—'}</td>
                          <td data-label="P&L" className={pnl >= 0 ? 'text-profit' : 'text-loss'} style={{ fontWeight: 600 }}>
                            {fmtPnl(pnl)}
                          </td>
                          <td data-label="Date" style={{ textAlign: 'right', color: 'var(--text-secondary)', fontSize: '12px' }}>
                            {trade.date}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
      
      <style dangerouslySetInnerHTML={{__html:`
        .fade-transition { animation: quickFade 0.3s ease; }
        @keyframes quickFade {
          0% { opacity: 0; transform: translateY(10px); }
          100% { opacity: 1; transform: translateY(0); }
        }
        .btn-icon { background: transparent; border: none; color: var(--text-secondary); cursor: pointer; display: flex; align-items: center; justify-content: center; transition: color 0.2s; }
        .btn-icon:hover { color: #fff; }
      `}}/>
    </div>
  );
};

export default Dashboard;
