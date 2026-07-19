export const generateAiReview = async (trade) => {
  const apiKey = import.meta.env.VITE_GEMINI_API_KEY;
  const brokerage = trade.brokerage_fee !== undefined && trade.brokerage_fee !== null ? trade.brokerage_fee : 0;
  
  const prompt = `
    You are an expert trading psychologist and technical analyst.
    Analyze the following trade and provide a constructive review.
    
    Trade Details:
    - Pair: ${trade.pair}
    - Type: ${trade.type}
    - Strategy: ${trade.strategy || 'None'}
    - Session: ${trade.session || 'None'}
    - Result: ${trade.result}
    - P&L (Net): $${trade.pnl || 0}
    - Risk/Reward: ${trade.rr || 'Unknown'}
    - Notes: ${trade.notes || 'None'}
    - Brokerage Fee: $${brokerage}

    Provide your analysis STRICTLY as a JSON object with the following keys. Do not include markdown formatting or backticks around the JSON.
    {
      "what_went_well": "A short paragraph on what the trader did correctly.",
      "mistakes": "A short paragraph on potential mistakes or areas for improvement. If the brokerage fee is high relative to the risk amount or trade size (e.g. eating materially into profitability), make sure to mention that here.",
      "suggestions": "Actionable advice for the next trade. If the brokerage fee is high relative to the risk amount or trade size, mention here that commission costs are materially affecting profitability (e.g. 'Your average brokerage cost is high relative to your average trade size. Consider reducing overtrading or using a lower-cost broker.').",
      "confidence_score": <number 1-10>,
      "discipline_score": <number 1-10>
    }
  `;

  if (!apiKey) {
    console.warn("No VITE_GEMINI_API_KEY found. Using heuristic mock review.");
    return generateHeuristicReview(trade);
  }

  try {
    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }]
      })
    });

    const data = await response.json();
    let text = data.candidates[0].content.parts[0].text;
    
    // Clean up potential markdown formatting from the response
    text = text.replace(/```json/g, '').replace(/```/g, '').trim();
    
    return JSON.parse(text);
  } catch (error) {
    console.error("AI Review Generation Failed:", error);
    return generateHeuristicReview(trade); // Fallback
  }
};

const generateHeuristicReview = (trade) => {
  const isWin = trade.result === 'Win';
  const hasStrategy = !!trade.strategy;
  const hasNotes = !!trade.notes && trade.notes.length > 10;
  const brokerage = Number(trade.brokerage_fee) || 0;
  const risk = Number(trade.risk_amount) || 0;
  
  let well = "You executed a trade in the market.";
  let mistakes = "No specific mistakes identified.";
  let suggestions = "Continue to log your trades consistently.";
  let conf = 5;
  let disc = 5;

  if (isWin) {
    well = `Good job securing a profit on ${trade.pair}. `;
    if (hasStrategy) well += `Sticking to your ${trade.strategy} strategy paid off.`;
    disc += 2;
    conf += 3;
    suggestions = "Ensure you are taking partial profits if the market conditions change.";
  } else if (trade.result === 'Loss') {
    mistakes = `Taking a loss on ${trade.pair} is part of the game. `;
    if (!hasNotes) mistakes += `You didn't leave many notes, making it hard to review your thought process.`;
    disc -= 1;
    conf -= 2;
    suggestions = "Review your entry criteria and ensure your stop loss was placed technically, not arbitrarily.";
  }

  if (hasNotes) {
    well += " Excellent job journaling your thoughts.";
    disc += 2;
  } else {
    suggestions += " Try to write more detailed notes during the trade to capture your emotional state.";
    disc -= 1;
  }

  // Check if brokerage fee is high relative to risk size (e.g. > 5%)
  if (risk > 0 && (brokerage / risk) > 0.05) {
    mistakes += " Your commission/brokerage costs are high relative to your risk size, eating into your profits.";
    suggestions += " Your average brokerage cost is high relative to your average trade size. Consider reducing overtrading or using a lower-cost broker.";
  }

  return {
    what_went_well: well.trim(),
    mistakes: mistakes.trim(),
    suggestions: suggestions.trim(),
    confidence_score: Math.min(Math.max(conf, 1), 10),
    discipline_score: Math.min(Math.max(disc, 1), 10)
  };
};
