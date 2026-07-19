/**
 * riskCalc.js
 * -----------
 * Auto-detects asset class from a trading pair/symbol and calculates:
 *   - Risk Amount ($) = |Entry − SL| × lotSize × contractSize
 *   - Risk %          = (riskAmount ÷ accountBalance) × 100
 *
 * ALL calculations are purely frontend — no server needed.
 */

// ── Asset Class Detection ─────────────────────────────────────────────────────

const FOREX_PAIRS = new Set([
  'EURUSD','GBPUSD','USDJPY','AUDUSD','NZDUSD','USDCAD','USDCHF',
  'EURJPY','GBPJPY','AUDJPY','EURAUD','EURGBP','GBPAUD','EURNZD',
  'AUDCAD','AUDNZD','CADCHF','NZDCHF','AUDCHF','EURCAD',
  'GBPCAD','GBPCHF','GBPNZD','NZDJPY','NZDCAD','USDMXN','USDZAR',
  'USDNOK','USDSEK','USDTRY','EURHUF','USDPLN','USDSGD','USDHKD',
  'USDCNH','EURPLN','EURTRY',
]);

const GOLD_SYMBOLS  = new Set(['XAUUSD', 'GOLD', 'XAUEUR']);
const SILVER_SYMBOLS = new Set(['XAGUSD', 'SILVER', 'XAGEUR']);

const INDEX_SYMBOLS = new Set([
  'US100','NAS100','NASDAQ','NDX',
  'US30','DOW','DJI','DJIA',
  'US500','SP500','SPX500','SPX',
  'GER40','DAX','GER30',
  'UK100','FTSE',
  'AUS200','ASX200',
  'JPN225','NIKKEI',
  'FRA40','CAC40',
  'EU50','STOXX50',
  'HK50','SUI20','NED25','SPA35',
]);

const CRYPTO_SUFFIXES = ['BTC','ETH','SOL','BNB','XRP','ADA','DOGE','LTC',
  'AVAX','MATIC','DOT','LINK','UNI','SHIB','ATOM','APT','ARB','OP'];

/**
 * @param {string} symbol - e.g. "EURUSD", "XAUUSD", "BTCUSD", "NAS100"
 * @returns {'forex'|'gold'|'silver'|'index'|'crypto'|'stock'}
 */
export function detectAssetClass(symbol) {
  if (!symbol) return 'forex';
  const s = symbol.toUpperCase().trim();

  if (GOLD_SYMBOLS.has(s))   return 'gold';
  if (SILVER_SYMBOLS.has(s)) return 'silver';
  if (INDEX_SYMBOLS.has(s))  return 'index';
  if (FOREX_PAIRS.has(s))    return 'forex';

  // Crypto: starts or ends with a known crypto ticker
  for (const tok of CRYPTO_SUFFIXES) {
    if (s.startsWith(tok) || s.endsWith(tok)) return 'crypto';
  }

  // JPY pairs: detect by suffix (covers custom pairs like USDJPY variants)
  if (s.endsWith('JPY')) return 'forex';

  // 6-char all-alpha → likely a Forex pair we don't have listed
  if (/^[A-Z]{6}$/.test(s)) return 'forex';

  // Everything else: treat as stock / CFD
  return 'stock';
}

// ── Contract / Pip Specifications ─────────────────────────────────────────────

/**
 * Returns the pip/point value in USD per standard lot
 * for the dominant quote currency or instrument type.
 *
 * For Forex: 1 standard lot = 100,000 units
 *   - USD-quoted pairs (EURUSD, GBPUSD …): $10 per pip per lot
 *   - JPY-quoted pairs (USDJPY, EURJPY …): ≈$9.xx, but we use
 *     pip = 0.01, contract = 100,000 → raw $ value = price-diff × 100,000
 *
 * NOTE: We return the raw formula inputs rather than a static pip value
 *       so the caller can handle JPY differently.
 */
function getForexSpec(symbol) {
  const s = symbol.toUpperCase();
  if (s.endsWith('JPY')) {
    // 1 lot = 100,000 units; price quoted in JPY, so 1 pip = 0.01
    return { contractSize: 100_000, pipSize: 0.01, pipValueFactor: null }; // variable
  }
  // Standard: 1 lot = 100,000 units; 1 pip = 0.0001; pip value = $10
  return { contractSize: 100_000, pipSize: 0.0001, pipValueFactor: 10 };
}

/** Gold: 1 lot = 100 oz; price in USD/oz → $value = priceDiff × 100 */
function getGoldSpec() {
  return { contractSize: 100 };
}

/** Silver: 1 lot = 5,000 oz */
function getSilverSpec() {
  return { contractSize: 5_000 };
}

