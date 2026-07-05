import React, { useState, useEffect } from 'react';
import { X, Save, Image as ImageIcon, Trash2, Tag, CheckCircle2 } from 'lucide-react';
import { useTrades } from '../contexts/TradeContext';
import { useFundedAccounts } from '../contexts/FundedAccountContext';
import './EditTradeModal.css';

const TAGS = ['A+', 'FOMO', 'News', 'SMC', 'ICT', 'Liquidity Sweep', 'Breakout', 'Pullback', 'Overtrading', 'Revenge'];
const PAIRS = ['EURUSD', 'GBPUSD', 'USDJPY', 'XAUUSD', 'BTCUSD', 'US100', 'US30'];
const SESSIONS = ['London', 'New York', 'Asian', 'Sydney'];
const STRATEGIES = ['Breakout', 'Reversal', 'Continuation', 'Scalp'];

const EditTradeModal = ({ trade, onClose }) => {
  const { updateTrade, deleteTrade } = useTrades();
  const { accounts } = useFundedAccounts();

  const [formData, setFormData] = useState({ ...trade });
  const [status, setStatus] = useState('idle'); // idle, saving, success

  // Auto-calculate RR
  useEffect(() => {
    const en = Number(formData.entry);
    const sl = Number(formData.stop_loss);
    const tp = Number(formData.take_profit);
    
    if (en && sl && tp && en !== sl) {
      const risk = Math.abs(en - sl);
      const reward = Math.abs(tp - en);
      const rr = (reward / risk).toFixed(2);
      setFormData(prev => ({ ...prev, rr }));
    }
  }, [formData.entry, formData.stop_loss, formData.take_profit]);

  const handleChange = (field, val) => {
    setFormData(prev => ({ ...prev, [field]: val }));
  };

  const handleTagToggle = (tag) => {
    let currentNotes = formData.notes || '';
    if (currentNotes.includes(`[${tag}]`)) {
      currentNotes = currentNotes.replace(`[${tag}]`, '').trim();
    } else {
      currentNotes = `${currentNotes} [${tag}]`.trim();
    }
    handleChange('notes', currentNotes);
  };

  const handleImageUpload = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => handleChange('screenshot_url', reader.result);
      reader.readAsDataURL(file);
    }
  };

  const handlePaste = (e) => {
    const items = e.clipboardData.items;
    for (let i = 0; i < items.length; i++) {
      if (items[i].type.indexOf('image') !== -1) {
        const file = items[i].getAsFile();
        const reader = new FileReader();
        reader.onloadend = () => handleChange('screenshot_url', reader.result);
        reader.readAsDataURL(file);
      }
    }
  };

  const handleSave = async () => {
    setStatus('saving');
    // Sanitize payload for Supabase
    const payload = { ...formData };
    delete payload.ai_review; // Do not overwrite AI review directly, backend updates it
    
    const res = await updateTrade(trade.id, payload);
    if (res.success) {
      setStatus('success');
      setTimeout(() => {
        onClose();
      }, 1500);
    } else {
      alert('Failed to update trade.');
      setStatus('idle');
    }
  };

  const handleDelete = async () => {
    if (window.confirm('Are you sure you want to delete this trade? This cannot be undone.')) {
      await deleteTrade(trade.id);
      onClose();
    }
  };

  return (
    <div className="etm-overlay" onClick={onClose}>
      <div className="etm-modal" onClick={e => e.stopPropagation()} onPaste={handlePaste}>
        <div className="etm-header">
          <div>
            <h2 className="etm-title">Edit Trade</h2>
            <p className="etm-subtitle">Update your journal entry. AI Review will regenerate automatically.</p>
          </div>
          <button className="etm-close" onClick={onClose}><X size={20}/></button>
        </div>

        {status === 'success' ? (
          <div className="etm-success">
            <CheckCircle2 size={48} color="var(--trade-profit)" style={{ marginBottom: '16px' }} />
            <h3 style={{ fontSize: '20px', color: '#fff', marginBottom: '8px' }}>Trade Updated Successfully ✓</h3>
            <p style={{ color: 'var(--text-secondary)' }}>All dashboards have been instantly refreshed.</p>
          </div>
        ) : (
          <div className="etm-body">
            <div className="etm-grid">
              
              {/* Left Col */}
              <div className="etm-col">
                <div className="etm-row">
                  <div className="etm-group">
                    <label>Date</label>
                    <input type="date" value={formData.date || ''} onChange={e => handleChange('date', e.target.value)} />
                  </div>
                  <div className="etm-group">
                    <label>Time</label>
                    <input type="time" value={formData.time || ''} onChange={e => handleChange('time', e.target.value)} />
                  </div>
                </div>

                <div className="etm-group">
                  <label>Funded Account</label>
                  <select value={formData.funded_account_id || ''} onChange={e => handleChange('funded_account_id', e.target.value)}>
                    <option value="">Personal</option>
                    {accounts.map(a => <option key={a.id} value={a.id}>{a.account_name}</option>)}
                  </select>
                </div>

                <div className="etm-row">
                  <div className="etm-group">
                    <label>Pair</label>
                    <input type="text" list="pairs" value={formData.pair || ''} onChange={e => handleChange('pair', e.target.value)} />
                    <datalist id="pairs">{PAIRS.map(p => <option key={p} value={p}/>)}</datalist>
                  </div>
                  <div className="etm-group">
                    <label>Direction</label>
                    <div className="etm-toggle">
                      <button className={formData.type === 'Buy' ? 'buy active' : ''} onClick={() => handleChange('type', 'Buy')}>BUY</button>
                      <button className={formData.type === 'Sell' ? 'sell active' : ''} onClick={() => handleChange('type', 'Sell')}>SELL</button>
                    </div>
                  </div>
                </div>

                <div className="etm-row">
                  <div className="etm-group">
                    <label>Session</label>
                    <select value={formData.session || ''} onChange={e => handleChange('session', e.target.value)}>
                      <option value="">Select...</option>
                      {SESSIONS.map(s => <option key={s} value={s}>{s}</option>)}
                    </select>
                  </div>
                  <div className="etm-group">
                    <label>Strategy</label>
                    <input type="text" list="strats" value={formData.strategy || ''} onChange={e => handleChange('strategy', e.target.value)} />
                    <datalist id="strats">{STRATEGIES.map(s => <option key={s} value={s}/>)}</datalist>
                  </div>
                </div>

                <div className="etm-box">
                  <div className="etm-row">
                    <div className="etm-group">
                      <label>Entry Price</label>
                      <input type="number" step="any" value={formData.entry || ''} onChange={e => handleChange('entry', e.target.value)} />
                    </div>
                    <div className="etm-group">
                      <label>Stop Loss</label>
                      <input type="number" step="any" value={formData.stop_loss || ''} onChange={e => handleChange('stop_loss', e.target.value)} />
                    </div>
                    <div className="etm-group">
                      <label>Take Profit</label>
                      <input type="number" step="any" value={formData.take_profit || ''} onChange={e => handleChange('take_profit', e.target.value)} />
                    </div>
                  </div>
                </div>
              </div>

              {/* Right Col */}
              <div className="etm-col">
                <div className="etm-row">
                  <div className="etm-group">
                    <label>Result</label>
                    <select value={formData.result || ''} onChange={e => handleChange('result', e.target.value)}>
                      <option value="Pending">Pending</option>
                      <option value="Win">Win</option>
                      <option value="Loss">Loss</option>
                      <option value="Breakeven">Breakeven</option>
                    </select>
                  </div>
                  <div className="etm-group">
                    <label>Net P&L ($)</label>
                    <input type="number" step="any" value={formData.pnl || ''} onChange={e => handleChange('pnl', e.target.value)} style={{ color: formData.pnl >= 0 ? 'var(--trade-profit)' : 'var(--trade-loss)', fontWeight: 700 }} />
                  </div>
                </div>

                <div className="etm-row">
                  <div className="etm-group">
                    <label>Risk %</label>
                    <input type="number" step="any" value={formData.risk_percent || ''} onChange={e => handleChange('risk_percent', e.target.value)} />
                  </div>
                  <div className="etm-group">
                    <label>Risk Amount ($)</label>
                    <input type="number" step="any" value={formData.risk_amount || ''} onChange={e => handleChange('risk_amount', e.target.value)} />
                  </div>
                  <div className="etm-group">
                    <label>Reward (RR)</label>
                    <input type="number" step="any" value={formData.rr || ''} onChange={e => handleChange('rr', e.target.value)} style={{ color: 'var(--accent-primary)', fontWeight: 700 }} />
                  </div>
                </div>

                <div className="etm-group">
                  <label style={{ display: 'flex', justifyContent: 'space-between' }}>Notes <Tag size={14}/></label>
                  <textarea rows="4" value={formData.notes || ''} onChange={e => handleChange('notes', e.target.value)} placeholder="Trade rationale, emotions, rules followed..."></textarea>
                  <div className="etm-tags">
                    {TAGS.map(t => (
                      <span key={t} className={`etm-tag ${(formData.notes || '').includes(`[${t}]`) ? 'active' : ''}`} onClick={() => handleTagToggle(t)}>{t}</span>
                    ))}
                  </div>
                </div>

                <div className="etm-group">
                  <label>Screenshot (Paste or Click)</label>
                  <div className="etm-screenshot" onClick={() => document.getElementById('etmFile').click()}>
                    {formData.screenshot_url ? (
                      <div className="etm-img-wrap">
                        <img src={formData.screenshot_url} alt="Trade" />
                        <button className="etm-img-del" onClick={(e) => { e.stopPropagation(); handleChange('screenshot_url', null); }}><Trash2 size={14}/></button>
                      </div>
                    ) : (
                      <div className="etm-img-empty">
                        <ImageIcon size={24} color="var(--text-secondary)"/>
                        <span>Click to upload or Ctrl+V to paste</span>
                      </div>
                    )}
                    <input type="file" id="etmFile" accept="image/*" style={{ display: 'none' }} onChange={handleImageUpload} />
                  </div>
                </div>

              </div>
            </div>

            <div className="etm-footer">
              <button className="etm-btn-del" onClick={handleDelete}><Trash2 size={16}/> Delete Trade</button>
              <div style={{ display: 'flex', gap: '12px' }}>
                <button className="etm-btn-cancel" onClick={onClose} disabled={status === 'saving'}>Cancel</button>
                <button className="etm-btn-save" onClick={handleSave} disabled={status === 'saving'}>
                  {status === 'saving' ? 'Saving...' : <><Save size={16}/> Save Changes</>}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default EditTradeModal;
