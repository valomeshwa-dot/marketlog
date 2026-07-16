import React, { useState, useMemo } from 'react';
import { useTrades } from '../contexts/TradeContext';
import { useFundedAccounts } from '../contexts/FundedAccountContext';
import AccountSelector from '../components/AccountSelector';
import { 
  AreaChart, Area, BarChart, Bar, PieChart, Pie, Cell, 
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, Radar
} from 'recharts';
import { Search, Sparkles, AlertCircle, X, ChevronLeft, ChevronRight } from 'lucide-react';
import './Pages.css';

const COLORS = ['#2962ff', '#089981', '#f23645', '#8c52ff', '#e6a822', '#ff6d00'];

const fmt = (n, dec = 2) => Number(n || 0).toLocaleString(undefined, { minimumFractionDigits: dec, maximumFractionDigits: dec });
const fmtPnl = (n) => { const v = Number(n) || 0; return `${v >= 0 ? '+' : ''}$${fmt(Math.abs(v))}`; };

const Analytics = () => {
  const { trades, loadingTrades } = useTrades();
  const { accounts } = useFundedAccounts();
  
  const [dateFilter, setDateFilter] = useState('All');
  const [accountFilter, setAccountFilter] = useState('');
  const [assetFilter, setAssetFilter] = useState('');
  const [sessionFilter, setSessionFilter] = useState('');
  const [strategyFilter, setStrategyFilter] = useState('');
  const [drawerDate, setDrawerDate] = useState(null);

  const filteredTrades = useMemo(() => {
    let result = [...trades];
    if (dateFilter !== 'All') {
      const cutoff = new Date();
      if (dateFilter === 'Today') cutoff.setDate(cutoff.getDate() - 1);
      if (dateFilter === 'Last 7 Days') cutoff.setDate(cutoff.getDate() - 7);
      if (dateFilter === 'Last 30 Days') cutoff.setDate(cutoff.getDate() - 30);
      result = result.filter(t => t.date >= cutoff.toISOString().slice(0, 10));
    }
    if (accountFilter) {
      if (accountFilter === 'personal') {
        result = result.filter(t => !t.funded_account_id);
      } else {
        result = result.filter(t => t.funded_account_id === accountFilter);
      }
    }
    if (assetFilter) result = result.filter(t => t.pair === assetFilter);
    if (sessionFilter) result = result.filter(t => t.session === sessionFilter);
    if (strategyFilter) result = result.filter(t => t.strategy === strategyFilter);
    return result.sort((a, b) => new Date(a.date) - new Date(b.date)); // asc for equity curve
  }, [trades, dateFilter, accountFilter, assetFilter, sessionFilter, strategyFilter]);

  const stats = useMemo(() => {
    let wins = 0; let losses = 0;
    let grossProfit = 0; let grossLoss = 0;
    let rrSum = 0; let rrCount = 0;
    let riskSum = 0; let riskCount = 0;
    let maxWin = 0; let maxLoss = 0;
    let curWinStreak = 0; let maxWinStreak = 0;
    let curLossStreak = 0; let maxLossStreak = 0;

    let equity = 0;
    const equityCurve = [];
    const monthlyMap = {};
    const weekdayMap = { 'Sun': {w:0,t:0}, 'Mon': {w:0,t:0}, 'Tue': {w:0,t:0}, 'Wed': {w:0,t:0}, 'Thu': {w:0,t:0}, 'Fri': {w:0,t:0}, 'Sat': {w:0,t:0} };
    const sessionMap = {};
    const stratMap = {};
    const pairMap = {};
    const calendarMap = {};

    filteredTrades.forEach(t => {
      const v = Number(t.pnl) || 0;
      equity += v;
      equityCurve.push({ date: t.date, balance: equity, pnl: v });

      if (v > 0) grossProfit += v;
      else if (v < 0) grossLoss += Math.abs(v);

      if (v > maxWin) maxWin = v;
      if (v < maxLoss) maxLoss = v;

      if (t.result === 'Win') {
        wins++; curWinStreak++; curLossStreak = 0;
        if (curWinStreak > maxWinStreak) maxWinStreak = curWinStreak;
      } else if (t.result === 'Loss') {
        losses++; curLossStreak++; curWinStreak = 0;
        if (curLossStreak > maxLossStreak) maxLossStreak = curLossStreak;
      }

      if (t.rr) { rrSum += Number(t.rr); rrCount++; }
      if (t.risk_percent) { riskSum += Number(t.risk_percent); riskCount++; }

      // Month
      const m = t.date.slice(0, 7);
      if (!monthlyMap[m]) monthlyMap[m] = 0;
      monthlyMap[m] += v;

      // Weekday
      const d = new Date(t.date).toLocaleDateString('en-US', { weekday: 'short' });
      if (weekdayMap[d]) {
        weekdayMap[d].t++;
        if (t.result === 'Win') weekdayMap[d].w++;
      }

      // Groupings
      const grp = (map, key) => {
        const k = key || 'Unknown';
        if (!map[k]) map[k] = {w:0,t:0,pnl:0,rr:0,rrc:0};
        map[k].t++;
        map[k].pnl += v;
        if (t.result === 'Win') map[k].w++;
        if (t.rr) { map[k].rr += Number(t.rr); map[k].rrc++; }
      };
      grp(sessionMap, t.session);
      grp(stratMap, t.strategy);
      grp(pairMap, t.pair);

      // Calendar
      if (!calendarMap[t.date]) calendarMap[t.date] = { pnl: 0, t: 0, w: 0, rr: 0, rrc: 0, trades: [] };
      calendarMap[t.date].t++;
      calendarMap[t.date].pnl += v;
      calendarMap[t.date].trades.push(t);
      if (t.result === 'Win') calendarMap[t.date].w++;
      if (t.rr) { calendarMap[t.date].rr += Number(t.rr); calendarMap[t.date].rrc++; }
    });

    const total = filteredTrades.length;
    const winRate = total > 0 ? (wins / total) * 100 : 0;
    const netProfit = grossProfit - grossLoss;
    const profitFactor = grossLoss > 0 ? grossProfit / grossLoss : (grossProfit > 0 ? 99 : 0);
    const avgWin = wins > 0 ? grossProfit / wins : 0;
    const avgLoss = losses > 0 ? grossLoss / losses : 0;
    const expectancy = (winRate / 100) * avgWin - ((100 - winRate) / 100) * avgLoss;

    const arrToPie = (map) => Object.entries(map).filter(([k]) => k !== 'Unknown').map(([k, v]) => ({ name: k, value: v.t > 0 ? (v.w/v.t)*100 : 0, t: v.t })).sort((a,b)=>b.t-a.t);
    const arrToList = (map) => Object.entries(map).map(([k, v]) => ({ name: k, value: v.pnl, winRate: v.t > 0 ? (v.w/v.t)*100 : 0, t: v.t, avgRR: v.rrc > 0 ? v.rr/v.rrc : 0 })).sort((a,b)=>b.t-a.t);

    return {
      total, winRate, netProfit, grossProfit, grossLoss, profitFactor, expectancy,
      avgRR: rrCount > 0 ? rrSum / rrCount : 0,
      avgRisk: riskCount > 0 ? riskSum / riskCount : 0,
      avgWin, avgLoss, maxWin, maxLoss, curWinStreak, curLossStreak, maxWinStreak, maxLossStreak,
      equityCurve,
      monthly: Object.entries(monthlyMap).map(([m, p]) => ({ month: m, profit: p })).sort((a,b)=>a.month.localeCompare(b.month)),
      weekday: Object.entries(weekdayMap).map(([d, v]) => ({ day: d, winRate: v.t > 0 ? (v.w/v.t)*100 : 0 })),
      sessions: arrToPie(sessionMap),
      strategies: arrToPie(stratMap),
      pairs: arrToList(pairMap),
      calendarMap
    };
  }, [filteredTrades]);

  const activeAcc = accounts.find(a => a.id === accountFilter);

  // Calendar setup
  const today = new Date();
  const calYear = today.getFullYear();
  const calMonth = today.getMonth();
  const getDaysInMonth = (m, y) => new Date(y, m + 1, 0).getDate();
  const getFirstDay = (m, y) => new Date(y, m, 1).getDay();
  
  const calDays = [];
  const startOff = getFirstDay(calMonth, calYear);
  for (let i = 0; i < startOff; i++) calDays.push(null);
  for (let i = 1; i <= getDaysInMonth(calMonth, calYear); i++) {
    const dStr = `${calYear}-${String(calMonth+1).padStart(2,'0')}-${String(i).padStart(2,'0')}`;
    calDays.push(dStr);
  }

  if (loadingTrades) return <div className="page-container" style={{ padding: '40px', textAlign: 'center', color: 'var(--text-secondary)' }}>Loading analytics...</div>;

  return (
    <div className="page-container" style={{ maxWidth: '1440px', margin: '0 auto' }}>
      
      <div className="page-header" style={{ marginBottom: '0' }}>
        <div>
          <h1 className="page-title">Analytics</h1>
          <p className="page-subtitle">Deep dive into your performance based on real trade data.</p>
        </div>
      </div>

      {/* ── Filters ── */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px', background: 'var(--bg-panel)', padding: '16px', borderRadius: '12px', border: '1px solid var(--border-color)', marginBottom: '20px' }}>
        <select className="form-select" style={{ minWidth: '140px' }} value={dateFilter} onChange={e => setDateFilter(e.target.value)}>
          {['All', 'Today', 'Last 7 Days', 'Last 30 Days'].map(o => <option key={o} value={o}>{o}</option>)}
        </select>
        <div style={{ minWidth: '240px', display: 'inline-block' }}>
          <AccountSelector
            value={accountFilter || ''}
            onChange={setAccountFilter}
            accounts={accounts}
            includePersonal={true}
            allValue=""
            allLabel="All Accounts"
          />
        </div>
        <select className="form-select" style={{ minWidth: '140px' }} value={assetFilter} onChange={e => setAssetFilter(e.target.value)}>
          <option value="">All Pairs</option>
          {[...new Set(trades.map(t=>t.pair).filter(Boolean))].map(a => <option key={a} value={a}>{a}</option>)}
        </select>
        <select className="form-select" style={{ minWidth: '140px' }} value={sessionFilter} onChange={e => setSessionFilter(e.target.value)}>
          <option value="">All Sessions</option>
          {[...new Set(trades.map(t=>t.session).filter(Boolean))].map(s => <option key={s} value={s}>{s}</option>)}
        </select>
        <select className="form-select" style={{ minWidth: '140px' }} value={strategyFilter} onChange={e => setStrategyFilter(e.target.value)}>
          <option value="">All Strategies</option>
          {[...new Set(trades.map(t=>t.strategy).filter(Boolean))].map(s => <option key={s} value={s}>{s}</option>)}
        </select>
        <button className="btn btn-secondary" onClick={() => {setDateFilter('All'); setAccountFilter(''); setAssetFilter(''); setSessionFilter(''); setStrategyFilter('');}}><X size={14}/> Reset</button>
      </div>

      {filteredTrades.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '60px 20px', background: 'var(--bg-panel)', borderRadius: '16px', border: '1px solid var(--border-color)' }}>
          <AlertCircle size={48} color="var(--text-secondary)" style={{ margin: '0 auto 16px' }} />
          <h2 style={{ fontSize: '20px', color: '#fff', marginBottom: '8px' }}>No trading data available yet.</h2>
          <p style={{ color: 'var(--text-secondary)' }}>Add your first trade matching these filters to unlock analytics.</p>
        </div>
      ) : (
        <>
          {/* ── Funded Account Insights ── */}
          {activeAcc && (
            <div style={{ background: 'linear-gradient(145deg, rgba(30, 34, 45, 0.8), rgba(20, 22, 30, 0.9))', border: '1px solid rgba(41, 98, 255, 0.3)', borderRadius: '12px', padding: '20px', marginBottom: '20px', display: 'flex', flexWrap: 'wrap', gap: '24px' }}>
              <div><div style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>Account</div><div style={{ fontSize: '16px', fontWeight: 600, color: '#fff' }}>{activeAcc.account_name} ({activeAcc.phase})</div></div>
              <div><div style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>Current Balance</div><div style={{ fontSize: '16px', fontWeight: 600, color: '#fff' }}>${((Number(activeAcc.starting_balance)||0) + stats.netProfit).toLocaleString()}</div></div>
              <div><div style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>Net Profit</div><div style={{ fontSize: '16px', fontWeight: 600, color: stats.netProfit>=0?'var(--trade-profit)':'var(--trade-loss)' }}>{fmtPnl(stats.netProfit)}</div></div>
              <div><div style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>Target Remaining</div><div style={{ fontSize: '16px', fontWeight: 600, color: 'var(--trade-profit)' }}>${Math.max(0, ((Number(activeAcc.account_size)||0)*(Number(activeAcc.profit_target_pct)||0)/100) - stats.netProfit).toLocaleString()}</div></div>
              <div><div style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>Daily DD Left</div><div style={{ fontSize: '16px', fontWeight: 600, color: 'var(--trade-loss)' }}>${(((Number(activeAcc.starting_balance)||0)*(Number(activeAcc.max_daily_dd_pct)||0)/100) + stats.netProfit).toLocaleString()}</div></div>
            </div>
          )}

          {/* ── KPIs ── */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(140px, 1fr))', gap: '12px', marginBottom: '24px' }}>
            {[
              { l: 'Total Trades', v: stats.total },
              { l: 'Win Rate', v: `${stats.winRate.toFixed(1)}%`, c: stats.winRate >= 50 ? 'var(--trade-profit)' : 'var(--trade-loss)' },
              { l: 'Net Profit', v: fmtPnl(stats.netProfit), c: stats.netProfit >= 0 ? 'var(--trade-profit)' : 'var(--trade-loss)' },
              { l: 'Profit Factor', v: stats.profitFactor.toFixed(2), c: stats.profitFactor >= 1 ? 'var(--trade-profit)' : 'var(--trade-loss)' },
              { l: 'Expectancy', v: fmtPnl(stats.expectancy), c: stats.expectancy >= 0 ? 'var(--trade-profit)' : 'var(--trade-loss)' },
              { l: 'Gross Profit', v: fmtPnl(stats.grossProfit), c: 'var(--trade-profit)' },
              { l: 'Gross Loss', v: fmtPnl(-stats.grossLoss), c: 'var(--trade-loss)' },
              { l: 'Average RR', v: `1:${stats.avgRR.toFixed(2)}` },
              { l: 'Average Win', v: fmtPnl(stats.avgWin), c: 'var(--trade-profit)' },
              { l: 'Average Loss', v: fmtPnl(-stats.avgLoss), c: 'var(--trade-loss)' },
              { l: 'Average Risk', v: `${stats.avgRisk.toFixed(2)}%` },
              { l: 'Largest Win', v: fmtPnl(stats.maxWin), c: 'var(--trade-profit)' },
              { l: 'Largest Loss', v: fmtPnl(stats.maxLoss), c: 'var(--trade-loss)' },
              { l: 'Cur Win Streak', v: stats.curWinStreak, c: 'var(--trade-profit)' },
              { l: 'Cur Loss Streak', v: stats.curLossStreak, c: 'var(--trade-loss)' },
            ].map(k => (
              <div key={k.l} style={{ background: 'var(--bg-panel)', border: '1px solid var(--border-color)', borderRadius: '10px', padding: '12px 14px' }}>
                <div style={{ fontSize: '10px', color: 'var(--text-secondary)', textTransform: 'uppercase' }}>{k.l}</div>
                <div style={{ fontSize: '16px', fontWeight: 700, color: k.c || '#fff', marginTop: '4px' }}>{k.v}</div>
              </div>
            ))}
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px', marginBottom: '24px' }}>
            {/* ── Equity Curve ── */}
            <div className="bg-panel card" style={{ height: '360px', display: 'flex', flexDirection: 'column' }}>
              <h2 className="section-title" style={{ marginBottom: '16px' }}>Equity Curve</h2>
              <div style={{ flex: 1, minHeight: 0 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={stats.equityCurve}>
                    <defs>
                      <linearGradient id="cEq" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="var(--accent-primary)" stopOpacity={0.3}/><stop offset="95%" stopColor="var(--accent-primary)" stopOpacity={0}/></linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" vertical={false} />
                    <XAxis dataKey="date" stroke="var(--text-secondary)" tick={{fontSize: 11}} tickLine={false} axisLine={false} />
                    <YAxis stroke="var(--text-secondary)" tick={{fontSize: 11}} tickLine={false} axisLine={false} tickFormatter={v=>`$${v}`} />
                    <Tooltip contentStyle={{ background: 'var(--bg-panel)', border: '1px solid var(--border-color)', borderRadius: '8px', color: '#fff' }} />
                    <Area type="stepAfter" dataKey="balance" stroke="var(--accent-primary)" strokeWidth={3} fill="url(#cEq)" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* ── Monthly P&L ── */}
            <div className="bg-panel card" style={{ height: '360px', display: 'flex', flexDirection: 'column' }}>
              <h2 className="section-title" style={{ marginBottom: '16px' }}>Monthly Profit & Loss</h2>
              <div style={{ flex: 1, minHeight: 0 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={stats.monthly}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" vertical={false} />
                    <XAxis dataKey="month" stroke="var(--text-secondary)" tick={{fontSize: 11}} tickLine={false} axisLine={false} />
                    <YAxis stroke="var(--text-secondary)" tick={{fontSize: 11}} tickLine={false} axisLine={false} />
                    <Tooltip cursor={{ fill: 'rgba(255,255,255,0.05)' }} contentStyle={{ background: 'var(--bg-panel)', border: '1px solid var(--border-color)', borderRadius: '8px', color: '#fff' }} />
                    <Bar dataKey="profit" radius={[4, 4, 0, 0]}>
                      {stats.monthly.map((e, i) => <Cell key={i} fill={e.profit >= 0 ? 'var(--trade-profit)' : 'var(--trade-loss)'} />)}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '20px', marginBottom: '24px' }}>
            {/* ── Win Rate by Weekday (Radar) ── */}
            <div className="bg-panel card" style={{ height: '300px', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
              <h2 className="section-title" style={{ marginBottom: '16px', alignSelf: 'flex-start' }}>Win Rate by Weekday</h2>
              <div style={{ flex: 1, width: '100%' }}>
                <ResponsiveContainer width="100%" height="100%">
                  <RadarChart cx="50%" cy="50%" outerRadius="70%" data={stats.weekday}>
                    <PolarGrid stroke="var(--border-color)" />
                    <PolarAngleAxis dataKey="day" stroke="var(--text-secondary)" tick={{fontSize: 12}} />
                    <PolarRadiusAxis angle={30} domain={[0, 100]} tick={false} axisLine={false} />
                    <Radar name="Win Rate %" dataKey="winRate" stroke="var(--accent-primary)" fill="var(--accent-primary)" fillOpacity={0.4} />
                    <Tooltip contentStyle={{ backgroundColor: 'var(--bg-panel)', borderColor: 'var(--border-color)', color: '#fff' }} />
                  </RadarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* ── Win Rate by Session (Pie) ── */}
            <div className="bg-panel card" style={{ height: '300px', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
              <h2 className="section-title" style={{ marginBottom: '16px', alignSelf: 'flex-start' }}>Win Rate by Session</h2>
              <div style={{ flex: 1, width: '100%' }}>
                {stats.sessions.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={stats.sessions} cx="50%" cy="50%" innerRadius={60} outerRadius={80} paddingAngle={5} dataKey="value">
                        {stats.sessions.map((e, i) => <Cell key={`cell-${i}`} fill={COLORS[i % COLORS.length]} />)}
                      </Pie>
                      <Tooltip formatter={(val)=>`${val.toFixed(1)}%`} contentStyle={{ backgroundColor: 'var(--bg-panel)', borderColor: 'var(--border-color)', borderRadius: '8px', color: '#fff' }} />
                    </PieChart>
                  </ResponsiveContainer>
                ) : <div style={{ color: 'var(--text-secondary)', textAlign: 'center', marginTop: '60px' }}>No session data</div>}
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px', justifyContent: 'center', marginTop: '8px' }}>
                {stats.sessions.map((e, i) => (
                  <div key={e.name} style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '11px', color: 'var(--text-secondary)' }}>
                    <div style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: COLORS[i % COLORS.length] }}></div>{e.name}
                  </div>
                ))}
              </div>
            </div>

            {/* ── Win Rate by Strategy (Pie) ── */}
            <div className="bg-panel card" style={{ height: '300px', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
              <h2 className="section-title" style={{ marginBottom: '16px', alignSelf: 'flex-start' }}>Win Rate by Strategy</h2>
              <div style={{ flex: 1, width: '100%' }}>
                {stats.strategies.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={stats.strategies} cx="50%" cy="50%" innerRadius={60} outerRadius={80} paddingAngle={5} dataKey="value">
                        {stats.strategies.map((e, i) => <Cell key={`cell-${i}`} fill={COLORS[i % COLORS.length]} />)}
                      </Pie>
                      <Tooltip formatter={(val)=>`${val.toFixed(1)}%`} contentStyle={{ backgroundColor: 'var(--bg-panel)', borderColor: 'var(--border-color)', borderRadius: '8px', color: '#fff' }} />
                    </PieChart>
                  </ResponsiveContainer>
                ) : <div style={{ color: 'var(--text-secondary)', textAlign: 'center', marginTop: '60px' }}>No strategy data</div>}
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px', justifyContent: 'center', marginTop: '8px' }}>
                {stats.strategies.map((e, i) => (
                  <div key={e.name} style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '11px', color: 'var(--text-secondary)' }}>
                    <div style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: COLORS[i % COLORS.length] }}></div>{e.name}
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 350px', gap: '20px' }}>
            {/* ── Profit Calendar ── */}
            <div className="bg-panel card">
              <h2 className="section-title" style={{ marginBottom: '20px' }}>Current Month Profit Calendar</h2>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: '8px' }}>
                {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(d => <div key={d} style={{ textAlign: 'center', fontSize: '11px', color: 'var(--text-secondary)', textTransform: 'uppercase' }}>{d}</div>)}
                {calDays.map((d, i) => {
                  if (!d) return <div key={i} />;
                  const info = stats.calendarMap[d];
                  const pnl = info ? info.pnl : 0;
                  const bg = pnl > 0 ? `rgba(8, 153, 129, ${Math.min(pnl/500,1)*0.5 + 0.1})` : pnl < 0 ? `rgba(242, 54, 69, ${Math.min(Math.abs(pnl)/500,1)*0.5 + 0.1})` : 'rgba(255,255,255,0.03)';
                  return (
                    <div 
                      key={i} 
                      onClick={() => info && setDrawerDate(d)}
                      title={info ? `${info.t} Trades | ${(info.w/info.t*100).toFixed(1)}% Win | 1:${(info.rr/info.rrc||0).toFixed(1)} RR` : 'No trades'} 
                      style={{ background: bg, border: '1px solid var(--border-color)', borderRadius: '6px', padding: '8px', minHeight: '60px', display: 'flex', flexDirection: 'column', alignItems: 'center', cursor: info ? 'pointer' : 'default', transition: 'border-color 0.2s' }}
                    >
                      <span style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>{d.split('-')[2]}</span>
                      {info && <span style={{ fontSize: '12px', fontWeight: 700, color: pnl>0?'var(--trade-profit)':pnl<0?'var(--trade-loss)':'#fff', marginTop: '4px' }}>{fmtPnl(pnl)}</span>}
                    </div>
                  );
                })}
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
              {/* ── Pair Analytics ── */}
              <div className="bg-panel card">
                <h2 className="section-title" style={{ marginBottom: '16px' }}>Pair Performance</h2>
                {stats.pairs.length === 0 ? <div style={{ color: 'var(--text-secondary)', fontSize: '13px' }}>No pair data.</div> : 
                 stats.pairs.slice(0, 5).map((p, i) => (
                  <div key={i} style={{ display: 'flex', justifyContent: 'space-between', padding: '10px 0', borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                    <div><div style={{ fontWeight: 600, color: '#fff', fontSize: '13px' }}>{p.name}</div><div style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>{p.t} Trades • {p.winRate.toFixed(1)}% Win</div></div>
                    <div style={{ textAlign: 'right' }}><div style={{ fontWeight: 600, color: p.value>=0?'var(--trade-profit)':'var(--trade-loss)', fontSize: '13px' }}>{fmtPnl(p.value)}</div><div style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>1:{p.avgRR.toFixed(1)} RR</div></div>
                  </div>
                ))}
              </div>

              {/* ── AI Insights ── */}
              <div className="bg-panel card">
                <h2 className="section-title" style={{ marginBottom: '16px', display: 'flex', alignItems: 'center', gap: '6px' }}><Sparkles size={16} color="var(--accent-primary)"/> AI Insights</h2>
                {filteredTrades.length < 5 ? (
                  <div style={{ color: 'var(--text-secondary)', fontSize: '13px', textAlign: 'center', padding: '20px 0' }}>Not enough data yet. Log more trades to generate insights.</div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                    <div style={{ padding: '12px', background: 'rgba(41, 98, 255, 0.05)', borderRadius: '8px', border: '1px solid rgba(41, 98, 255, 0.2)' }}>
                      <div style={{ fontSize: '11px', color: 'var(--accent-primary)', textTransform: 'uppercase', fontWeight: 700, marginBottom: '4px' }}>Best Performing Pair</div>
                      <div style={{ fontSize: '14px', color: '#fff', fontWeight: 600 }}>{stats.pairs[0]?.name || 'N/A'} <span style={{ fontSize: '12px', fontWeight: 400, color: 'var(--text-secondary)' }}>({stats.pairs[0]?.winRate.toFixed(1)}% Win)</span></div>
                    </div>
                    <div style={{ padding: '12px', background: 'rgba(8, 153, 129, 0.05)', borderRadius: '8px', border: '1px solid rgba(8, 153, 129, 0.2)' }}>
                      <div style={{ fontSize: '11px', color: 'var(--trade-profit)', textTransform: 'uppercase', fontWeight: 700, marginBottom: '4px' }}>Best Strategy</div>
                      <div style={{ fontSize: '14px', color: '#fff', fontWeight: 600 }}>{stats.strategies[0]?.name || 'N/A'} <span style={{ fontSize: '12px', fontWeight: 400, color: 'var(--text-secondary)' }}>({stats.strategies[0]?.value.toFixed(1)}% Win)</span></div>
                    </div>
                  </div>
                )}
              </div>
            </div>

          </div>
        </>
      )}

      {/* ── Drawer ── */}
      {drawerDate && stats.calendarMap[drawerDate] && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 1000, background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(4px)', display: 'flex', justifyContent: 'flex-end', animation: 'fadeIn 0.2s ease' }} onClick={() => setDrawerDate(null)}>
          <div style={{ width: '450px', maxWidth: '100vw', background: 'var(--bg-panel)', borderLeft: '1px solid var(--border-color)', height: '100%', overflowY: 'auto', display: 'flex', flexDirection: 'column', animation: 'slideInRight 0.3s cubic-bezier(0.16, 1, 0.3, 1)' }} onClick={e => e.stopPropagation()}>
            <div style={{ padding: '24px', borderBottom: '1px solid var(--border-color)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', position: 'sticky', top: 0, background: 'var(--bg-panel)', zIndex: 10 }}>
              <div>
                <h2 style={{ fontSize: '18px', color: '#fff', fontWeight: 700, marginBottom: '4px' }}>{new Date(drawerDate).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}</h2>
                <span style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>{stats.calendarMap[drawerDate].t} Trades • <span style={{ color: stats.calendarMap[drawerDate].pnl >= 0 ? 'var(--trade-profit)' : 'var(--trade-loss)', fontWeight: 600 }}>{fmtPnl(stats.calendarMap[drawerDate].pnl)}</span></span>
              </div>
              <button className="btn btn-secondary" style={{ padding: '8px' }} onClick={() => setDrawerDate(null)}><X size={18} /></button>
            </div>
            
            <div style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
              {stats.calendarMap[drawerDate].trades.map(t => (
                <div key={t.id} style={{ background: 'var(--bg-base)', border: '1px solid var(--border-color)', borderRadius: '12px', padding: '16px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '12px' }}>
                    <div style={{ fontSize: '14px', fontWeight: 700, color: '#fff' }}>{t.pair}</div>
                    <div style={{ padding: '4px 8px', borderRadius: '4px', fontSize: '10px', fontWeight: 700, background: t.type === 'Buy' ? 'rgba(8,153,129,0.1)' : 'rgba(242,54,69,0.1)', color: t.type === 'Buy' ? 'var(--trade-profit)' : 'var(--trade-loss)' }}>{t.type?.toUpperCase()}</div>
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '16px' }}>
                    <div><div style={{ fontSize: '10px', color: 'var(--text-secondary)', textTransform: 'uppercase' }}>Entry</div><div style={{ fontSize: '12px', color: '#fff' }}>{t.entry||'—'}</div></div>
                    <div><div style={{ fontSize: '10px', color: 'var(--text-secondary)', textTransform: 'uppercase' }}>Strategy</div><div style={{ fontSize: '12px', color: '#fff' }}>{t.strategy||'—'}</div></div>
                    <div><div style={{ fontSize: '10px', color: 'var(--text-secondary)', textTransform: 'uppercase' }}>RR</div><div style={{ fontSize: '12px', color: '#fff' }}>{t.rr?`+${t.rr}R`:'—'}</div></div>
                    <div><div style={{ fontSize: '10px', color: 'var(--text-secondary)', textTransform: 'uppercase' }}>P&L</div><div style={{ fontSize: '13px', fontWeight: 700, color: t.pnl>=0?'var(--trade-profit)':'var(--trade-loss)' }}>{fmtPnl(t.pnl)}</div></div>
                  </div>
                  {t.notes && <div style={{ fontSize: '12px', color: 'var(--text-secondary)', background: 'rgba(255,255,255,0.03)', padding: '12px', borderRadius: '8px' }}>{t.notes}</div>}
                  {t.ai_review && (
                    <div style={{ marginTop: '12px', paddingTop: '12px', borderTop: '1px solid var(--border-color)', fontSize: '12px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: 'var(--accent-primary)', fontWeight: 600, marginBottom: '8px' }}><Sparkles size={12}/> AI Analysis</div>
                      {t.ai_review.mistakes && <div style={{ color: 'var(--text-secondary)', marginBottom: '4px' }}><strong style={{color:'var(--trade-loss)'}}>Mistakes:</strong> {t.ai_review.mistakes}</div>}
                      {t.ai_review.suggestions && <div style={{ color: 'var(--text-secondary)' }}><strong style={{color:'var(--accent-primary)'}}>Suggestion:</strong> {t.ai_review.suggestions}</div>}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      <style dangerouslySetInnerHTML={{__html: `
        @keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }
        @keyframes slideInRight { from { transform: translateX(100%); } to { transform: translateX(0); } }
      `}} />
    </div>
  );
};

export default Analytics;