/**
 * Index point values (USD per point per lot)
 * These are the standard CFD specs from most brokers.
 */
function getIndexSpec(symbol) {
  const s = symbol.toUpperCase();
  if (['US100','NAS100','NASDAQ','NDX'].some(k => s.includes(k)))
    return { contractSize: 20 };      // $20 / point per mini-lot equivalent; we scale by lots
  if (['US30','DOW','DJI','DJIA'].some(k => s.includes(k)))
    return { contractSize: 5 };       // $5 / point
  if (['US500','SP500','SPX500','SPX'].some(k => s.includes(k)))
    return { contractSize: 50 };      // $50 / point (standard S&P future equivalent)
  if (['GER40','DAX','GER30'].some(k => s.includes(k)))
    return { contractSize: 25 };      // €25 / point, approximate USD
  if (['UK100','FTSE'].some(k => s.includes(k)))
    return { contractSize: 10 };
  if (['AUS200','ASX200'].some(k => s.includes(k)))
    return { contractSize: 25 };
  if (['JPN225','NIKKEI'].some(k => s.includes(k)))
    return { contractSize: 500 };     // ¥500 / point, approximate USD after conversion
  // Default
  return { contractSize: 10 };
}

/** Crypto: 1 lot = 1 coin (BTC), so value = priceDiff × lotSize */
function getCryptoSpec() {
  return { contractSize: 1 };
}

/** Stock CFD: 1 lot = 1 share */
function getStockSpec() {
  return { contractSize: 1 };
}

// ── Main Calculation Function ─────────────────────────────────────────────────

/**
 * calculateRiskAmount
 * -------------------
 * @param {object} params
 * @param {string} params.pair        - e.g. "EURUSD"
 * @param {number|null} params.entry  - entry price
 * @param {number|null} params.sl     - stop-loss price
 * @param {number|null} params.lotSize - lot size (e.g. 0.01, 1.0)
 * @returns {number|null} risk amount in USD, or null if inputs are insufficient
 */
export function calculateRiskAmount({ pair, entry, sl, lotSize }) {
  if (entry == null || sl == null || lotSize == null) return null;
  if (lotSize <= 0) return null;

  const priceDiff = Math.abs(entry - sl);
  if (priceDiff === 0) return null;

  const assetClass = detectAssetClass(pair);

  switch (assetClass) {
    case 'forex': {
      const { contractSize, pipSize, pipValueFactor } = getForexSpec(pair);
      const s = (pair || '').toUpperCase();

      if (s.endsWith('JPY')) {
        // priceDiff already in JPY pips (0.01 increments)
        // USD value = (priceDiff / currentPrice) × contractSize × lotSize
        // We don't have live rates, so approximate: pipValue = priceDiff × contractSize × lotSize / ~approxJPY
        // Best approximation without live feed: use raw price diff × contractSize
        // This gives the JPY amount; dividing by a hardcoded ~150 gives a rough USD figure.
        // For a production app you'd fetch the live JPY/USD rate; here we use price-diff approach
        const rawJPY = priceDiff * contractSize * lotSize;
        // Approximate JPY→USD at current market (use entry as proxy)
        const approxUSD = rawJPY / entry;
        return parseFloat(approxUSD.toFixed(2));
      }

      // Standard USD-quoted pair: pips = priceDiff / pipSize; value = pips × pipValueFactor × lots
      const pips = priceDiff / pipSize;
      return parseFloat((pips * pipValueFactor * lotSize).toFixed(2));
    }

    case 'gold': {
      const { contractSize } = getGoldSpec();
      return parseFloat((priceDiff * contractSize * lotSize).toFixed(2));
    }

    case 'silver': {
      const { contractSize } = getSilverSpec();
      return parseFloat((priceDiff * contractSize * lotSize).toFixed(2));
    }

    case 'index': {
      const { contractSize } = getIndexSpec(pair);
      return parseFloat((priceDiff * contractSize * lotSize).toFixed(2));
    }

    case 'crypto':
    case 'stock':
    default: {
      // Simple: riskAmount = priceDiff × lotSize (1 lot = 1 coin/share)
      return parseFloat((priceDiff * lotSize).toFixed(2));
    }
  }
}

/**
 * calculateRiskPercent
 * --------------------
 * @param {number|null} riskAmount     - in USD
 * @param {number|null} accountBalance - in USD
 * @returns {number|null} risk % (e.g. 1.05), or null
 */
export function calculateRiskPercent(riskAmount, accountBalance) {
  if (!riskAmount || !accountBalance || accountBalance <= 0) return null;
  return parseFloat(((riskAmount / accountBalance) * 100).toFixed(2));
}
