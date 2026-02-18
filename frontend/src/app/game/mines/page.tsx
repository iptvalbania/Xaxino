'use client';

import { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { minesApi } from '@/lib/api';
import { useAuthStore } from '@/store/auth.store';
import { formatEur, generateClientSeed } from '@/lib/utils';
import toast from 'react-hot-toast';

const TOTAL_CELLS = 25;

type CellState = 'hidden' | 'gem' | 'mine';

export default function MinesPage() {
  const { user, updateBalance } = useAuthStore();
  const [betAmount, setBetAmount] = useState(1);
  const [mineCount, setMineCount] = useState(5);
  const [clientSeed] = useState(generateClientSeed);
  const [gameActive, setGameActive] = useState(false);
  const [cells, setCells] = useState<CellState[]>(Array(TOTAL_CELLS).fill('hidden'));
  const [multiplier, setMultiplier] = useState(1);
  const [currentWin, setCurrentWin] = useState(0);
  const [nextMultiplier, setNextMultiplier] = useState(1);
  const [loading, setLoading] = useState(false);
  const [mines, setMines] = useState<number[]>([]);
  const [gameOver, setGameOver] = useState(false);
  const [revealedCount, setRevealedCount] = useState(0);

  useEffect(() => {
    minesApi.getActive().then((res) => {
      if (res.data) {
        setGameActive(true);
        setMultiplier(res.data.multiplier);
        setCurrentWin(res.data.currentWin);
        setBetAmount(res.data.betAmount);
        setMineCount(res.data.mineCount);
        const newCells: CellState[] = Array(TOTAL_CELLS).fill('hidden');
        res.data.revealed?.forEach((i: number) => { newCells[i] = 'gem'; });
        setCells(newCells);
        setRevealedCount(res.data.revealed?.length || 0);
      }
    }).catch(() => {});
  }, []);

  const startGame = async () => {
    setLoading(true);
    try {
      const res = await minesApi.start({ betAmount, mineCount, clientSeed });
      setCells(Array(TOTAL_CELLS).fill('hidden'));
      setMines([]);
      setGameActive(true);
      setGameOver(false);
      setMultiplier(1);
      setCurrentWin(0);
      setRevealedCount(0);
      setNextMultiplier(res.data.nextMultiplier);
      updateBalance((user?.balance || 0) - betAmount);
      toast.success('Game started! Find the gems!');
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to start');
    } finally {
      setLoading(false);
    }
  };

  const revealCell = useCallback(async (index: number) => {
    if (!gameActive || gameOver || cells[index] !== 'hidden') return;

    const newCells = [...cells];
    newCells[index] = 'gem'; // Optimistic
    setCells(newCells);

    try {
      const res = await minesApi.reveal(index);
      if (res.data.isMine) {
        // Hit mine
        newCells[index] = 'mine';
        const finalCells = [...newCells];
        res.data.mines?.forEach((m: number) => {
          if (finalCells[m] === 'hidden') finalCells[m] = 'mine';
        });
        setCells(finalCells);
        setMines(res.data.mines || []);
        setGameActive(false);
        setGameOver(true);
        toast.error('💥 Boom! You hit a mine!');
      } else {
        setMultiplier(res.data.multiplier);
        setCurrentWin(res.data.currentWin);
        setNextMultiplier(res.data.nextMultiplier || 0);
        setRevealedCount(res.data.revealedCount);
        if (res.data.revealedCount === TOTAL_CELLS - mineCount) {
          await cashout();
        }
      }
    } catch (err: any) {
      newCells[index] = 'hidden';
      setCells([...newCells]);
      toast.error(err.response?.data?.message || 'Error');
    }
  }, [gameActive, gameOver, cells, mineCount]);

  const cashout = async () => {
    setLoading(true);
    try {
      const res = await minesApi.cashout();
      toast.success(`Cashed out ${formatEur(res.data.winAmount)} @ ${res.data.multiplier.toFixed(2)}x 🎉`);
      setGameActive(false);
      setGameOver(false);
      updateBalance((user?.balance || 0) + res.data.winAmount);
      // Reveal mines
      const finalCells = [...cells];
      res.data.mines?.forEach((m: number) => {
        if (finalCells[m] === 'hidden') finalCells[m] = 'mine';
      });
      setCells(finalCells);
      setMines(res.data.mines || []);
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Error');
    } finally {
      setLoading(false);
    }
  };

  const mineCounts = [1, 3, 5, 10, 15, 20, 24];

  return (
    <div className="max-w-4xl mx-auto">
      <div className="flex items-center gap-3 mb-6">
        <span className="text-4xl">💣</span>
        <div>
          <h1 className="text-2xl font-black">Mines</h1>
          <p className="text-sm text-gray-500">Reveal gems, avoid the mines. Cash out anytime!</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Controls */}
        <div className="space-y-4">
          <div className="card-casino space-y-4">
            <div>
              <label className="block text-sm text-gray-400 mb-2">Bet Amount</label>
              <input
                type="number"
                value={betAmount}
                onChange={(e) => setBetAmount(Math.max(0.01, parseFloat(e.target.value) || 0))}
                className="input-casino"
                disabled={gameActive}
                min="0.01"
                step="0.01"
              />
            </div>

            <div>
              <label className="block text-sm text-gray-400 mb-2">Mines: {mineCount}</label>
              <div className="grid grid-cols-4 gap-1.5">
                {mineCounts.map((m) => (
                  <button
                    key={m}
                    onClick={() => setMineCount(m)}
                    disabled={gameActive}
                    className={`py-1.5 rounded-lg text-sm font-semibold transition-all ${
                      mineCount === m
                        ? 'bg-casino-red/30 border border-casino-red text-casino-red'
                        : 'bg-casino-card border border-casino-border text-gray-400 hover:text-white disabled:opacity-50'
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
            </div>

            {gameActive && (
              <div className="bg-casino-bg/50 rounded-xl p-3 space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="text-gray-500">Multiplier</span>
                  <span className="text-casino-gold font-bold">{multiplier.toFixed(4)}x</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-gray-500">Current Win</span>
                  <span className="text-casino-green font-bold">{formatEur(currentWin)}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-gray-500">Next Gem</span>
                  <span className="text-casino-accent">{nextMultiplier.toFixed(4)}x</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-gray-500">Revealed</span>
                  <span className="text-white">{revealedCount} / {TOTAL_CELLS - mineCount}</span>
                </div>
              </div>
            )}

            {!gameActive ? (
              <motion.button
                onClick={startGame}
                disabled={loading}
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                className="w-full py-4 bg-gradient-accent rounded-xl font-black text-lg
                  disabled:opacity-50 hover:shadow-neon-accent transition-all"
              >
                {loading ? <div className="spinner mx-auto" /> : '💣 Start Game'}
              </motion.button>
            ) : (
              <motion.button
                onClick={cashout}
                disabled={loading || revealedCount === 0}
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                className="w-full py-4 bg-casino-green rounded-xl font-black text-lg text-black
                  disabled:opacity-50 hover:shadow-neon-green transition-all"
              >
                {loading ? <div className="spinner mx-auto" /> : `💰 Cashout ${formatEur(currentWin)}`}
              </motion.button>
            )}
          </div>
        </div>

        {/* Grid */}
        <div className="lg:col-span-2">
          <div className="card-casino">
            <div className="grid grid-cols-5 gap-2">
              {cells.map((cell, i) => (
                <motion.button
                  key={i}
                  onClick={() => revealCell(i)}
                  disabled={!gameActive || cell !== 'hidden'}
                  whileHover={gameActive && cell === 'hidden' ? { scale: 1.08, y: -2 } : {}}
                  whileTap={gameActive && cell === 'hidden' ? { scale: 0.92 } : {}}
                  initial={false}
                  animate={
                    cell === 'mine' ? { scale: [1, 1.3, 1], rotate: [0, -10, 10, 0] } :
                    cell === 'gem' ? { scale: [0.5, 1.2, 1] } : {}
                  }
                  transition={{ duration: 0.3 }}
                  className={`
                    aspect-square rounded-xl flex items-center justify-center text-2xl
                    transition-all duration-200 select-none
                    ${cell === 'hidden'
                      ? gameActive
                        ? 'bg-casino-card border-2 border-casino-border hover:border-casino-accent cursor-pointer hover:shadow-neon-accent'
                        : 'bg-casino-card border-2 border-casino-border cursor-default opacity-60'
                      : cell === 'gem'
                        ? 'bg-casino-green/20 border-2 border-casino-green shadow-neon-green'
                        : 'bg-casino-red/20 border-2 border-casino-red shadow-neon-red'
                    }
                  `}
                >
                  {cell === 'hidden' ? (
                    <span className="text-casino-border text-lg">?</span>
                  ) : cell === 'gem' ? (
                    <motion.span
                      initial={{ rotate: -20 }}
                      animate={{ rotate: 0 }}
                      className="drop-shadow-lg"
                    >
                      💎
                    </motion.span>
                  ) : (
                    <motion.span
                      animate={{ scale: [1, 1.2, 1] }}
                      transition={{ duration: 0.5 }}
                    >
                      💣
                    </motion.span>
                  )}
                </motion.button>
              ))}
            </div>

            {/* Status */}
            <AnimatePresence>
              {!gameActive && (gameOver || mines.length > 0) && (
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  className={`mt-4 p-3 rounded-xl text-center text-sm font-semibold ${
                    gameOver ? 'bg-casino-red/20 text-casino-red' : 'bg-casino-green/20 text-casino-green'
                  }`}
                >
                  {gameOver ? '💥 Better luck next time!' : `✅ Cashed out successfully!`}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>
    </div>
  );
}
