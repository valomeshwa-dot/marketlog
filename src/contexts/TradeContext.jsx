import React, { createContext, useState, useEffect, useContext, useRef } from 'react';
import { supabase } from '../supabase';
import { useAuth } from './AuthContext';
import { generateAiReview } from '../utils/aiReview';

const TradeContext = createContext({});

export const TradeProvider = ({ children }) => {
  const [trades, setTrades] = useState([]);
  const [loadingTrades, setLoadingTrades] = useState(true);
  const { user } = useAuth();

  // Ref to hold the recalc function injected by FundedAccountContext.
  // Using a ref avoids circular dependency between the two providers.
  const recalcRef = useRef(null);

  /**
   * Called by FundedAccountProvider after it mounts, so TradeContext can
   * trigger recalculation without importing FundedAccountContext directly.
   */
  const registerRecalc = (fn) => {
    recalcRef.current = fn;
  };

  /**
   * Helper: recalculate all funded accounts affected by a trade operation.
   * Accepts a Set/Array of accountId strings (nulls are ignored).
   */
  const recalcAffectedAccounts = async (accountIds) => {
    if (!recalcRef.current) return;
    const unique = [...new Set(accountIds)].filter(Boolean);
    await Promise.all(unique.map((id) => recalcRef.current(id)));
  };

  useEffect(() => {
    if (user) fetchTrades();
  }, [user]);

  const fetchTrades = async () => {
    setLoadingTrades(true);
    try {
      const { data, error } = await supabase
        .from('trades')
        .select('*')
        .eq('user_id', user.id)
        .order('date', { ascending: false });

      if (error) throw error;
      setTrades(data || []);
    } catch (error) {
      console.error('Error fetching trades:', error.message);
      alert('Failed to load trades. Check if your "trades" table has the correct schema and RLS policies.');
    } finally {
      setLoadingTrades(false);
    }
  };

  const addTrade = async (tradeData) => {
    try {
      const { data, error } = await supabase
        .from('trades')
        .insert([{ ...tradeData, user_id: user.id }])
        .select();

      if (error) throw error;

      const newTrade = data[0];
      setTrades((prev) => [newTrade, ...prev]);

      // Recalculate the linked funded account from the trades table (source of truth)
      if (newTrade.funded_account_id) {
        await recalcAffectedAccounts([newTrade.funded_account_id]);
      }

      // Generate AI review asynchronously so it doesn't block UI
      generateAndSaveReview(newTrade.id, newTrade);

      return { success: true, data };
    } catch (error) {
      console.error('Error adding trade:', error.message);
      return { success: false, error };
    }
  };

  const generateAndSaveReview = async (id, tradeData) => {
    try {
      const review = await generateAiReview(tradeData);

      // Update Supabase
      const { data, error } = await supabase
        .from('trades')
        .update({ ai_review: review })
        .eq('id', id)
        .eq('user_id', user.id)
        .select();

      if (error) throw error;

      // Update local state quietly
      setTrades((prev) => prev.map((t) => (t.id === id ? data[0] : t)));
    } catch (error) {
      console.error('Failed to generate AI review:', error);
    }
  };

  const updateTrade = async (id, updates) => {
    try {
      // Capture the OLD trade so we know which account(s) to recalculate
      const oldTrade = trades.find((t) => t.id === id);
      const oldAccountId = oldTrade?.funded_account_id || null;

      const { data, error } = await supabase
        .from('trades')
        .update(updates)
        .eq('id', id)
        .eq('user_id', user.id)
        .select();

      if (error) throw error;

      const updatedTrade = data[0];
      setTrades((prev) => prev.map((t) => (t.id === id ? updatedTrade : t)));

      // Recalculate every affected account:
      // — the OLD account (trade may have been removed from it)
      // — the NEW account (trade may have been moved to it)
      const newAccountId = updatedTrade.funded_account_id || null;
      await recalcAffectedAccounts([oldAccountId, newAccountId]);

      // Regenerate AI review for significant field changes
      generateAndSaveReview(updatedTrade.id, updatedTrade);

      return { success: true, data };
    } catch (error) {
      console.error('Error updating trade:', error.message);
      return { success: false, error };
    }
  };

  const deleteTrade = async (id) => {
    try {
      // Capture the trade before deletion so we know which account to recalc
      const tradeToDelete = trades.find((t) => t.id === id);
      const accountId = tradeToDelete?.funded_account_id || null;

      const { error } = await supabase
        .from('trades')
        .delete()
        .eq('id', id)
        .eq('user_id', user.id);

      if (error) throw error;

      setTrades((prev) => prev.filter((t) => t.id !== id));

      // Recalculate the affected funded account
      if (accountId) {
        await recalcAffectedAccounts([accountId]);
      }

      return { success: true };
    } catch (error) {
      console.error('Error deleting trade:', error.message);
      return { success: false, error };
    }
  };

  return (
    <TradeContext.Provider
      value={{ trades, loadingTrades, fetchTrades, addTrade, updateTrade, deleteTrade, registerRecalc }}
    >
      {children}
    </TradeContext.Provider>
  );
};

export const useTrades = () => useContext(TradeContext);
