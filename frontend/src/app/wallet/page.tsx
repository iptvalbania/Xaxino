'use client';

import { useState, useEffect } from 'react';
import { walletApi } from '@/lib/api';
import { formatEur } from '@/lib/utils';
import { useAuthStore } from '@/store/auth.store';
import { motion } from 'framer-motion';
import Link from 'next/link';

const TYPE_COLORS: Record<string, string> = {
  BET: 'text-casino-red',
  WIN: 'text-casino-green',
  BONUS: 'text-casino-gold',
  ADMIN_ADJUST: 'text-casino-accent',
  REFERRAL_COMMISSION: 'text-casino-purple',
};

const TYPE_ICONS: Record<string, string> = {
  BET: '🎲',
  WIN: '💰',
  BONUS: '🎁',
  ADMIN_ADJUST: '⚙️',
  REFERRAL_COMMISSION: '💼',
};

export default function WalletPage() {
  const { user } = useAuthStore();
  const [transactions, setTransactions] = useState<any[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);

  useEffect(() => {
    walletApi.getTransactions(page).then((res) => {
      setTransactions(res.data.transactions);
      setTotal(res.data.total);
    }).catch(() => {});
  }, [page]);

  return (
    <div className="min-h-screen bg-casino-bg">
      <div className="bg-casino-surface border-b border-casino-border px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <span className="text-2xl">💳</span>
          <span className="font-black text-xl">Wallet</span>
        </div>
        <Link href="/game/dice" className="text-sm text-casino-accent hover:underline">Back to Casino</Link>
      </div>

      <div className="max-w-3xl mx-auto p-6 space-y-6">
        {/* Balance Card */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="card-casino bg-gradient-card text-center py-10"
        >
          <div className="text-sm text-gray-400 mb-2">Your Balance</div>
          <div className="text-5xl font-black text-casino-gold">{formatEur(user?.balance || 0)}</div>
          <div className="text-sm text-gray-500 mt-2">Virtual EUR Coins</div>
          <div className="mt-4 px-4 py-2 bg-casino-accent/10 border border-casino-accent/20 rounded-xl text-xs text-casino-accent inline-block">
            This is a virtual balance — not real money
          </div>
        </motion.div>

        {/* Transactions */}
        <div className="card-casino">
          <h2 className="font-bold mb-4">Transaction History</h2>
          <div className="space-y-2">
            {transactions.map((tx) => (
              <div
                key={tx.id}
                className="flex items-center gap-3 p-3 rounded-xl bg-casino-bg/50 border border-casino-border/50"
              >
                <span className="text-xl">{TYPE_ICONS[tx.type] || '💳'}</span>
                <div className="flex-1">
                  <div className="text-sm font-medium">{tx.type.replace('_', ' ')}</div>
                  <div className="text-xs text-gray-500">{tx.description || ''}</div>
                  <div className="text-xs text-gray-600">{new Date(tx.createdAt).toLocaleString()}</div>
                </div>
                <div className={`text-right ${TYPE_COLORS[tx.type] || 'text-white'}`}>
                  <div className="font-bold">
                    {tx.amount > 0 ? '+' : ''}{formatEur(tx.amount)}
                  </div>
                  <div className="text-xs text-gray-600">{formatEur(tx.balanceAfter)}</div>
                </div>
              </div>
            ))}
            {transactions.length === 0 && (
              <p className="text-center text-gray-500 py-8">No transactions yet. Start playing!</p>
            )}
          </div>

          {/* Pagination */}
          <div className="flex justify-between items-center mt-4 pt-4 border-t border-casino-border">
            <button
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page === 1}
              className="btn-secondary text-sm py-2 px-4 disabled:opacity-30"
            >
              Previous
            </button>
            <span className="text-sm text-gray-500">Page {page}</span>
            <button
              onClick={() => setPage((p) => p + 1)}
              disabled={transactions.length < 20}
              className="btn-secondary text-sm py-2 px-4 disabled:opacity-30"
            >
              Next
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
