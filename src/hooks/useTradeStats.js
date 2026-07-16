import { useMemo } from 'react';
import { useTrades } from '../contexts/TradeContext';

// ── date helpers ─────────────────────────────────────────────────────────────

const toDateStr = (d) => (d instanceof Date ? d.toISOString().slice(0, 10) : String(d));
const todayStr = () => new Date().toISOString().slice(0, 10);

const startOfWeekStr = () => {
  const d = new Date();
  const day = d.getDay(); // 0 = Sun
  const diff = d.getDate() - day + (day === 0 ? -6 : 1); // Mon as start
  return new Date(d.setDate(diff)).toISOString().slice(0, 10);
};

const startOfMonthStr = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`;
};

// ── streak helper ─────────────────────────────────────────────────────────────
const calcStreaks = (sorted) => {
  let winStreak = 0;
  let loseStreak = 0;
  for (const t of sorted) {
    if (t.result === 'Win') winStreak++;
    else break;
  }
  for (const t of sorted) {
    if (t.result === 'Loss') loseStreak++;
    else break;
  }
  return { winStreak, loseStreak };
};

// ── main hook ─────────────────────────────────────────────────────────────────
export const useTradeStats = (accountId = 'ALL') => {
  const { trades, loadingTrades } = useTrades();

  const filteredTrades = useMemo(() => {
    if (accountId === 'ALL') return trades;
    if (accountId === 'personal') return trades.filter(t => !t.funded_account_id);
    return trades.filter(t => t.funded_account_id === accountId);
  }, [trades, accountId]);

  const stats = useMemo(() => {
    if (!filteredTrades || filteredTrades.length === 0) {
      return {
        totalTrades: 0, winCount: 0, lossCount: 0, winRate: 0,
        totalPnl: 0, avgRR: null, avgRisk: null,
        biggestWin: 0, biggestLoss: 0,
        winStreak: 0, loseStreak: 0,
        todayPnl: 0, weekPnl: 0, monthPnl: 0,
        equityCurveAll: [{ date: 'No trades', balance: 0 }],
        recentTrades: [],
        aiInsights: {
          bestStrategy: 'N/A',
          bestSession: 'N/A',
          largestMistake: 'Log more trades to generate insights.',
          suggestedImprovement: 'Keep journaling.',
          avgConfidence: 0
        }
      };
    }

    const today = todayStr();
    const weekStart = startOfWeekStr();
    const monthStart = startOfMonthStr();

    let totalPnl = 0;
    let winCount = 0;
    let lossCount = 0;
    let biggestWin = 0;
    let biggestLoss = 0;
    let biggestLossTrade = null;

    let rrSum = 0; let rrCount = 0;
    let riskSum = 0; let riskCount = 0;

    let todayPnl = 0; let weekPnl = 0; let monthPnl = 0;

    const strategyStats = {};
    const sessionStats = {};
    let confidenceSum = 0;
    let reviewsCount = 0;

    for (const t of filteredTrades) {
      const pnl = Number(t.pnl) || 0;
      const rr = Number(t.rr) || null;
      const risk = Number(t.risk_percent) || null;
      const dateStr = toDateStr(t.date);

      totalPnl += pnl;
      if (t.result === 'Win') winCount++;
      if (t.result === 'Loss') lossCount++;

      if (pnl > biggestWin) biggestWin = pnl;
      if (pnl < biggestLoss) {
        biggestLoss = pnl;
        biggestLossTrade = t;
      }

      if (rr !== null) { rrSum += rr; rrCount++; }
      if (risk !== null) { riskSum += risk; riskCount++; }

      if (dateStr === today) todayPnl += pnl;
      if (dateStr >= weekStart && dateStr <= today) weekPnl += pnl;
      if (dateStr >= monthStart && dateStr <= today) monthPnl += pnl;

      // Strategy Tracking
      if (t.strategy) {
        if (!strategyStats[t.strategy]) strategyStats[t.strategy] = 0;
        strategyStats[t.strategy] += pnl;
      }
      
      // Session Tracking
      if (t.session) {
        if (!sessionStats[t.session]) sessionStats[t.session] = 0;
        sessionStats[t.session] += pnl;
      }

      // AI Reviews Tracking
      if (t.ai_review && t.ai_review.confidence_score) {
        confidenceSum += Number(t.ai_review.confidence_score);
        reviewsCount++;
      }
    }

    const totalTrades = filteredTrades.length;
    const winRate = totalTrades > 0 ? (winCount / totalTrades) * 100 : 0;
    const avgRR = rrCount > 0 ? rrSum / rrCount : null;
    const avgRisk = riskCount > 0 ? riskSum / riskCount : null;

    const { winStreak, loseStreak } = calcStreaks(filteredTrades);

    // Best Strategy & Session
    const bestStrategy = Object.keys(strategyStats).length > 0 
      ? Object.keys(strategyStats).reduce((a, b) => strategyStats[a] > strategyStats[b] ? a : b) 
      : 'N/A';
    
    const bestSession = Object.keys(sessionStats).length > 0
      ? Object.keys(sessionStats).reduce((a, b) => sessionStats[a] > sessionStats[b] ? a : b)
      : 'N/A';

    // Largest Mistake & Suggestion from the biggest losing trade that has an AI review, or the most recent loss
    let largestMistake = "No major mistakes analyzed yet.";
    let suggestedImprovement = "Ensure you are adding detailed notes to your losing trades for better AI feedback.";
    
    if (biggestLossTrade && biggestLossTrade.ai_review) {
      largestMistake = biggestLossTrade.ai_review.mistakes || largestMistake;
      suggestedImprovement = biggestLossTrade.ai_review.suggestions || suggestedImprovement;
    } else {
      const recentLoss = filteredTrades.find(t => t.result === 'Loss' && t.ai_review);
      if (recentLoss) {
        largestMistake = recentLoss.ai_review.mistakes || largestMistake;
        suggestedImprovement = recentLoss.ai_review.suggestions || suggestedImprovement;
      }
    }

    const avgConfidence = reviewsCount > 0 ? (confidenceSum / reviewsCount).toFixed(1) : 0;

    // Equity curve: chronological (oldest → newest)
    const chronological = [...filteredTrades].reverse();
    let balance = 0; // Relative equity curve starting at 0 to easily add to starting balances later if needed
    const equityCurveAll = chronological.map((t) => {
      balance += Number(t.pnl) || 0;
      return { date: t.date, balance: parseFloat(balance.toFixed(2)) };
    });

    return {
      totalTrades,
      winCount,
      lossCount,
      winRate,
      totalPnl,
      avgRR,
      avgRisk,
      biggestWin,
      biggestLoss,
      winStreak,
      loseStreak,
      todayPnl,
      weekPnl,
      monthPnl,
      equityCurveAll,
      recentTrades: filteredTrades.slice(0, 10), // Get 10 recent for the new list
      aiInsights: {
        bestStrategy,
        bestSession,
        largestMistake,
        suggestedImprovement,
        avgConfidence
      }
    };
  }, [filteredTrades]);

  return { ...stats, loadingTrades };
};
