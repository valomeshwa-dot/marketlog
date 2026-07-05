import React, { createContext, useState, useEffect, useContext } from 'react';
import { supabase } from '../supabase';
import { useAuth } from './AuthContext';
import { generateAiReview } from '../utils/aiReview';

const TradeContext = createContext({});

export const TradeProvider = ({ children }) => {
  const [trades, setTrades] = useState([]);
  const [loadingTrades, setLoadingTrades] = useState(true);
  const { user } = useAuth();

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

  const addTrade = async (tradeData, syncPnl) => {
    try {
      const { data, error } = await supabase
        .from('trades')
        .insert([{ ...tradeData, user_id: user.id }])
        .select();

      if (error) throw error;
      
      const newTrade = data[0];
      setTrades((prev) => [newTrade, ...prev]);

      // If trade is linked to a funded account, sync P&L automatically
      if (tradeData.funded_account_id && syncPnl) {
        const pnl = Number(tradeData.pnl) || 0;
        await syncPnl(tradeData.funded_account_id, pnl, pnl);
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
      const { data, error } = await supabase
        .from('trades')
        .update(updates)
        .eq('id', id)
        .eq('user_id', user.id)
        .select();

      if (error) throw error;
      
      const updatedTrade = data[0];
      setTrades((prev) => prev.map((t) => (t.id === id ? updatedTrade : t)));
      
      // Regenerate review if significant fields changed
      generateAndSaveReview(updatedTrade.id, updatedTrade);

      return { success: true, data };
    } catch (error) {
      console.error('Error updating trade:', error.message);
      return { success: false, error };
    }
  };

  const deleteTrade = async (id) => {
    try {
      const { error } = await supabase
        .from('trades')
        .delete()
        .eq('id', id)
        .eq('user_id', user.id);

      if (error) throw error;
      setTrades((prev) => prev.filter((t) => t.id !== id));
      return { success: true };
    } catch (error) {
      console.error('Error deleting trade:', error.message);
      return { success: false, error };
    }
  };

  return (
    <TradeContext.Provider value={{ trades, loadingTrades, fetchTrades, addTrade, updateTrade, deleteTrade }}>
      {children}
    </TradeContext.Provider>
  );
};

export const useTrades = () => useContext(TradeContext);
