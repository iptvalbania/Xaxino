'use client';

import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { blackjackApi } from '@/lib/api';
import { useAuthStore } from '@/store/auth.store';
import { formatEur, generateClientSeed } from '@/lib/utils';
import toast from 'react-hot-toast';

interface Card {
  suit: string;
  value: string;
  numericValue: number;
}

function PlayingCard({ card, hidden = false }: { card: Card; hidden?: boolean }) {
  const isRed = card.suit === '♥' || card.suit === '♦';

  return (
    <motion.div
      initial={{ scale: 0, rotate: -10, y: -30 }}
      animate={{ scale: 1, rotate: 0, y: 0 }}
      transition={{ type: 'spring', stiffness: 300, damping: 20 }}
      className="w-16 h-24 rounded-xl bg-white shadow-lg border border-gray-200 flex flex-col p-1 select-none shrink-0"
    >
      {hidden ? (
        <div className="w-full h-full rounded-lg bg-gradient-to-br from-casino-accent to-casino-purple flex items-center justify-center">
          <span className="text-2xl">🂠</span>
        </div>
      ) : (
        <>
          <div className={`text-xs font-bold leading-none ${isRed ? 'text-red-600' : 'text-gray-900'}`}>
            {card.value}
            <div>{card.suit}</div>
          </div>
          <div className={`flex-1 flex items-center justify-center text-xl font-black ${isRed ? 'text-red-600' : 'text-gray-900'}`}>
            {card.suit}
          </div>
          <div className={`text-xs font-bold leading-none self-end rotate-180 ${isRed ? 'text-red-600' : 'text-gray-900'}`}>
            {card.value}
            <div>{card.suit}</div>
          </div>
        </>
      )}
    </motion.div>
  );
}

function CardHand({ cards, hiddenIndex = -1, label, value }: {
  cards: Card[];
  hiddenIndex?: number;
  label: string;
  value: number;
}) {
  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2">
        <span className="text-sm text-gray-400">{label}</span>
        <span className="bg-casino-card border border-casino-border rounded-lg px-2 py-0.5 text-sm font-bold">
          {value}
        </span>
      </div>
      <div className="flex gap-2 flex-wrap">
        <AnimatePresence>
          {cards.map((card, i) => (
            <PlayingCard key={i} card={card} hidden={i === hiddenIndex} />
          ))}
        </AnimatePresence>
      </div>
    </div>
  );
}

type GamePhase = 'betting' | 'playing' | 'finished';

