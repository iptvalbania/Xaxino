'use client';

import { useState, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { rouletteApi } from '@/lib/api';
import { useAuthStore } from '@/store/auth.store';
import { formatEur, generateClientSeed } from '@/lib/utils';
import toast from 'react-hot-toast';

const RED = [1,3,5,7,9,12,14,16,18,19,21,23,25,27,30,32,34,36];
const WHEEL_NUMBERS = [0,32,15,19,4,21,2,25,17,34,6,27,13,36,11,30,8,23,10,5,24,16,33,1,20,14,31,9,22,18,29,7,28,12,35,3,26];

function RouletteWheel({ result, spinning }: { result: number | null; spinning: boolean }) {
  const rotation = spinning ? 1440 + (result !== null ? WHEEL_NUMBERS.indexOf(result) * (360 / 37) : 0) : 0;

  return (
    <div className="relative w-64 h-64 mx-auto">
      <motion.div
        animate={{ rotate: spinning ? rotation : 0 }}
        transition={{ duration: 4, ease: [0.25, 0.1, 0.25, 1] }}
        className="w-full h-full rounded-full border-4 border-casino-gold overflow-hidden relative"
        style={{
          background: 'conic-gradient(from 0deg, #1a7a1a 0deg 9.73deg, #cc0000 9.73deg 19.46deg, #1a7a1a 19.46deg 29.19deg, #cc0000 29.19deg 38.92deg, #1a7a1a 38.92deg 48.65deg, #cc0000 48.65deg 58.38deg, #1a7a1a 58.38deg 68.11deg, #cc0000 68.11deg 77.84deg, #1a7a1a 77.84deg 87.57deg, #cc0000 87.57deg 97.3deg, #1a7a1a 97.3deg 107.03deg, #cc0000 107.03deg 116.76deg, #1a7a1a 116.76deg 126.49deg, #cc0000 126.49deg 136.22deg, #1a7a1a 136.22deg 145.95deg, #cc0000 145.95deg 155.68deg, #1a7a1a 155.68deg 165.41deg, #cc0000 165.41deg 175.14deg, #0a0a0a 175.14deg 184.87deg, #cc0000 184.87deg 194.6deg, #1a7a1a 194.6deg 204.33deg, #cc0000 204.33deg 214.06deg, #1a7a1a 214.06deg 223.79deg, #cc0000 223.79deg 233.52deg, #1a7a1a 233.52deg 243.25deg, #cc0000 243.25deg 252.98deg, #1a7a1a 252.98deg 262.71deg, #cc0000 262.71deg 272.44deg, #1a7a1a 272.44deg 282.17deg, #cc0000 282.17deg 291.9deg, #1a7a1a 291.9deg 301.63deg, #cc0000 301.63deg 311.36deg, #1a7a1a 311.36deg 321.09deg, #cc0000 321.09deg 330.82deg, #1a7a1a 330.82deg 340.55deg, #cc0000 340.55deg 350.28deg, #1a7a1a 350.28deg 360deg)',
        }}
      >
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="w-16 h-16 bg-casino-bg rounded-full border-2 border-casino-gold flex items-center justify-center">
            <span className={`text-xl font-black ${
              result === 0 ? 'text-casino-green' :
              result !== null && RED.includes(result) ? 'text-casino-red' : 'text-white'
            }`}>
              {spinning ? '?' : result !== null ? result : '?'}
            </span>
          </div>
        </div>
      </motion.div>

      {/* Arrow */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-1 text-casino-gold text-2xl">
        ▼
      </div>
    </div>
  );
}

type BetType = 'straight' | 'red' | 'black' | 'odd' | 'even' | 'low' | 'high';

interface PlacedBet {
  type: BetType;
  value?: number;
  amount: number;
  label: string;
}

export default function RoulettePage() {
  const { user, updateBalance } = useAuthStore();
  const [clientSeed] = useState(generateClientSeed);
  const [betAmount, setBetAmount] = useState(1);
  const [placedBets, setPlacedBets] = useState<PlacedBet[]>([]);
  const [result, setResult] = useState<number | null>(null);
  const [spinning, setSpinning] = useState(false);
  const [lastResult, setLastResult] = useState<any>(null);

  const addBet = (type: BetType, label: string, value?: number) => {
    const existing = placedBets.findIndex((b) => b.type === type && b.value === value);
    if (existing >= 0) {
      const updated = [...placedBets];
      updated[existing].amount += betAmount;
      setPlacedBets(updated);
    } else {
      setPlacedBets([...placedBets, { type, value, amount: betAmount, label }]);
    }
  };

  const spin = async () => {
    if (spinning) return;
    if (placedBets.length === 0) { toast.error('Place a bet first'); return; }
    const total = placedBets.reduce((s, b) => s + b.amount, 0);
    if (total > (user?.balance || 0)) { toast.error('Insufficient balance'); return; }

    setSpinning(true);
    try {
      const res = await rouletteApi.spin({
        bets: placedBets.map((b) => ({ type: b.type, value: b.value, amount: b.amount })),
        clientSeed,
      });
      setTimeout(() => {
        setResult(res.data.result);
        setLastResult(res.data);
        updateBalance(res.data.balance);
        setSpinning(false);
        setPlacedBets([]);
        if (res.data.totalWin > 0) {
          toast.success(`Won ${formatEur(res.data.totalWin)}! 🎉`);
        } else {
          toast.error('Better luck next time!');
        }
      }, 4500);
    } catch (err: any) {
      setSpinning(false);
      toast.error(err.response?.data?.message || 'Error');
    }
  };

  const totalBet = placedBets.reduce((s, b) => s + b.amount, 0);

  const betTypes: { type: BetType; label: string; multiplier: number; color: string }[] = [
    { type: 'red', label: '🔴 Red', multiplier: 2, color: 'bg-casino-red/20 border-casino-red text-casino-red' },
    { type: 'black', label: '⚫ Black', multiplier: 2, color: 'bg-gray-800 border-gray-600 text-gray-300' },
    { type: 'odd', label: 'Odd', multiplier: 2, color: 'bg-casino-card border-casino-border text-white' },
    { type: 'even', label: 'Even', multiplier: 2, color: 'bg-casino-card border-casino-border text-white' },
    { type: 'low', label: '1-18', multiplier: 2, color: 'bg-casino-card border-casino-border text-white' },
    { type: 'high', label: '19-36', multiplier: 2, color: 'bg-casino-card border-casino-border text-white' },
  ];

  return (
    <div className="max-w-4xl mx-auto">
      <div className="flex items-center gap-3 mb-6">
        <span className="text-4xl">🎡</span>
        <div>
          <h1 className="text-2xl font-black">Roulette</h1>
          <p className="text-sm text-gray-500">European Roulette - Place your bets!</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Wheel */}
        <div className="card-casino flex flex-col items-center gap-6">
          <RouletteWheel result={result} spinning={spinning} />

          {lastResult && !spinning && (
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              className="text-center"
            >
              <div className={`text-4xl font-black ${
                result === 0 ? 'text-casino-green' : RED.includes(result!) ? 'text-casino-red' : 'text-white'
              }`}>
                {result}
              </div>
              <div className={`text-sm font-bold mt-1 ${lastResult.totalWin > 0 ? 'text-casino-green' : 'text-casino-red'}`}>
                {lastResult.totalWin > 0 ? `+${formatEur(lastResult.totalWin)}` : `−${formatEur(totalBet || lastResult.totalBet)}`}
              </div>
            </motion.div>
          )}
        </div>

        {/* Betting */}
        <div className="space-y-4">
          <div className="card-casino space-y-4">
            <div>
              <label className="block text-sm text-gray-400 mb-2">Chip Value</label>
              <div className="grid grid-cols-4 gap-2">
                {[0.5, 1, 5, 25].map((v) => (
                  <button
                    key={v}
                    onClick={() => setBetAmount(v)}
                    className={`py-2 rounded-xl text-sm font-bold transition-all ${
                      betAmount === v
                        ? 'bg-casino-accent text-white shadow-neon-accent'
                        : 'bg-casino-card border border-casino-border text-gray-400 hover:text-white'
                    }`}
                  >
                    {formatEur(v)}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {betTypes.map((b) => (
                <motion.button
                  key={b.type}
                  whileHover={{ scale: 1.03 }}
                  whileTap={{ scale: 0.97 }}
                  onClick={() => addBet(b.type, b.label)}
                  disabled={spinning}
                  className={`py-3 rounded-xl border text-sm font-semibold transition-all ${b.color}
                    disabled:opacity-40 hover:opacity-90`}
                >
                  {b.label} ({b.multiplier}x)
                </motion.button>
              ))}
            </div>

            {/* Placed bets */}
            {placedBets.length > 0 && (
              <div className="bg-casino-bg/50 rounded-xl p-3 space-y-1">
                <div className="text-xs text-gray-500 mb-2">Placed Bets:</div>
                {placedBets.map((b, i) => (
                  <div key={i} className="flex justify-between text-sm">
                    <span>{b.label}</span>
                    <span className="text-casino-gold">{formatEur(b.amount)}</span>
                  </div>
                ))}
                <div className="border-t border-casino-border pt-1 flex justify-between text-sm font-bold">
                  <span>Total</span>
                  <span className="text-casino-gold">{formatEur(totalBet)}</span>
                </div>
              </div>
            )}

            <div className="flex gap-2">
              <motion.button
                onClick={() => setPlacedBets([])}
                disabled={spinning || placedBets.length === 0}
                className="flex-1 btn-secondary"
              >
                Clear
              </motion.button>
              <motion.button
                onClick={spin}
                disabled={spinning || placedBets.length === 0}
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                className="flex-2 w-full btn-primary flex items-center justify-center gap-2"
              >
                {spinning ? <><div className="spinner" /> Spinning...</> : '🎡 Spin'}
              </motion.button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
