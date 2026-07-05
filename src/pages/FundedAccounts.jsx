import React, { useState } from 'react';
import { useFundedAccounts } from '../contexts/FundedAccountContext';
import { Plus, Edit2, Trash2, X, TrendingUp, TrendingDown, Shield, Target, Wallet, CheckCircle, XCircle, Clock } from 'lucide-react';
import './FundedAccounts.css';

// ─── Helpers ────────────────────────────────────────────────────────────────

const fmt = (n, decimals = 2) =>
  Number(n || 0).toLocaleString(undefined, { minimumFractionDigits: decimals, maximumFractionDigits: decimals });

const pct = (num, den) => {
  if (!den || den === 0) return 0;
  return Math.min(Math.max((num / den) * 100, 0), 100);
};

const deriveMetrics = (acc) => {
  const size          = Number(acc.account_size)   || 0;
  const startBal      = Number(acc.starting_balance) || size;
  const overallPnl    = Number(acc.current_overall_pnl) || 0;
  const dailyPnl      = Number(acc.current_daily_pnl)   || 0;

  const currentBalance       = startBal + overallPnl;
  const profitTargetAmt      = size * ((Number(acc.profit_target_pct)    || 0) / 100);
  const maxDailyDdAmt        = size * ((Number(acc.max_daily_dd_pct)     || 0) / 100);
  const maxOverallDdAmt      = size * ((Number(acc.max_overall_dd_pct)   || 0) / 100);

  const remainingProfitTarget = profitTargetAmt - overallPnl;
  const dailyDdUsed           = Math.abs(Math.min(dailyPnl, 0));
  const overallDdUsed         = Math.abs(Math.min(overallPnl, 0));
  const remainingDailyDd      = maxDailyDdAmt - dailyDdUsed;
  const remainingOverallDd    = maxOverallDdAmt - overallDdUsed;

  const profitTargetPct  = pct(overallPnl,   profitTargetAmt);
  const dailyDdPct       = pct(dailyDdUsed,  maxDailyDdAmt);
  const overallDdPct     = pct(overallDdUsed, maxOverallDdAmt);

  return {
    currentBalance, profitTargetAmt, maxDailyDdAmt, maxOverallDdAmt,
    overallPnl, dailyPnl, remainingProfitTarget,
    remainingDailyDd, remainingOverallDd,
    profitTargetPct, dailyDdPct, overallDdPct,
  };
};

// ─── Sub-components ──────────────────────────────────────────────────────────

const MetricBar = ({ label, value, max, pctUsed, colorClass = 'bar-accent', danger = false }) => {
  const clamped = Math.min(Math.max(pctUsed, 0), 100);
  const barClass = danger && clamped >= 80 ? 'bar-danger' : colorClass;
  return (
    <div className="metric-bar-wrap">
      <div className="metric-bar-labels">
        <span className="metric-bar-label">{label}</span>
        <span className={`metric-bar-value ${clamped >= 80 && danger ? 'text-loss' : ''}`}>
          ${fmt(value)} / ${fmt(max)} ({clamped.toFixed(1)}%)
        </span>
      </div>
      <div className="metric-bar-bg">
        <div className={`metric-bar-fill ${barClass}`} style={{ width: `${clamped}%` }} />
      </div>
    </div>
  );
};

const StatusBadge = ({ status }) => {
  const cfg = {
    Active:  { icon: Clock,       cls: 'status-active'  },
    Passed:  { icon: CheckCircle, cls: 'status-passed'  },
    Failed:  { icon: XCircle,     cls: 'status-failed'  },
  };
  const { icon: Icon, cls } = cfg[status] || cfg.Active;
  return (
    <span className={`status-badge ${cls}`}>
      <Icon size={13} /> {status}
    </span>
  );
};

const PhaseBadge = ({ phase }) => (
  <span className="phase-badge">{phase}</span>
);

// ─── Account Card ─────────────────────────────────────────────────────────────

