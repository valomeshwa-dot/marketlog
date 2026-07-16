import React, { useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import Layout from './components/Layout';
import Dashboard from './pages/Dashboard';
import AddTrade from './pages/AddTrade';
import TradeHistory from './pages/TradeHistory';
import Analytics from './pages/Analytics';
import RiskCalculator from './pages/RiskCalculator';
import Settings from './pages/Settings';
import FundedAccounts from './pages/FundedAccounts';
import PerformanceCenter from './pages/PerformanceCenter';
import Auth from './pages/Auth';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { TradeProvider, useTrades } from './contexts/TradeContext';
import { FundedAccountProvider, useFundedAccounts } from './contexts/FundedAccountContext';
import './App.css';

const RecalcBridge = ({ children }) => {
  const { registerRecalc } = useTrades();
  const { recalcAccountFromTrades } = useFundedAccounts();

  useEffect(() => {
    if (registerRecalc) {
      registerRecalc(recalcAccountFromTrades);
    }
  }, [registerRecalc, recalcAccountFromTrades]);

  return <>{children}</>;
};

// Wrap all protected pages in both data providers
const ProtectedRoute = ({ children }) => {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  return (
    <TradeProvider>
      <FundedAccountProvider>
        <RecalcBridge>
          {children}
        </RecalcBridge>
      </FundedAccountProvider>
    </TradeProvider>
  );
};

const AppRoutes = () => {
  const { user } = useAuth();
  return (
    <Routes>
      <Route path="/login" element={user ? <Navigate to="/dashboard" replace /> : <Auth />} />

      <Route path="/" element={<ProtectedRoute><Layout><Navigate to="/dashboard" replace /></Layout></ProtectedRoute>} />
      <Route path="/dashboard" element={<ProtectedRoute><Layout><Dashboard /></Layout></ProtectedRoute>} />
      <Route path="/add-trade" element={<ProtectedRoute><Layout><AddTrade /></Layout></ProtectedRoute>} />
      <Route path="/history" element={<ProtectedRoute><Layout><TradeHistory /></Layout></ProtectedRoute>} />
      <Route path="/analytics" element={<ProtectedRoute><Layout><Analytics /></Layout></ProtectedRoute>} />
      <Route path="/funded" element={<ProtectedRoute><Layout><FundedAccounts /></Layout></ProtectedRoute>} />
      <Route path="/performance" element={<ProtectedRoute><Layout><PerformanceCenter /></Layout></ProtectedRoute>} />
      <Route path="/risk-calculator" element={<ProtectedRoute><Layout><RiskCalculator /></Layout></ProtectedRoute>} />
      <Route path="/settings" element={<ProtectedRoute><Layout><Settings /></Layout></ProtectedRoute>} />
    </Routes>
  );
};

function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
