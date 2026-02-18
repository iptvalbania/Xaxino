'use client';

import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useAuthStore } from '@/store/auth.store';
import { walletApi } from '@/lib/api';
import { formatEur } from '@/lib/utils';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

function AnimatedBalance({ value }: { value: number }) {
  const [displayValue, setDisplayValue] = useState(value);
  const [animating, setAnimating] = useState(false);

  useEffect(() => {
    if (value !== displayValue) {
      setAnimating(true);
      const start = displayValue;
      const end = value;
      const duration = 600;
      const startTime = Date.now();

      const animate = () => {
        const elapsed = Date.now() - startTime;
        const progress = Math.min(elapsed / duration, 1);
        const eased = 1 - Math.pow(1 - progress, 3);
        setDisplayValue(start + (end - start) * eased);

        if (progress < 1) {
          requestAnimationFrame(animate);
        } else {
          setDisplayValue(end);
          setAnimating(false);
        }
      };
      requestAnimationFrame(animate);
    }
  }, [value]);

  return (
    <motion.span
      animate={{ scale: animating ? [1, 1.05, 1] : 1 }}
      className={animating ? 'text-casino-gold' : 'text-white'}
    >
      {formatEur(displayValue)}
    </motion.span>
  );
}

export function TopBar() {
  const { user, logout, updateBalance } = useAuthStore();
  const router = useRouter();
  const [showMenu, setShowMenu] = useState(false);

  // Refresh balance periodically
  useEffect(() => {
    const fetchBalance = async () => {
      try {
        const res = await walletApi.getBalance();
        updateBalance(res.data);
      } catch {}
    };
    fetchBalance();
    const interval = setInterval(fetchBalance, 10000);
    return () => clearInterval(interval);
  }, [updateBalance]);

  const handleLogout = () => {
    logout();
    router.push('/auth/login');
  };

  const roleColors: Record<string, string> = {
    SUPER_ADMIN: 'bg-casino-gold/20 text-casino-gold',
    ADMIN: 'bg-casino-purple/20 text-casino-purple',
    SUB_ADMIN: 'bg-casino-blue/20 text-casino-blue',
    USER: 'bg-casino-green/20 text-casino-green',
  };

  return (
    <header className="h-14 bg-casino-surface border-b border-casino-border flex items-center justify-between px-4 sticky top-0 z-30">
      <div className="flex items-center gap-2">
        <span className="text-sm text-gray-400 hidden sm:block">Welcome back,</span>
        <span className="text-sm font-semibold">{user?.username}</span>
        <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${roleColors[user?.role || 'USER']}`}>
          {user?.role?.replace('_', ' ')}
        </span>
      </div>

      <div className="flex items-center gap-3">
        {/* Balance */}
        <motion.div
          className="flex items-center gap-2 bg-casino-card border border-casino-border rounded-xl px-3 py-1.5"
          whileHover={{ borderColor: '#6c47ff' }}
        >
          <span className="text-casino-gold text-sm">💰</span>
          <span className="text-sm font-bold">
            <AnimatedBalance value={user?.balance || 0} />
          </span>
        </motion.div>

        {/* Admin links */}
        {(user?.role === 'ADMIN' || user?.role === 'SUPER_ADMIN') && (
          <Link href="/admin">
            <motion.button
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              className="text-xs bg-casino-card border border-casino-border text-gray-300 hover:text-white px-3 py-1.5 rounded-xl transition-all"
            >
              Admin
            </motion.button>
          </Link>
        )}

        {user?.role === 'SUB_ADMIN' && (
          <Link href="/subadmin">
            <motion.button
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              className="text-xs bg-casino-card border border-casino-border text-gray-300 hover:text-white px-3 py-1.5 rounded-xl transition-all"
            >
              Dashboard
            </motion.button>
          </Link>
        )}

        {/* User menu */}
        <div className="relative">
          <motion.button
            onClick={() => setShowMenu(!showMenu)}
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            className="w-8 h-8 bg-gradient-accent rounded-xl flex items-center justify-center text-sm font-bold"
          >
            {user?.username?.[0]?.toUpperCase()}
          </motion.button>

          <AnimatePresence>
            {showMenu && (
              <motion.div
                initial={{ opacity: 0, scale: 0.9, y: -10 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.9, y: -10 }}
                transition={{ duration: 0.15 }}
                className="absolute right-0 top-10 w-40 bg-casino-card border border-casino-border rounded-xl shadow-glass overflow-hidden"
              >
                <div className="p-2 space-y-1">
                  <Link href="/wallet" onClick={() => setShowMenu(false)}>
                    <div className="px-3 py-2 text-sm text-gray-300 hover:text-white hover:bg-casino-border rounded-lg cursor-pointer transition-all">
                      💳 Wallet
                    </div>
                  </Link>
                  <button
                    onClick={handleLogout}
                    className="w-full text-left px-3 py-2 text-sm text-casino-red hover:bg-casino-red/10 rounded-lg cursor-pointer transition-all"
                  >
                    🚪 Logout
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </header>
  );
}