const AccountCard = ({ account, onEdit, onDelete }) => {
  const m = deriveMetrics(account);

  return (
    <div className={`account-card ${account.status === 'Failed' ? 'card-failed' : ''}`}>
      <div className="card-top-row">
        <div>
          <h3 className="card-account-name">{account.account_name}</h3>
          <span className="card-broker">{account.broker}</span>
        </div>
        <div className="card-badges">
          <PhaseBadge phase={account.phase} />
          <StatusBadge status={account.status} />
        </div>
      </div>

      <div className="card-balance-row">
        <div className="balance-block">
          <span className="balance-label">Account Size</span>
          <span className="balance-value">${fmt(account.account_size)}</span>
        </div>
        <div className="balance-block">
          <span className="balance-label">Current Balance</span>
          <span className="balance-value">${fmt(m.currentBalance)}</span>
        </div>
        <div className="balance-block">
          <span className="balance-label">Overall P&L</span>
          <span className={`balance-value ${m.overallPnl >= 0 ? 'text-profit' : 'text-loss'}`}>
            {m.overallPnl >= 0 ? '+' : ''}${fmt(m.overallPnl)}
          </span>
        </div>
        <div className="balance-block">
          <span className="balance-label">Daily P&L</span>
          <span className={`balance-value ${m.dailyPnl >= 0 ? 'text-profit' : 'text-loss'}`}>
            {m.dailyPnl >= 0 ? '+' : ''}${fmt(m.dailyPnl)}
          </span>
        </div>
      </div>

      <div className="card-bars">
        <MetricBar
          label="Profit Target"
          value={m.overallPnl}
          max={m.profitTargetAmt}
          pctUsed={m.profitTargetPct}
          colorClass="bar-profit"
        />
        <MetricBar
          label="Daily Drawdown Used"
          value={Math.abs(Math.min(m.dailyPnl, 0))}
          max={m.maxDailyDdAmt}
          pctUsed={m.dailyDdPct}
          colorClass="bar-drawdown"
          danger
        />
        <MetricBar
          label="Overall Drawdown Used"
          value={Math.abs(Math.min(m.overallPnl, 0))}
          max={m.maxOverallDdAmt}
          pctUsed={m.overallDdPct}
          colorClass="bar-drawdown"
          danger
        />
      </div>

      <div className="card-detail-grid">
        <div className="detail-item">
          <span className="detail-label">Profit Target Amt</span>
          <span className="detail-value text-profit">+${fmt(m.profitTargetAmt)}</span>
        </div>
        <div className="detail-item">
          <span className="detail-label">Remaining Target</span>
          <span className="detail-value">${fmt(Math.max(m.remainingProfitTarget, 0))}</span>
        </div>
        <div className="detail-item">
          <span className="detail-label">Max Daily DD</span>
          <span className="detail-value text-loss">-${fmt(m.maxDailyDdAmt)}</span>
        </div>
        <div className="detail-item">
          <span className="detail-label">Remaining Daily DD</span>
          <span className={`detail-value ${m.remainingDailyDd < 0 ? 'text-loss' : ''}`}>
            ${fmt(Math.max(m.remainingDailyDd, 0))}
          </span>
        </div>
        <div className="detail-item">
          <span className="detail-label">Max Overall DD</span>
          <span className="detail-value text-loss">-${fmt(m.maxOverallDdAmt)}</span>
        </div>
        <div className="detail-item">
          <span className="detail-label">Remaining Overall DD</span>
          <span className={`detail-value ${m.remainingOverallDd < 0 ? 'text-loss' : ''}`}>
            ${fmt(Math.max(m.remainingOverallDd, 0))}
          </span>
        </div>
      </div>

      <div className="card-actions">
        <button className="action-btn" onClick={() => onEdit(account)} title="Edit">
          <Edit2 size={15} /> Edit
        </button>
        <button className="action-btn delete-btn" onClick={() => onDelete(account.id)} title="Delete">
          <Trash2 size={15} /> Delete
        </button>
      </div>
    </div>
  );
};

// ─── Account Form Modal ───────────────────────────────────────────────────────

const EMPTY_FORM = {
  account_name: '', broker: '', account_size: '', starting_balance: '',
  profit_target_pct: '', max_daily_dd_pct: '', max_overall_dd_pct: '',
  current_daily_pnl: '0', current_overall_pnl: '0',
  phase: 'Challenge', status: 'Active',
};

const toNum = (v) => {
  if (v === '' || v == null) return null;
  const n = parseFloat(v);
  return isFinite(n) ? n : null;
};

