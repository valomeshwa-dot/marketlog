import React, { useState, useMemo } from 'react';
import { Calculator, DollarSign, Target, Percent, Crosshair, AlertTriangle } from 'lucide-react';
import './Pages.css';

const RiskCalculator = () => {
  const [formData, setFormData] = useState({
    accountSize: '',
    riskPercent: '',
    entryPrice: '',
    stopLoss: '',
    takeProfit: '', // Added Take Profit to calculate RR and Potential Profit
    pair: '',
  });

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const results = useMemo(() => {
    const accountSize = parseFloat(formData.accountSize);
    const riskPercent = parseFloat(formData.riskPercent);
    const entryPrice = parseFloat(formData.entryPrice);
    const stopLoss = parseFloat(formData.stopLoss);
    const takeProfit = parseFloat(formData.takeProfit);

    let dollarRisk = 0;
    let positionSize = 0;
    let rr = 0;
    let potentialProfit = 0;

    const isValid = (val) => !isNaN(val) && val > 0;

    if (isValid(accountSize) && isValid(riskPercent)) {
      dollarRisk = accountSize * (riskPercent / 100);
    }

    if (dollarRisk > 0 && isValid(entryPrice) && isValid(stopLoss)) {
      const riskPerUnit = Math.abs(entryPrice - stopLoss);
      if (riskPerUnit > 0) {
        positionSize = dollarRisk / riskPerUnit;
      }
    }

    if (isValid(entryPrice) && isValid(stopLoss) && isValid(takeProfit)) {
      const risk = Math.abs(entryPrice - stopLoss);
      const reward = Math.abs(takeProfit - entryPrice);
      if (risk > 0) {
        rr = reward / risk;
      }
      if (positionSize > 0) {
        potentialProfit = reward * positionSize;
      }
    }

    return {
      dollarRisk,
      positionSize,
      rr,
      potentialProfit,
      isLong: isValid(entryPrice) && isValid(stopLoss) && entryPrice > stopLoss,
      isShort: isValid(entryPrice) && isValid(stopLoss) && entryPrice < stopLoss,
    };
  }, [formData]);

  const fmt = (n, decimals = 2) => 
    Number(n || 0).toLocaleString(undefined, { minimumFractionDigits: decimals, maximumFractionDigits: decimals });

  return (
    <div className="page-container">
      <div className="page-header">
        <div>
          <h1 className="page-title">Risk Calculator</h1>
          <p className="page-subtitle">Determine exact position sizing and risk parameters.</p>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '24px' }}>
        
        {/* Input Card */}
        <div className="bg-panel card">
          <h2 className="section-title" style={{ marginBottom: '20px', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Calculator size={18} className="text-secondary" /> Parameters
          </h2>
          
          <div className="flex flex-col gap-4">
            <div className="form-group">
              <label className="form-label">Asset / Pair</label>
              <input type="text" name="pair" value={formData.pair} onChange={handleChange} className="form-input" placeholder="e.g. BTC/USD" />
            </div>

            <div className="form-row">
              <div className="form-group flex-1">
                <label className="form-label">Account Size ($)</label>
                <input type="number" step="any" name="accountSize" value={formData.accountSize} onChange={handleChange} className="form-input" placeholder="10000" />
              </div>
              <div className="form-group flex-1">
                <label className="form-label">Risk (%)</label>
                <input type="number" step="any" name="riskPercent" value={formData.riskPercent} onChange={handleChange} className="form-input" placeholder="1.0" />
              </div>
            </div>

            <div className="form-row">
              <div className="form-group flex-1">
                <label className="form-label">Entry Price</label>
                <input type="number" step="any" name="entryPrice" value={formData.entryPrice} onChange={handleChange} className="form-input" placeholder="0.00" />
              </div>
              <div className="form-group flex-1">
                <label className="form-label">Stop Loss</label>
                <input type="number" step="any" name="stopLoss" value={formData.stopLoss} onChange={handleChange} className="form-input" placeholder="0.00" />
              </div>
            </div>
            
            <div className="form-group">
              <label className="form-label">Take Profit (Optional)</label>
              <input type="number" step="any" name="takeProfit" value={formData.takeProfit} onChange={handleChange} className="form-input" placeholder="0.00" />
            </div>
          </div>
        </div>

        {/* Results Card */}
        <div className="bg-panel card" style={{ display: 'flex', flexDirection: 'column' }}>
          <h2 className="section-title" style={{ marginBottom: '20px', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Target size={18} className="text-secondary" /> Calculation Results
          </h2>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', flex: 1 }}>
            
            <div style={{ background: 'var(--bg-base)', padding: '16px', borderRadius: '8px', borderLeft: '4px solid var(--accent-primary)' }}>
              <div style={{ fontSize: '12px', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: '4px' }}>
                Position Size (Units)
              </div>
              <div style={{ fontSize: '28px', fontWeight: '700', color: '#fff' }}>
                {results.positionSize > 0 ? fmt(results.positionSize, 4) : '—'}
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
              <div style={{ background: 'var(--bg-base)', padding: '16px', borderRadius: '8px' }}>
                <div style={{ fontSize: '11px', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: '4px', display: 'flex', alignItems: 'center', gap: '4px' }}>
                  <AlertTriangle size={12} /> Dollar Risk
                </div>
                <div style={{ fontSize: '20px', fontWeight: '600', color: 'var(--trade-loss)' }}>
                  {results.dollarRisk > 0 ? `$${fmt(results.dollarRisk)}` : '—'}
                </div>
              </div>

              <div style={{ background: 'var(--bg-base)', padding: '16px', borderRadius: '8px' }}>
                <div style={{ fontSize: '11px', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: '4px', display: 'flex', alignItems: 'center', gap: '4px' }}>
                  <DollarSign size={12} /> Potential Profit
                </div>
                <div style={{ fontSize: '20px', fontWeight: '600', color: 'var(--trade-profit)' }}>
                  {results.potentialProfit > 0 ? `+$${fmt(results.potentialProfit)}` : '—'}
                </div>
              </div>
            </div>

            <div style={{ background: 'var(--bg-base)', padding: '16px', borderRadius: '8px' }}>
              <div style={{ fontSize: '11px', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: '4px', display: 'flex', alignItems: 'center', gap: '4px' }}>
                <Crosshair size={12} /> Risk / Reward Ratio
              </div>
              <div style={{ fontSize: '20px', fontWeight: '600', color: '#fff' }}>
                {results.rr > 0 ? `1 : ${fmt(results.rr)}` : '—'}
              </div>
            </div>

            {results.isLong && (
              <div style={{ marginTop: 'auto', textAlign: 'center', padding: '12px', background: 'rgba(8, 153, 129, 0.1)', color: 'var(--trade-profit)', borderRadius: '6px', fontSize: '13px', fontWeight: '600' }}>
                Long Position Detected
              </div>
            )}
            {results.isShort && (
              <div style={{ marginTop: 'auto', textAlign: 'center', padding: '12px', background: 'rgba(242, 54, 69, 0.1)', color: 'var(--trade-loss)', borderRadius: '6px', fontSize: '13px', fontWeight: '600' }}>
                Short Position Detected
              </div>
            )}

          </div>
        </div>

      </div>
    </div>
  );
};

export default RiskCalculator;
