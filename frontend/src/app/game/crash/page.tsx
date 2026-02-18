'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { io, Socket } from 'socket.io-client';
import { useAuthStore } from '@/store/auth.store';
import { formatEur, generateClientSeed, getCrashColor } from '@/lib/utils';
import toast from 'react-hot-toast';

const WS_URL = process.env.NEXT_PUBLIC_WS_URL || 'http://localhost:3001';

interface Player {
  userId: string;
  username: string;
  betAmount: number;
  autoCashout?: number;
  cashedOut: boolean;
  cashoutMultiplier?: number;
  winAmount?: number;
}

interface HistoryEntry {
  crashPoint: number;
  createdAt: string;
}

function CrashGraph({ multiplier, state, history }: {
  multiplier: number;
  state: string;
  history: HistoryEntry[];
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pointsRef = useRef<{ x: number; y: number }[]>([]);
  const animFrameRef = useRef<number>();

  useEffect(() => {
    if (state === 'waiting') {
      pointsRef.current = [];
    }
  }, [state]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = canvas.width;
    const H = canvas.height;
    const padding = { top: 20, right: 20, bottom: 30, left: 50 };

    const draw = () => {
      ctx.clearRect(0, 0, W, H);

      // Background
      ctx.fillStyle = '#0a0a0f';
      ctx.fillRect(0, 0, W, H);

      // Grid
      ctx.strokeStyle = 'rgba(42, 42, 62, 0.5)';
      ctx.lineWidth = 1;
      for (let i = 0; i <= 5; i++) {
        const y = padding.top + ((H - padding.top - padding.bottom) * i) / 5;
        ctx.beginPath();
        ctx.moveTo(padding.left, y);
        ctx.lineTo(W - padding.right, y);
        ctx.stroke();
        const val = (1 + (5 - i) * 2).toFixed(0);
        ctx.fillStyle = '#4a4a6a';
        ctx.font = '11px Inter';
        ctx.fillText(`${val}x`, 5, y + 4);
      }

      if (state === 'waiting') {
        ctx.fillStyle = '#4a4a6a';
        ctx.font = '16px Inter';
        ctx.textAlign = 'center';
        ctx.fillText('Waiting for next round...', W / 2, H / 2);
        return;
      }

      if (pointsRef.current.length < 2) return;

      const maxX = Math.max(...pointsRef.current.map((p) => p.x), 1);
      const maxY = Math.max(...pointsRef.current.map((p) => p.y), multiplier, 2);

      const toCanvasX = (x: number) =>
        padding.left + ((x / maxX) * (W - padding.left - padding.right));
      const toCanvasY = (y: number) =>
        H - padding.bottom - ((y - 1) / (maxY - 1)) * (H - padding.top - padding.bottom);

      const color = getCrashColor(multiplier);

      // Gradient fill
      const grad = ctx.createLinearGradient(0, 0, 0, H);
      grad.addColorStop(0, color + '40');
      grad.addColorStop(1, 'transparent');

      ctx.beginPath();
      ctx.moveTo(toCanvasX(0), toCanvasY(1));
      pointsRef.current.forEach((p) => ctx.lineTo(toCanvasX(p.x), toCanvasY(p.y)));
      ctx.lineTo(toCanvasX(pointsRef.current[pointsRef.current.length - 1].x), toCanvasY(1));
      ctx.closePath();
      ctx.fillStyle = grad;
      ctx.fill();

      // Line
      ctx.beginPath();
      ctx.strokeStyle = color;
      ctx.lineWidth = 3;
      ctx.lineJoin = 'round';
      ctx.moveTo(toCanvasX(0), toCanvasY(1));
      pointsRef.current.forEach((p) => ctx.lineTo(toCanvasX(p.x), toCanvasY(p.y)));
      ctx.stroke();

      // Dot at end
      const last = pointsRef.current[pointsRef.current.length - 1];
      const endX = toCanvasX(last.x);
      const endY = toCanvasY(last.y);
      ctx.beginPath();
      ctx.arc(endX, endY, 6, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.fill();
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Multiplier text
      ctx.fillStyle = color;
      ctx.font = 'bold 48px Inter';
      ctx.textAlign = 'center';
      if (state === 'crashed') {
        ctx.fillStyle = '#ff4757';
        ctx.fillText(`CRASHED @ ${multiplier.toFixed(2)}x`, W / 2, H / 2);
      } else {
        ctx.fillText(`${multiplier.toFixed(2)}x`, W / 2, H / 2 - 10);
      }
    };

    if (state === 'running') {
      const elapsed = Date.now() / 1000;
      pointsRef.current.push({ x: elapsed % 100, y: multiplier });
      if (pointsRef.current.length > 200) pointsRef.current.shift();
    } else if (state === 'crashed') {
      if (pointsRef.current.length > 0) {
        const last = pointsRef.current[pointsRef.current.length - 1];
        pointsRef.current.push({ x: last.x + 0.1, y: multiplier });
      }
    }

    draw();
  }, [multiplier, state]);

  return (
    <canvas
      ref={canvasRef}
      width={600}
      height={280}
      className="w-full h-full rounded-xl"
    />
  );
}

export default function CrashPage() {
  const { user, updateBalance } = useAuthStore();
  const [socket, setSocket] = useState<Socket | null>(null);
  const [gameState, setGameState] = useState<string>('waiting');
  const [multiplier, setMultiplier] = useState(1.0);
  const [players, setPlayers] = useState<Record<string, Player>>({});
  const [betAmount, setBetAmount] = useState(1);
  const [autoCashout, setAutoCashout] = useState('');
  const [hasBet, setHasBet] = useState(false);
  const [hasCashedOut, setHasCashedOut] = useState(false);
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [roundId, setRoundId] = useState('');

  useEffect(() => {
    const token = localStorage.getItem('xaxino_token');
    const sock = io(`${WS_URL}/crash`, { auth: { token }, transports: ['websocket'] });

    sock.on('gameState', (data) => {
      setGameState(data.state);
      setMultiplier(data.multiplier);
      setPlayers(data.players || {});
      setRoundId(data.roundId);
    });

    sock.on('waiting', (data) => {
      setGameState('waiting');
      setMultiplier(1.0);
      setPlayers({});
      setHasBet(false);
      setHasCashedOut(false);
      setRoundId(data.roundId);
    });

    sock.on('tick', (data) => {
      setMultiplier(data.multiplier);
      setPlayers(data.players || {});
    });

    sock.on('crashed', (data) => {
      setGameState('crashed');
      setMultiplier(data.multiplier);
      setPlayers(data.players || {});
      if (hasBet && !hasCashedOut) {
        toast.error(`Crashed at ${data.multiplier.toFixed(2)}x`);
      }
    });

    sock.on('playerBet', (data) => {
      setPlayers((prev) => ({
        ...prev,
        [data.userId]: { ...data, cashedOut: false },
      }));
    });

    sock.on('playerCashout', (data) => {
      if (data.userId === user?.id) {
        setHasCashedOut(true);
        updateBalance(data.winAmount);
        toast.success(`Cashed out at ${data.multiplier.toFixed(2)}x! +${formatEur(data.winAmount)} 🎉`);
      }
      setPlayers((prev) => ({
        ...prev,
        [data.userId]: {
          ...(prev[data.userId] || {}),
          cashedOut: true,
          cashoutMultiplier: data.multiplier,
          winAmount: data.winAmount,
        } as Player,
      }));
    });

    sock.emit('getHistory', {}, (h: HistoryEntry[]) => setHistory(h || []));

    setSocket(sock);
    return () => { sock.disconnect(); };
  }, []);

  const placeBet = useCallback(() => {
    if (!socket || gameState !== 'waiting') {
      toast.error('Wait for next round to place bet');
      return;
    }
    if (hasBet) { toast.error('Already bet this round'); return; }
    if (betAmount <= 0 || betAmount > (user?.balance || 0)) {
      toast.error('Invalid bet amount');
      return;
    }

    socket.emit('placeBet', {
      betAmount,
      autoCashout: autoCashout ? parseFloat(autoCashout) : undefined,
    }, (res: any) => {
      if (res?.error) {
        toast.error(res.error);
      } else {
        setHasBet(true);
        toast.success('Bet placed!');
        updateBalance((user?.balance || 0) - betAmount);
      }
    });
  }, [socket, gameState, hasBet, betAmount, autoCashout, user?.balance, updateBalance]);

  const cashout = useCallback(() => {
    if (!socket || gameState !== 'running' || !hasBet || hasCashedOut) return;
    socket.emit('cashout', {}, (res: any) => {
      if (res?.error) toast.error(res.error);
    });
  }, [socket, gameState, hasBet, hasCashedOut]);

  const color = getCrashColor(multiplier);
  const myPlayer = user ? players[user.id] : null;

  return (
    <div className="max-w-5xl mx-auto">
      <div className="flex items-center gap-3 mb-6">
        <span className="text-4xl">🚀</span>
        <div>
          <h1 className="text-2xl font-black">Crash</h1>
          <p className="text-sm text-gray-500">Cash out before the rocket crashes!</p>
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
                disabled={hasBet}
                min="0.01"
                step="0.01"
              />
            </div>

            <div>
              <label className="block text-sm text-gray-400 mb-2">Auto Cashout (optional)</label>
              <input
                type="number"
                value={autoCashout}
                onChange={(e) => setAutoCashout(e.target.value)}
                placeholder="e.g. 2.00"
                className="input-casino"
                disabled={hasBet}
                min="1.01"
                step="0.1"
              />
            </div>

            <AnimatePresence mode="wait">
              {!hasBet ? (
                <motion.button
                  key="bet"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  onClick={placeBet}
                  disabled={gameState !== 'waiting'}
                  className="w-full py-4 bg-gradient-accent rounded-xl font-black text-lg
                    disabled:opacity-40 disabled:cursor-not-allowed hover:shadow-neon-accent transition-all"
                >
                  {gameState === 'waiting' ? '🚀 Place Bet' : '⏳ Wait for Round'}
                </motion.button>
              ) : !hasCashedOut && gameState === 'running' ? (
                <motion.button
                  key="cashout"
                  initial={{ scale: 0.9, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  exit={{ opacity: 0 }}
                  onClick={cashout}
                  className="w-full py-4 bg-casino-green rounded-xl font-black text-lg text-black
                    animate-pulse-glow hover:scale-105 transition-all shadow-neon-green"
                >
                  💰 Cash Out {formatEur(betAmount * multiplier)}
                </motion.button>
              ) : (
                <motion.div
                  key="status"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className={`text-center py-4 rounded-xl font-bold ${
                    hasCashedOut
                      ? 'bg-casino-green/20 text-casino-green'
                      : 'bg-casino-card text-gray-400'
                  }`}
                >
                  {hasCashedOut ? `✅ Cashed out at ${myPlayer?.cashoutMultiplier?.toFixed(2)}x` : '⏳ Waiting...'}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* History */}
          <div className="card-casino">
            <h3 className="text-sm font-semibold text-gray-400 mb-3">Recent Crashes</h3>
            <div className="flex flex-wrap gap-1.5">
              {history.slice(0, 20).map((h, i) => (
                <span
                  key={i}
                  className={`text-xs px-2 py-1 rounded-lg font-bold ${
                    h.crashPoint < 2 ? 'bg-casino-red/20 text-casino-red' :
                    h.crashPoint < 5 ? 'bg-casino-gold/20 text-casino-gold' :
                    'bg-casino-green/20 text-casino-green'
                  }`}
                >
                  {h.crashPoint?.toFixed(2)}x
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* Game Area */}
        <div className="lg:col-span-2 space-y-4">
          <div className="card-casino h-72 relative overflow-hidden p-2">
            <CrashGraph multiplier={multiplier} state={gameState} history={history} />

            {/* State badge */}
            <div className="absolute top-3 right-3">
              <span className={`text-xs px-3 py-1 rounded-full font-semibold ${
                gameState === 'running' ? 'bg-casino-green/20 text-casino-green' :
                gameState === 'crashed' ? 'bg-casino-red/20 text-casino-red' :
                'bg-casino-accent/20 text-casino-accent'
              }`}>
                {gameState === 'waiting' ? '⏳ Waiting' :
                 gameState === 'running' ? '🚀 Flying' :
                 '💥 Crashed'}
              </span>
            </div>
          </div>

          {/* Players */}
          <div className="card-casino">
            <h3 className="text-sm font-semibold text-gray-400 mb-3">
              Players ({Object.keys(players).length})
            </h3>
            <div className="space-y-1.5 max-h-40 overflow-y-auto">
              {Object.values(players).map((p) => (
                <div
                  key={p.userId}
                  className={`flex items-center justify-between p-2 rounded-lg ${
                    p.userId === user?.id ? 'bg-casino-accent/10 border border-casino-accent/30' : 'bg-casino-bg/50'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <div className="w-6 h-6 bg-gradient-accent rounded-lg text-xs font-bold flex items-center justify-center">
                      {p.username?.[0]?.toUpperCase()}
                    </div>
                    <span className="text-sm">{p.username}</span>
                    {p.userId === user?.id && (
                      <span className="text-xs text-casino-accent">(you)</span>
                    )}
                  </div>
                  <div className="text-right">
                    <div className="text-xs text-gray-500">{formatEur(p.betAmount)}</div>
                    {p.cashedOut ? (
                      <div className="text-xs text-casino-green font-bold">
                        +{formatEur(p.winAmount || 0)} @ {p.cashoutMultiplier?.toFixed(2)}x
                      </div>
                    ) : p.autoCashout ? (
                      <div className="text-xs text-casino-gold">Auto: {p.autoCashout}x</div>
                    ) : null}
                  </div>
                </div>
              ))}
              {Object.keys(players).length === 0 && (
                <p className="text-sm text-gray-500 text-center py-4">No players yet</p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