const AccountModal = ({ initial, onSave, onClose, title }) => {
  const [form, setForm] = useState(initial || EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((p) => ({ ...p, [name]: value }));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    const payload = {
      ...form,
      account_size:       toNum(form.account_size),
      starting_balance:   toNum(form.starting_balance) ?? toNum(form.account_size),
      profit_target_pct:  toNum(form.profit_target_pct),
      max_daily_dd_pct:   toNum(form.max_daily_dd_pct),
      max_overall_dd_pct: toNum(form.max_overall_dd_pct),
      current_daily_pnl:  toNum(form.current_daily_pnl) ?? 0,
      current_overall_pnl: toNum(form.current_overall_pnl) ?? 0,
    };
    await onSave(payload);
    setSaving(false);
  };

  return (
    <div className="modal-backdrop">
      <div className="modal-box">
        <div className="modal-header">
          <h2 className="section-title">{title}</h2>
          <button className="action-btn" onClick={onClose}><X size={20} /></button>
        </div>
        <form onSubmit={handleSave} className="modal-form">
          <div className="form-row">
            <div className="form-group flex-1">
              <label className="form-label">Account Name</label>
              <input name="account_name" value={form.account_name} onChange={handleChange} className="form-input" placeholder="e.g. Alpha Capital $100K" required />
            </div>
            <div className="form-group flex-1">
              <label className="form-label">Broker / Firm</label>
              <input name="broker" value={form.broker} onChange={handleChange} className="form-input" placeholder="e.g. FTMO, MyForexFunds" required />
            </div>
          </div>

          <div className="form-row">
            <div className="form-group flex-1">
              <label className="form-label">Account Size ($)</label>
              <input type="number" step="any" name="account_size" value={form.account_size} onChange={handleChange} className="form-input" placeholder="100000" required />
            </div>
            <div className="form-group flex-1">
              <label className="form-label">Starting Balance ($)</label>
              <input type="number" step="any" name="starting_balance" value={form.starting_balance} onChange={handleChange} className="form-input" placeholder="Same as account size" />
            </div>
          </div>

          <div className="form-row">
            <div className="form-group flex-1">
              <label className="form-label">Profit Target (%)</label>
              <input type="number" step="any" name="profit_target_pct" value={form.profit_target_pct} onChange={handleChange} className="form-input" placeholder="e.g. 10" required />
            </div>
            <div className="form-group flex-1">
              <label className="form-label">Max Daily Drawdown (%)</label>
              <input type="number" step="any" name="max_daily_dd_pct" value={form.max_daily_dd_pct} onChange={handleChange} className="form-input" placeholder="e.g. 5" required />
            </div>
            <div className="form-group flex-1">
              <label className="form-label">Max Overall Drawdown (%)</label>
              <input type="number" step="any" name="max_overall_dd_pct" value={form.max_overall_dd_pct} onChange={handleChange} className="form-input" placeholder="e.g. 10" required />
            </div>
          </div>

          <div className="form-row">
            <div className="form-group flex-1">
              <label className="form-label">Current Daily P&L ($)</label>
              <input type="number" step="any" name="current_daily_pnl" value={form.current_daily_pnl} onChange={handleChange} className="form-input" placeholder="0" />
            </div>
            <div className="form-group flex-1">
              <label className="form-label">Current Overall P&L ($)</label>
              <input type="number" step="any" name="current_overall_pnl" value={form.current_overall_pnl} onChange={handleChange} className="form-input" placeholder="0" />
            </div>
          </div>

          <div className="form-row">
            <div className="form-group flex-1">
              <label className="form-label">Phase</label>
              <select name="phase" value={form.phase} onChange={handleChange} className="form-select">
                <option value="Challenge">Challenge</option>
                <option value="Verification">Verification</option>
                <option value="Funded">Funded</option>
              </select>
            </div>
            <div className="form-group flex-1">
              <label className="form-label">Status</label>
              <select name="status" value={form.status} onChange={handleChange} className="form-select">
                <option value="Active">Active</option>
                <option value="Passed">Passed</option>
                <option value="Failed">Failed</option>
              </select>
            </div>
          </div>

          <div className="form-actions" style={{ marginTop: '16px' }}>
            <button type="button" className="btn btn-secondary flex-1" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn btn-primary flex-2" disabled={saving}>{saving ? 'Saving...' : 'Save Account'}</button>
          </div>
        </form>
      </div>
    </div>
  );
};

// ─── Main Page ────────────────────────────────────────────────────────────────

const FundedAccounts = () => {
  const { accounts, loadingAccounts, addAccount, updateAccount, deleteAccount } = useFundedAccounts();
  const [showAdd, setShowAdd] = useState(false);
  const [editingAccount, setEditingAccount] = useState(null);

  const handleAdd = async (payload) => {
    const { success, error } = await addAccount(payload);
    if (success) setShowAdd(false);
    else alert(`Failed to add account: ${error?.message}`);
  };

  const handleEdit = async (payload) => {
    const { id, user_id, created_at, ...updates } = payload;
    const { success, error } = await updateAccount(editingAccount.id, updates);
    if (success) setEditingAccount(null);
    else alert(`Failed to update: ${error?.message}`);
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this funded account? This cannot be undone.')) return;
    const { success, error } = await deleteAccount(id);
    if (!success) alert(`Failed to delete: ${error?.message}`);
  };

  return (
    <div className="page-container">
      <div className="page-header">
        <div>
          <h1 className="page-title">Funded Account Tracker</h1>
          <p className="page-subtitle">Monitor your prop firm challenges and funded accounts.</p>
        </div>
        <button className="btn btn-primary" onClick={() => setShowAdd(true)}>
          <Plus size={18} /> Add Account
        </button>
      </div>

      {loadingAccounts ? (
        <div style={{ textAlign: 'center', padding: '48px', color: 'var(--text-secondary)' }}>Loading accounts...</div>
      ) : accounts.length === 0 ? (
        <div className="empty-state">
          <Wallet size={48} color="var(--text-muted)" />
          <h3>No funded accounts yet</h3>
          <p>Add your first prop firm challenge or funded account to start tracking.</p>
          <button className="btn btn-primary" onClick={() => setShowAdd(true)}><Plus size={16} /> Add Account</button>
        </div>
      ) : (
        <div className="accounts-grid">
          {accounts.map((acc) => (
            <AccountCard key={acc.id} account={acc} onEdit={setEditingAccount} onDelete={handleDelete} />
          ))}
        </div>
      )}

      {showAdd && (
        <AccountModal title="Add Funded Account" initial={EMPTY_FORM} onSave={handleAdd} onClose={() => setShowAdd(false)} />
      )}
      {editingAccount && (
        <AccountModal title="Edit Account" initial={editingAccount} onSave={handleEdit} onClose={() => setEditingAccount(null)} />
      )}
    </div>
  );
};

export default FundedAccounts;
