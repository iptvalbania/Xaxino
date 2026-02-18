'use client';

import { useState, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { slotsApi } from '@/lib/api';
import { useAuthStore } from '@/store/auth.store';
import { formatEur, generateClientSeed } from '@/lib/utils';
import toast from 'react-hot-toast';

const SYMBOLS = ['🍒', '🍋', '🍊', '🍇', '⭐', '💎', '7️⃣', '🎰'];

function Reel({ symbol, spinning, delay }: { symbol: number; spinning: boolean; delay: number }) {
  return (
    <motion.div
      className="w-16 h-16 sm:w-20 sm:h-20 bg-casino-bg border-2 border-casino-border rounded-xl flex items-center justify-center text-3xl sm:text-4xl overflow-hidden"
      animate={spinning ? {
        y: [0, -200, 200, -100, 0],
        filter: ['blur(0px)', 'blur(4px)', 'blur(4px)', 'blur(2px)', 'blur(0px)'],
      } : {}}
      transition={{ duration: 1.5, delay, ease: 'easeOut' }}
    >
      {spinning ? (
        <motion.div
          animate={{ y: [0, -30, 0] }}
          transition={{ duration: 0.1, repeat: Infinity }}
          className="opacity-50"
        >
          🎰
        </motion.div>
      ) : (
        <motion.span
          key={symbol}
          initial={{ scale: 0.5, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ delay, type: 'spring' }}
        >
          {SYMBOLS[symbol]}
        </motion.span>
      )}
    </motion.div>
  );
}

export default function SlotsPage() {
  const { user, updateBalance } = useAuthStore();
  const [betAmount, setBetAmount] = useState(0.5);
  const [clientSeed] = useState(generateClientSeed);
  const [spinning, setSpinning] = useState(false);
  const [grid, setGrid] = useState<number[][]>([[0,0,0,0,0],[0,0,0,0,0],[0,0,0,0,0]]);
  const [wins, setWins] = useState<any[]>([]);
  const [totalMultiplier, setTotalMultiplier] = useState(0);
  const [lastWin, setLastWin] = useState(0);
  const [showBigWin, setShowBigWin] = useState(false);

  const spin = useCallback(async () => {
    if (spinning) return;
    if (betAmount <= 0 || betAmount > (user?.balance || 0)) {
      toast.error('Invalid bet amount');
      return;
    }

    setSpinning(true);
    setWins([]);
    setLastWin(0);
    setShowBigWin(false);

    try {
      const res = await slotsApi.spin({ betAmount, clientSeed });
      updateBalance((user?.balance || 0) - betAmount);

      setTimeout(() => {
        setGrid(res.data.grid);
        setWins(res.data.wins);
        setTotalMultiplier(res.data.totalMultiplier);
        setLastWin(res.data.winAmount);
        setSpinning(false);
        updateBalance(res.data.balance);

        if (res.data.totalMultiplier >= 50) {
          setShowBigWin(true);
          setTimeout(() => setShowBigWin(false), 3000);
          toast.success(`MEGA WIN! ${formatEur(res.data.winAmount)}! 🎰`);
        } else if (res.data.winAmount > 0) {
          toast.success(`Won ${formatEur(res.data.winAmount)}!`);
        }
      }, 2000);
    } catch (err: any) {
      setSpinning(false);
      toast.error(err.response?.data?.message || 'Error');
    }
  }, [spinning, betAmount, clientSeed, user?.balance, updateBalance]);

  return (
    <div className="max-w-3xl mx-auto">
      <div className="flex items-center gap-3 mb-6">
        <span className="text-4xl">🎰</span>
        <div>
          <h1 className="text-2xl font-black">Slots</h1>
          <p className="text-sm text-gray-500">Match symbols to win big!</p>
        </div>
      </div>

      <div className="card-casino space-y-6 relative overflow-hidden">
        {/* Big win overlay */}
        <AnimatePresence>
          {showBigWin && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 z-10 bg-casino-gold/10 backdrop-blur-sm flex items-center justify-center"
            >
              <motion.div
                initial={{ scale: 0.3, rotate: -10 }}
                animate={{ scale: 1, rotate: 0 }}
                className="text-center"
              >
                <div className="text-6xl mb-2">🎰</div>
                <div className="text-4xl font-black text-casino-gold neon-text mb-2">BIG WIN!</div>
                <div className="text-3xl font-black text-white">{formatEur(lastWin)}</div>
                <div className="text-casino-accent mt-1">{totalMultiplier}x multiplier</div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Slot machine display */}
        <div className="bg-casino-bg rounded-2xl p-4 border-2 border-casino-border relative">
          {/* Top decoration */}
          <div className="flex justify-center gap-2 mb-3">
            {[...Array(5)].map((_, i) => (
              <div key={i} className={`w-2 h-2 rounded-full transition-colors ${wins.some(w => w.paylineIndex === 0) ? 'bg-casino-gold' : 'bg-casino-border'}`} />
            ))}
          </div>

          {/* Grid */}
          <div className="space-y-2">
            {grid.map((row, rowIdx) => (
              <div key={rowIdx} className="flex gap-2 justify-center">
                {row.map((sym, colIdx) => {
                  const isWinning = wins.some(
                    (w) => w.paylineIndex === rowIdx && colIdx < w.count
                  );
                  return (
                    <div
                      key={colIdx}
                      className={`relative ${isWinning ? 'ring-2 ring-casino-gold rounded-xl' : ''}`}
                    >
                      <Reel symbol={sym} spinning={spinning} delay={colIdx * 0.2} />
                      {isWinning && (
                        <motion.div
                          className="absolute inset-0 bg-casino-gold/20 rounded-xl"
                          animate={{ opacity: [0.2, 0.5, 0.2] }}
                          transition={{ duration: 0.8, repeat: Infinity }}
                        />
                      )}
                    </div>
                  );
                })}
              </div>
            ))}
          </div>

          {/* Bottom decoration */}
          <div className="flex justify-center gap-2 mt-3">
            {[...Array(5)].map((_, i) => (
              <div key={i} className={`w-2 h-2 rounded-full transition-colors ${wins.length > 1 ? 'bg-casino-gold' : 'bg-casino-border'}`} />
            ))}
          </div>
        </div>

        {/* Win display */}
        {lastWin > 0 && !spinning && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-casino-green/10 border border-casino-green rounded-xl p-3 text-center"
          >
            <div className="text-casino-green font-black text-xl">
              WIN: {formatEur(lastWin)} ({totalMultiplier}x)
            </div>
            {wins.map((w, i) => (
              <div key={i} className="text-sm text-gray-400 mt-1">
                {SYMBOLS[w.symbol]} × {w.count} = {w.multiplier}x
              </div>
            ))}
          </motion.div>
        )}

        {/* Symbol pay table */}
        <div className="bg-casino-bg/50 rounded-xl p-3">
          <div className="text-xs text-gray-500 mb-2">Pay Table (5 in a row)</div>
          <div className="grid grid-cols-4 gap-2">
            {SYMBOLS.map((sym, i) => (
              <div key={i} className="text-center">
                <div className="text-xl">{sym}</div>
                <div className="text-xs text-casino-gold">{[5, 8, 10, 15, 50, 100, 500, 500][i]}x</div>
              </div>
            ))}
          </div>
        </div>

        {/* Controls */}
        <div className="flex gap-3 items-center">
          <div className="flex-1">
            <label className="block text-xs text-gray-500 mb-1">Bet Amount</label>
            <input
              type="number"
              value={betAmount}
              onChange={(e) => setBetAmount(Math.max(0.1, parseFloat(e.target.value) || 0.1))}
              className="input-casino"
              disabled={spinning}
              min="0.1"
              step="0.1"
            />
          </div>
          <div className="flex gap-1 pt-4">
            {[0.5, 1, 5].map((v) => (
              <button
                key={v}
                onClick={() => setBetAmount(v)}
                disabled={spinning}
                className="px-2 py-1 text-xs rounded-lg bg-casino-card border border-casino-border text-gray-400 hover:text-white transition-all"
              >
                {v}
              </button>
            ))}
          </div>
          <motion.button
            onClick={spin}
            disabled={spinning}
            whileHover={{ scale: spinning ? 1 : 1.05 }}
            whileTap={{ scale: 0.95 }}
            className="mt-4 px-8 py-4 bg-gradient-accent rounded-xl font-black text-lg
              disabled:opacity-50 hover:shadow-neon-accent transition-all"
          >
            {spinning ? <div className="spinner" /> : '🎰 SPIN'}
          </motion.button>
        </div>
      </div>
    </div>
  );
}
