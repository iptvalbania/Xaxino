'use client';

import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { formatEur } from '@/lib/utils';
import { adminApi } from '@/lib/api';

interface Bet {
  id: string;
  game: string;
  betAmount: number;
  winAmount: number;
  multiplier: number;
  isWin: boolean;
  user: { username: string };
  createdAt: string;
}

const GAME_ICONS: Record<string, string> = {
  DICE: '🎲',
  CRASH: '🚀',
  MINES: '💣',
  ROULETTE: '🎡',
  BLACKJACK: '🃏',
  SLOTS: '🎰',
};

export function LiveBetsFeed() {
  const [bets, setBets] = useState<Bet[]>([]);

  useEffect(() => {
    const fetch = async () => {
      try {
        const res = await adminApi.getBets(1, 20);
        setBets(res.data.bets.slice(0, 15));
      } catch {}
    };
    fetch();
    const interval = setInterval(fetch, 5000);
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="hidden xl:flex flex-col w-64 h-screen bg-casino-surface border-l border-casino-border fixed right-0 top-0">
      <div className="p-4 border-b border-casino-border">
        <h3 className="text-sm font-semibold text-gray-400 flex items-center gap-2">
          <span className="w-2 h-2 bg-casino-green rounded-full animate-pulse" />
          Live Bets
        </h3>
      </div>

      <div className="flex-1 overflow-hidden relative">
        <div className="space-y-1 p-2">
          <AnimatePresence initial={false}>
            {bets.map((bet) => (
              <motion.div
                key={bet.id}
                initial={{ opacity: 0, x: 20, height: 0 }}
                animate={{ opacity: 1, x: 0, height: 'auto' }}
                exit={{ opacity: 0, x: -20, height: 0 }}
                transition={{ duration: 0.3 }}
                className="flex items-center gap-2 p-2 rounded-lg hover:bg-casino-card transition-all cursor-default"
              >
                <span className="text-base shrink-0">{GAME_ICONS[bet.game] || '🎮'}</span>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-gray-400 truncate">{bet.user?.username}</span>
                    <span className={`text-xs font-bold ${bet.isWin ? 'text-casino-green' : 'text-casino-red'}`}>
                      {bet.isWin ? '+' : '-'}{formatEur(Math.abs(bet.winAmount - bet.betAmount))}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-gray-600">{formatEur(bet.betAmount)}</span>
                    {bet.multiplier > 0 && (
                      <span className="text-xs text-casino-accent">{bet.multiplier.toFixed(2)}x</span>
                    )}
                  </div>
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
