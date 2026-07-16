import React, { createContext, useState, useEffect, useContext, useCallback } from 'react';
import { supabase } from '../supabase';
import { useAuth } from './AuthContext';

const FundedAccountContext = createContext({});

export const FundedAccountProvider = ({ children }) => {
  const [accounts, setAccounts] = useState([]);
  const [loadingAccounts, setLoadingAccounts] = useState(true);
  const { user } = useAuth();

  useEffect(() => {
    if (user) fetchAccounts();
  }, [user]);

  const fetchAccounts = async () => {
    setLoadingAccounts(true);
    try {
      const { data, error } = await supabase
        .from('funded_accounts')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setAccounts(data || []);
    } catch (error) {
      console.error('Error fetching funded accounts:', error.message);
    } finally {
      setLoadingAccounts(false);
    }
  };

  const addAccount = async (accountData) => {
    try {
      const { data, error } = await supabase
        .from('funded_accounts')
        .insert([{ ...accountData, user_id: user.id }])
        .select();

      if (error) throw error;
      setAccounts((prev) => [data[0], ...prev]);
      return { success: true, data: data[0] };
    } catch (error) {
      console.error('Error adding account:', error.message);
      return { success: false, error };
    }
  };

  const updateAccount = async (id, updates) => {
    try {
      const { data, error } = await supabase
        .from('funded_accounts')
        .update(updates)
        .eq('id', id)
        .eq('user_id', user.id)
        .select();

      if (error) throw error;
      setAccounts((prev) => prev.map((a) => (a.id === id ? data[0] : a)));
      return { success: true, data: data[0] };
    } catch (error) {
      console.error('Error updating account:', error.message);
      return { success: false, error };
    }
  };

  const deleteAccount = async (id) => {
    try {
      const { error } = await supabase
        .from('funded_accounts')
        .delete()
        .eq('id', id)
        .eq('user_id', user.id);

      if (error) throw error;
      setAccounts((prev) => prev.filter((a) => a.id !== id));
      return { success: true };
    } catch (error) {
      console.error('Error deleting account:', error.message);
      return { success: false, error };
    }
  };

  /**
   * THE SINGLE SOURCE OF TRUTH RECALCULATION.
   *
   * Fetches every trade linked to `accountId` from Supabase, sums their
   * `pnl` values to derive `current_overall_pnl` and `current_daily_pnl`,
   * then writes those values back to the funded_accounts row and updates
   * local React state — so every page re-renders instantly with correct data.
   *
   * Called after EVERY trade create / update / delete operation.
   * Never manually increment or decrement — always recompute from scratch.
   */
  const recalcAccountFromTrades = useCallback(async (accountId) => {
    if (!accountId || !user) return;

    try {
      // 1. Fetch all trades for this funded account
      const { data: trades, error: tradeErr } = await supabase
        .from('trades')
        .select('pnl, date')
        .eq('funded_account_id', accountId)
        .eq('user_id', user.id);

      if (tradeErr) throw tradeErr;

      // 2. Compute overall P&L = sum of every trade's net P&L
      let overallPnl = 0;
      let dailyPnl = 0;
      const todayStr = new Date().toISOString().slice(0, 10);

      for (const t of trades || []) {
        const pnl = Number(t.pnl) || 0;
        overallPnl += pnl;

        // current_daily_pnl = sum of pnl for trades on today's date
        const dateStr = typeof t.date === 'string' ? t.date.slice(0, 10) : '';
        if (dateStr === todayStr) {
          dailyPnl += pnl;
        }
      }

      // Round to 2 decimal places to avoid floating-point drift
      overallPnl = parseFloat(overallPnl.toFixed(2));
      dailyPnl = parseFloat(dailyPnl.toFixed(2));

      // 3. Persist the recalculated values to Supabase
      const { data: updated, error: updateErr } = await supabase
        .from('funded_accounts')
        .update({
          current_overall_pnl: overallPnl,
          current_daily_pnl: dailyPnl,
        })
        .eq('id', accountId)
        .eq('user_id', user.id)
        .select();

      if (updateErr) throw updateErr;

      // 4. Update local React state immediately — no page refresh needed
      if (updated && updated[0]) {
        setAccounts((prev) =>
          prev.map((a) => (a.id === accountId ? updated[0] : a))
        );
      }
    } catch (err) {
      console.error('recalcAccountFromTrades error:', err.message);
    }
  }, [user]);

  return (
    <FundedAccountContext.Provider
      value={{
        accounts,
        loadingAccounts,
        fetchAccounts,
        addAccount,
        updateAccount,
        deleteAccount,
        recalcAccountFromTrades,
      }}
    >
      {children}
    </FundedAccountContext.Provider>
  );
};

export const useFundedAccounts = () => useContext(FundedAccountContext);
