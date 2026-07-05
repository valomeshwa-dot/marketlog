export const dummyTrades = [
  { id: 'TR-001', pair: 'BTC/USD', type: 'Long', entry: 42500, exit: 43200, size: 0.5, pnl: 350, date: '2023-10-25', status: 'Win', session: 'New York', strategy: 'Breakout' },
  { id: 'TR-002', pair: 'ETH/USD', type: 'Short', entry: 2200, exit: 2250, size: 5, pnl: -250, date: '2023-10-26', status: 'Loss', session: 'London', strategy: 'Mean Reversion' },
  { id: 'TR-003', pair: 'SOL/USD', type: 'Long', entry: 35.5, exit: 42.0, size: 100, pnl: 650, date: '2023-10-27', status: 'Win', session: 'New York', strategy: 'Trend Following' },
  { id: 'TR-004', pair: 'LINK/USD', type: 'Long', entry: 11.2, exit: 10.8, size: 500, pnl: -200, date: '2023-10-28', status: 'Loss', session: 'Tokyo', strategy: 'Breakout' },
  { id: 'TR-005', pair: 'AVAX/USD', type: 'Short', entry: 18.5, exit: 16.0, size: 200, pnl: 500, date: '2023-10-29', status: 'Win', session: 'London', strategy: 'Scalping' },
  { id: 'TR-006', pair: 'BTC/USD', type: 'Short', entry: 44000, exit: 43800, size: 1.0, pnl: 200, date: '2023-10-30', status: 'Win', session: 'New York', strategy: 'Scalping' },
  { id: 'TR-007', pair: 'ETH/USD', type: 'Long', entry: 2300, exit: 2300, size: 3, pnl: 0, date: '2023-10-31', status: 'Breakeven', session: 'Sydney', strategy: 'Mean Reversion' },
];

export const portfolioStats = {
  totalBalance: 12450.50,
  totalProfit: 1050.00,
  totalTrades: 42,
  winRate: 64.5,
  averageRR: '1:2.4',
  currentStreak: '+3 Wins',
  biggestWin: 1250.00,
  biggestLoss: -450.00,
  profitTarget: 5000,
  currentProfitForTarget: 3200,
  dailyDrawdown: 1.2,
  overallDrawdown: 4.5,
};

export const chartData = [
  { date: 'Oct 25', balance: 11400 },
  { date: 'Oct 26', balance: 11150 },
  { date: 'Oct 27', balance: 11800 },
  { date: 'Oct 28', balance: 11600 },
  { date: 'Oct 29', balance: 12100 },
  { date: 'Oct 30', balance: 12450 },
];

export const monthlyProfitData = [
  { month: 'May', profit: -500 },
  { month: 'Jun', profit: 1200 },
  { month: 'Jul', profit: 800 },
  { month: 'Aug', profit: 2100 },
  { month: 'Sep', profit: -300 },
  { month: 'Oct', profit: 1050 },
];

export const winRateByWeekday = [
  { day: 'Mon', winRate: 45 },
  { day: 'Tue', winRate: 65 },
  { day: 'Wed', winRate: 75 },
  { day: 'Thu', winRate: 50 },
  { day: 'Fri', winRate: 80 },
];

export const winRateBySession = [
  { name: 'New York', value: 68 },
  { name: 'London', value: 55 },
  { name: 'Tokyo', value: 42 },
  { name: 'Sydney', value: 50 },
];

export const winRateByStrategy = [
  { name: 'Breakout', value: 72 },
  { name: 'Mean Reversion', value: 45 },
  { name: 'Trend Following', value: 85 },
  { name: 'Scalping', value: 60 },
];

export const calendarData = [
  // Example October Calendar Data
  { date: '2023-10-01', pnl: 0 }, { date: '2023-10-02', pnl: 150 }, { date: '2023-10-03', pnl: -50 }, { date: '2023-10-04', pnl: 200 }, { date: '2023-10-05', pnl: -100 }, { date: '2023-10-06', pnl: 300 }, { date: '2023-10-07', pnl: 0 },
  { date: '2023-10-08', pnl: 0 }, { date: '2023-10-09', pnl: 450 }, { date: '2023-10-10', pnl: -200 }, { date: '2023-10-11', pnl: 100 }, { date: '2023-10-12', pnl: -50 }, { date: '2023-10-13', pnl: 600 }, { date: '2023-10-14', pnl: 0 },
  { date: '2023-10-15', pnl: 0 }, { date: '2023-10-16', pnl: 120 }, { date: '2023-10-17', pnl: 340 }, { date: '2023-10-18', pnl: -150 }, { date: '2023-10-19', pnl: 80 }, { date: '2023-10-20', pnl: 250 }, { date: '2023-10-21', pnl: 0 },
  { date: '2023-10-22', pnl: 0 }, { date: '2023-10-23', pnl: -300 }, { date: '2023-10-24', pnl: 50 }, { date: '2023-10-25', pnl: 350 }, { date: '2023-10-26', pnl: -250 }, { date: '2023-10-27', pnl: 650 }, { date: '2023-10-28', pnl: -200 },
  { date: '2023-10-29', pnl: 500 }, { date: '2023-10-30', pnl: 200 }, { date: '2023-10-31', pnl: 0 },
];