export default function BlackjackPage() {
  const { user, updateBalance } = useAuthStore();
  const [betAmount, setBetAmount] = useState(5);
  const [clientSeed] = useState(generateClientSeed);
  const [phase, setPhase] = useState<GamePhase>('betting');
  const [playerCards, setPlayerCards] = useState<Card[]>([]);
  const [dealerCards, setDealerCards] = useState<Card[]>([]);
  const [dealerVisible, setDealerVisible] = useState<Card | null>(null);
  const [playerValue, setPlayerValue] = useState(0);
  const [dealerValue, setDealerValue] = useState(0);
  const [result, setResult] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [canDouble, setCanDouble] = useState(false);
  const [winAmount, setWinAmount] = useState(0);

  const startGame = async () => {
    setLoading(true);
    try {
      const res = await blackjackApi.start({ betAmount, clientSeed });
      setPlayerCards(res.data.playerCards);
      setDealerVisible(res.data.dealerVisibleCard);
      setDealerCards([res.data.dealerVisibleCard]);
      setPlayerValue(res.data.playerValue);
      setDealerValue(0);
      setResult(null);
      setWinAmount(0);
      setCanDouble(res.data.canDouble);
      if (res.data.result) {
        handleResult(res.data);
      } else {
        setPhase('playing');
      }
      updateBalance((user?.balance || 0) - betAmount);
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Error');
    } finally {
      setLoading(false);
    }
  };

  const handleResult = (data: any) => {
    setPlayerCards(data.playerCards || playerCards);
    setDealerCards(data.dealerCards || [dealerVisible!]);
    setPlayerValue(data.playerValue || playerValue);
    setDealerValue(data.dealerValue || 0);
    setResult(data.result);
    setWinAmount(data.winAmount || 0);
    setPhase('finished');
    updateBalance((user?.balance || 0) + (data.winAmount || 0));

    if (data.result === 'win') toast.success(`You win! +${formatEur(data.winAmount)} 🎉`);
    else if (data.result === 'push') toast('Push! Bet returned', { icon: '🤝' });
    else if (data.result === 'bust') toast.error('Bust! You went over 21');
    else toast.error('Dealer wins!');
  };

  const hit = async () => {
    setLoading(true);
    try {
      const res = await blackjackApi.hit();
      setPlayerCards(res.data.playerCards);
      setPlayerValue(res.data.playerValue);
      setCanDouble(false);
      if (res.data.result) handleResult(res.data);
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Error');
    } finally {
      setLoading(false);
    }
  };

  const stand = async () => {
    setLoading(true);
    try {
      const res = await blackjackApi.stand();
      handleResult(res.data);
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Error');
    } finally {
      setLoading(false);
    }
  };

  const double = async () => {
    setLoading(true);
    try {
      const res = await blackjackApi.double();
      handleResult(res.data);
      updateBalance((user?.balance || 0) - betAmount);
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Error');
    } finally {
      setLoading(false);
    }
  };

  const resultColors: Record<string, string> = {
    win: 'text-casino-green',
    push: 'text-casino-gold',
    lose: 'text-casino-red',
    bust: 'text-casino-red',
  };

  return (
    <div className="max-w-3xl mx-auto">
      <div className="flex items-center gap-3 mb-6">
        <span className="text-4xl">🃏</span>
        <div>
          <h1 className="text-2xl font-black">Blackjack</h1>
          <p className="text-sm text-gray-500">Beat the dealer to 21!</p>
        </div>
      </div>

      <div className="card-casino space-y-8">
        {/* Dealer */}
        <div>
          <div className="text-sm text-gray-500 mb-2 flex items-center gap-2">
            <span className="text-lg">🎩</span> Dealer
          </div>
          {phase === 'betting' ? (
            <div className="flex gap-2">
              <div className="w-16 h-24 rounded-xl border-2 border-dashed border-casino-border flex items-center justify-center text-gray-600">?</div>
              <div className="w-16 h-24 rounded-xl border-2 border-dashed border-casino-border flex items-center justify-center text-gray-600">?</div>
            </div>
          ) : (
            <CardHand
              cards={phase === 'playing' ? [dealerVisible!] : dealerCards}
              hiddenIndex={phase === 'playing' ? -1 : -1}
              label="Dealer"
              value={phase === 'playing' ? dealerVisible?.numericValue || 0 : dealerValue}
            />
          )}
        </div>

        {/* Player */}
        <div>
          <div className="text-sm text-gray-500 mb-2 flex items-center gap-2">
            <span className="text-lg">👤</span> You
          </div>
          {phase === 'betting' ? (
            <div className="flex gap-2">
              <div className="w-16 h-24 rounded-xl border-2 border-dashed border-casino-border flex items-center justify-center text-gray-600">?</div>
              <div className="w-16 h-24 rounded-xl border-2 border-dashed border-casino-border flex items-center justify-center text-gray-600">?</div>
            </div>
          ) : (
            <CardHand
              cards={playerCards}
              label="Your hand"
              value={playerValue}
            />
          )}
        </div>

        {/* Result */}
        <AnimatePresence>
          {result && (
            <motion.div
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              className={`text-center p-4 rounded-xl border ${
                result === 'win' ? 'bg-casino-green/10 border-casino-green' :
                result === 'push' ? 'bg-casino-gold/10 border-casino-gold' :
                'bg-casino-red/10 border-casino-red'
              }`}
            >
              <div className={`text-2xl font-black ${resultColors[result]}`}>
                {result === 'win' ? `🎉 You Win! +${formatEur(winAmount)}` :
                 result === 'push' ? '🤝 Push - Bet Returned' :
                 result === 'bust' ? '💥 Bust!' : '😞 Dealer Wins'}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Controls */}
        <div className="space-y-4">
          {phase === 'betting' ? (
            <div className="space-y-3">
              <div>
                <label className="block text-sm text-gray-400 mb-2">Bet Amount</label>
                <div className="flex gap-2">
                  <input
                    type="number"
                    value={betAmount}
                    onChange={(e) => setBetAmount(Math.max(1, parseFloat(e.target.value) || 1))}
                    className="input-casino flex-1"
                    min="1"
                  />
                  {[5, 10, 25, 50, 100].map((v) => (
                    <button
                      key={v}
                      onClick={() => setBetAmount(v)}
                      className={`px-3 rounded-xl text-sm font-bold transition-all ${
                        betAmount === v ? 'bg-casino-accent text-white' : 'bg-casino-card border border-casino-border text-gray-400'
                      }`}
                    >
                      {v}
                    </button>
                  ))}
                </div>
              </div>
              <motion.button
                onClick={startGame}
                disabled={loading}
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                className="w-full btn-primary"
              >
                {loading ? <div className="spinner mx-auto" /> : '🃏 Deal Cards'}
              </motion.button>
            </div>
          ) : phase === 'playing' ? (
            <div className="grid grid-cols-3 gap-2">
              <motion.button
                onClick={hit}
                disabled={loading}
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                className="btn-primary"
              >
                {loading ? <div className="spinner mx-auto" /> : '👆 Hit'}
              </motion.button>
              <motion.button
                onClick={stand}
                disabled={loading}
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                className="btn-secondary"
              >
                ✋ Stand
              </motion.button>
              {canDouble && (
                <motion.button
                  onClick={double}
                  disabled={loading || (user?.balance || 0) < betAmount}
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  className="bg-casino-gold/20 border border-casino-gold text-casino-gold rounded-xl font-semibold py-3 px-4 transition-all hover:bg-casino-gold/30"
                >
                  2x Double
                </motion.button>
              )}
            </div>
          ) : (
            <motion.button
              onClick={() => setPhase('betting')}
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              className="w-full btn-primary"
            >
              🃏 New Game
            </motion.button>
          )}
        </div>
      </div>
    </div>
  );
}
