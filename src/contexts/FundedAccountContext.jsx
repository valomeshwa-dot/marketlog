import React, { createContext, useState, useEffect, useContext } from 'react';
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

  // Called by TradeContext after a trade is added/deleted to sync P&L
  const syncAccountPnl = async (accountId, overallPnlDelta, dailyPnlDelta) => {
    const account = accounts.find((a) => a.id === accountId);
    if (!account) return;

    const newOverallPnl = (Number(account.current_overall_pnl) || 0) + overallPnlDelta;
    const newDailyPnl = (Number(account.current_daily_pnl) || 0) + dailyPnlDelta;

    await updateAccount(accountId, {
      current_overall_pnl: newOverallPnl,
      current_daily_pnl: newDailyPnl,
    });
  };

  return (
    <FundedAccountContext.Provider
      value={{ accounts, loadingAccounts, fetchAccounts, addAccount, updateAccount, deleteAccount, syncAccountPnl }}
    >
      {children}
    </FundedAccountContext.Provider>
  );
};

export const useFundedAccounts = () => useContext(FundedAccountContext);
