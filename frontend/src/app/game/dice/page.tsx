'use client';

import { useState, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { diceApi } from '@/lib/api';
import { useAuthStore } from '@/store/auth.store';
import { formatEur, generateClientSeed } from '@/lib/utils';
import toast from 'react-hot-toast';

interface BetResult {
  roll: number;
  isWin: boolean;
  multiplier: number;
  betAmount: number;
  winAmount: number;
  profit: number;
  balance: number;
}

function DiceRoller({ roll, isRolling }: { roll: number | null; isRolling: boolean }) {
  const getColor = (r: number) => {
    if (r < 25) return 'text-casino-green';
    if (r < 50) return 'text-blue-400';
    if (r < 75) return 'text-casino-gold';
    return 'text-casino-red';
  };

  return (
    <div className="relative flex items-center justify-center h-40">
      {/* Track */}
      <div className="absolute inset-x-0 h-1 bg-casino-border rounded-full mx-8" />

      {/* Colored zones */}
      <div className="absolute inset-x-0 mx-8 h-1 flex overflow-hidden rounded-full">
        <div className="h-full bg-casino-green" style={{ width: '25%' }} />
        <div className="h-full bg-blue-400" style={{ width: '25%' }} />
        <div className="h-full bg-casino-gold" style={{ width: '25%' }} />
        <div className="h-full bg-casino-red" style={{ width: '25%' }} />
      </div>

      {/* Rolling number display */}
      <motion.div
        animate={isRolling ? { scale: [1, 1.1, 1], rotate: [0, 5, -5, 0] } : {}}
        transition={{ duration: 0.5, repeat: isRolling ? Infinity : 0 }}
        className="relative z-10 bg-casino-card border-2 border-casino-accent rounded-2xl px-10 py-6 shadow-neon-accent"
      >
        <motion.span
          key={roll}
          initial={{ scale: 0.5, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          className={`text-6xl font-black tabular-nums ${roll !== null ? getColor(roll) : 'text-gray-500'}`}
        >
          {isRolling ? (
            <span className="text-casino-accent animate-pulse">?</span>
          ) : roll !== null ? (
            roll.toFixed(2)
          ) : (
            '—'
          )}
        </motion.span>
      </motion.div>

      {/* Dice icons on sides */}
      <div className="absolute left-4 text-3xl opacity-30">🎲</div>
      <div className="absolute right-4 text-3xl opacity-30">🎲</div>
    </div>
  );
}

function BetHistoryRow({ result }: { result: BetResult & { id: string } }) {
  return (
    <motion.div
      initial={{ opacity: 0, x: -20 }}
      animate={{ opacity: 1, x: 0 }}
      className="flex items-center gap-3 p-3 rounded-xl bg-casino-card/50 border border-casino-border/50"
    >
      <span className={`text-xl font-black w-16 text-center ${result.roll < 50 ? 'text-casino-green' : 'text-casino-red'}`}>
        {result.roll.toFixed(2)}
      </span>
      <div className="flex-1">
        <div className="text-sm font-medium">{formatEur(result.betAmount)}</div>
        <div className="text-xs text-gray-500">{result.multiplier.toFixed(2)}x</div>
      </div>
      <div className={`text-right ${result.isWin ? 'text-casino-green' : 'text-casino-red'}`}>
        <div className="text-sm font-bold">
          {result.isWin ? '+' : ''}{formatEur(result.profit)}
        </div>
        <div className="text-xs">{result.isWin ? 'WIN' : 'LOSE'}</div>
      </div>
    </motion.div>
  );
}

export default function DicePage() {
  const { user, updateBalance } = useAuthStore();
  const [betAmount, setBetAmount] = useState(1);
  const [targetNumber, setTargetNumber] = useState(50);
  const [direction, setDirection] = useState<'over' | 'under'>('over');
  const [clientSeed] = useState(generateClientSeed);
  const [isRolling, setIsRolling] = useState(false);
  const [currentRoll, setCurrentRoll] = useState<number | null>(null);
  const [lastResult, setLastResult] = useState<BetResult | null>(null);
  const [history, setHistory] = useState<(BetResult & { id: string })[]>([]);
  const [showWin, setShowWin] = useState(false);

  const winChance = direction === 'over' ? (100 - targetNumber) : targetNumber;
  const multiplier = ((99 / 100) / (winChance / 100)).toFixed(4);
  const potentialWin = (betAmount * parseFloat(multiplier)).toFixed(2);

  const handleBet = useCallback(async () => {
    if (isRolling) return;
    if (betAmount <= 0 || betAmount > (user?.balance || 0)) {
      toast.error('Invalid bet amount');
      return;
    }

    setIsRolling(true);
    setShowWin(false);

    // Simulate rolling animation
    const rollInterval = setInterval(() => {
      setCurrentRoll(Math.random() * 100);
    }, 80);

    try {
      const res = await diceApi.placeBet({ betAmount, targetNumber, direction, clientSeed });
      const result = res.data;

      clearInterval(rollInterval);
      setCurrentRoll(result.roll);
      setLastResult(result);
      updateBalance(result.balance);

      setHistory((prev) => [
        { ...result, id: Math.random().toString() },
        ...prev.slice(0, 14),
      ]);

      if (result.isWin) {
        setShowWin(true);
        setTimeout(() => setShowWin(false), 2000);
        toast.success(`Won ${formatEur(result.winAmount)}! 🎉`);
      } else {
        toast.error(`Lost ${formatEur(result.betAmount)}`);
      }
    } catch (err: any) {
      clearInterval(rollInterval);
      setCurrentRoll(null);
      toast.error(err.response?.data?.message || 'Bet failed');
    } finally {
      setIsRolling(false);
    }
  }, [betAmount, targetNumber, direction, clientSeed, isRolling, user?.balance, updateBalance]);

  const quickAmounts = [0.1, 1, 5, 10, 25, 100];

  return (
    <div className="max-w-4xl mx-auto">
      {/* Header */}
      <div className="flex items-center gap-3 mb-6">
        <span className="text-4xl">🎲</span>
        <div>
          <h1 className="text-2xl font-black">Dice</h1>
          <p className="text-sm text-gray-500">Roll under or over your target number</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left: Controls */}
        <div className="lg:col-span-1 space-y-4">
          <div className="card-casino space-y-4">
            {/* Bet Amount */}
            <div>
              <div className="flex justify-between items-center mb-2">
                <label className="text-sm text-gray-400">Bet Amount</label>
                <span className="text-xs text-casino-accent">{formatEur(user?.balance || 0)} available</span>
              </div>
              <div className="relative">
                <input
                  type="number"
                  value={betAmount}
                  onChange={(e) => setBetAmount(Math.max(0.01, parseFloat(e.target.value) || 0))}
                  className="input-casino pr-16"
                  min="0.01"
                  step="0.01"
                />
                <button
                  onClick={() => setBetAmount((user?.balance || 0) / 2)}
                  className="absolute right-1 top-1/2 -translate-y-1/2 text-xs text-casino-accent hover:text-white bg-casino-border/50 px-2 py-1 rounded-lg transition-colors"
                >
                  ½
                </button>
              </div>
              {/* Quick amounts */}
              <div className="grid grid-cols-3 gap-1.5 mt-2">
                {quickAmounts.map((a) => (
                  <button
                    key={a}
                    onClick={() => setBetAmount(a)}
                    className="text-xs py-1 rounded-lg bg-casino-border/50 hover:bg-casino-accent/30 text-gray-400 hover:text-white transition-all"
                  >
                    {formatEur(a)}
                  </button>
                ))}
              </div>
            </div>

            {/* Direction */}
            <div>
              <label className="block text-sm text-gray-400 mb-2">Direction</label>
              <div className="grid grid-cols-2 gap-2">
                <motion.button
                  whileTap={{ scale: 0.95 }}
                  onClick={() => setDirection('under')}
                  className={`py-2.5 rounded-xl text-sm font-semibold transition-all ${
                    direction === 'under'
                      ? 'bg-casino-green text-white shadow-neon-green'
                      : 'bg-casino-card border border-casino-border text-gray-400 hover:text-white'
                  }`}
                >
                  Roll Under
                </motion.button>
                <motion.button
                  whileTap={{ scale: 0.95 }}
                  onClick={() => setDirection('over')}
                  className={`py-2.5 rounded-xl text-sm font-semibold transition-all ${
                    direction === 'over'
                      ? 'bg-casino-red text-white shadow-neon-red'
                      : 'bg-casino-card border border-casino-border text-gray-400 hover:text-white'
                  }`}
                >
                  Roll Over
                </motion.button>
              </div>
            </div>

            {/* Target */}
            <div>
              <div className="flex justify-between mb-2">
                <label className="text-sm text-gray-400">Target: {targetNumber}</label>
                <span className="text-sm text-gray-400">Win Chance: {winChance}%</span>
              </div>
              <input
                type="range"
                min="2"
                max="98"
                value={targetNumber}
                onChange={(e) => setTargetNumber(parseInt(e.target.value))}
                className="w-full accent-casino-accent cursor-pointer"
              />
              <div className="flex justify-between text-xs text-gray-600 mt-1">
                <span>2</span>
                <span>50</span>
                <span>98</span>
              </div>
            </div>

            {/* Stats */}
            <div className="grid grid-cols-2 gap-2 text-center">
              <div className="bg-casino-bg/50 rounded-xl p-3">
                <div className="text-xs text-gray-500 mb-1">Multiplier</div>
                <div className="text-casino-gold font-bold">{multiplier}x</div>
              </div>
              <div className="bg-casino-bg/50 rounded-xl p-3">
                <div className="text-xs text-gray-500 mb-1">Payout</div>
                <div className="text-casino-green font-bold">{formatEur(parseFloat(potentialWin))}</div>
              </div>
            </div>

            {/* Bet button */}
            <motion.button
              onClick={handleBet}
              disabled={isRolling}
              whileHover={{ scale: isRolling ? 1 : 1.02 }}
              whileTap={{ scale: 0.98 }}
              className="w-full py-4 bg-gradient-accent rounded-xl font-black text-lg tracking-wide
                disabled:opacity-50 disabled:cursor-not-allowed transition-all
                hover:shadow-neon-accent relative overflow-hidden"
            >
              <AnimatePresence>
                {isRolling ? (
                  <motion.span
                    key="rolling"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="flex items-center justify-center gap-2"
                  >
                    <div className="spinner" />
                    Rolling...
                  </motion.span>
                ) : (
                  <motion.span
                    key="bet"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="flex items-center justify-center gap-2"
                  >
                    🎲 Roll Dice
                  </motion.span>
                )}
              </AnimatePresence>
            </motion.button>
          </div>
        </div>

        {/* Right: Game area */}
        <div className="lg:col-span-2 space-y-4">
          {/* Dice roller */}
          <div className="card-casino relative overflow-hidden">
            <DiceRoller roll={currentRoll} isRolling={isRolling} />

            {/* Win overlay */}
            <AnimatePresence>
              {showWin && lastResult?.isWin && (
                <motion.div
                  initial={{ opacity: 0, scale: 0.5 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 1.2 }}
                  className="absolute inset-0 flex items-center justify-center bg-casino-green/10 rounded-2xl"
                >
                  <div className="text-center">
                    <motion.div
                      animate={{ scale: [1, 1.2, 1], rotate: [0, 5, -5, 0] }}
                      transition={{ duration: 0.5, repeat: 2 }}
                      className="text-5xl mb-2"
                    >
                      🎉
                    </motion.div>
                    <div className="text-2xl font-black text-casino-green">
                      +{formatEur(lastResult.winAmount)}
                    </div>
                    <div className="text-casino-gold">{lastResult.multiplier.toFixed(2)}x</div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Last result */}
            {lastResult && !isRolling && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="mt-4 p-3 rounded-xl bg-casino-bg/50 flex justify-between items-center"
              >
                <div className="text-sm">
                  <span className="text-gray-500">Last roll: </span>
                  <span className="font-bold">{lastResult.roll.toFixed(2)}</span>
                </div>
                <div className={`text-sm font-bold ${lastResult.isWin ? 'text-casino-green' : 'text-casino-red'}`}>
                  {lastResult.isWin ? `+${formatEur(lastResult.profit)}` : formatEur(lastResult.profit)}
                </div>
              </motion.div>
            )}
          </div>

          {/* History */}
          {history.length > 0 && (
            <div className="card-casino">
              <h3 className="text-sm font-semibold text-gray-400 mb-3">Bet History</h3>
              <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                <AnimatePresence>
                  {history.map((h) => (
                    <BetHistoryRow key={h.id} result={h} />
                  ))}
                </AnimatePresence>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
