'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';

const GAMES = [
  { href: '/game/dice', icon: '🎲', label: 'Dice', color: 'text-blue-400' },
  { href: '/game/crash', icon: '🚀', label: 'Crash', color: 'text-casino-red' },
  { href: '/game/mines', icon: '💣', label: 'Mines', color: 'text-casino-gold' },
  { href: '/game/roulette', icon: '🎡', label: 'Roulette', color: 'text-casino-green' },
  { href: '/game/blackjack', icon: '🃏', label: 'Blackjack', color: 'text-casino-purple' },
  { href: '/game/slots', icon: '🎰', label: 'Slots', color: 'text-casino-accent' },
];

export function Sidebar() {
  const pathname = usePathname();

  return (
    <aside className="w-16 lg:w-56 bg-casino-surface border-r border-casino-border flex flex-col h-screen fixed left-0 top-0 z-40">
      {/* Logo */}
      <div className="p-4 border-b border-casino-border flex items-center gap-3">
        <div className="w-8 h-8 bg-gradient-accent rounded-xl flex items-center justify-center text-lg shrink-0">
          🎰
        </div>
        <span className="hidden lg:block text-lg font-black">
          <span className="text-white">Xax</span>
          <span className="text-casino-accent">ino</span>
        </span>
      </div>

      {/* Games Nav */}
      <nav className="flex-1 p-2 space-y-1 overflow-y-auto">
        <p className="hidden lg:block text-xs text-gray-500 font-semibold uppercase tracking-wider px-3 py-2">
          Games
        </p>
        {GAMES.map((game) => {
          const isActive = pathname === game.href;
          return (
            <Link key={game.href} href={game.href}>
              <motion.div
                whileHover={{ x: 2 }}
                whileTap={{ scale: 0.97 }}
                className={cn(
                  'flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all duration-200 cursor-pointer',
                  isActive
                    ? 'bg-casino-accent/20 border border-casino-accent/40 text-white'
                    : 'hover:bg-casino-card text-gray-400 hover:text-white',
                )}
              >
                <span className={cn('text-xl', isActive && 'drop-shadow-lg')}>{game.icon}</span>
                <span className="hidden lg:block text-sm font-medium">{game.label}</span>
                {isActive && (
                  <motion.div
                    layoutId="activeGame"
                    className="hidden lg:block ml-auto w-1.5 h-1.5 bg-casino-accent rounded-full"
                  />
                )}
              </motion.div>
            </Link>
          );
        })}
      </nav>

      {/* Bottom links */}
      <div className="p-2 border-t border-casino-border space-y-1">
        <Link href="/verify">
          <div className="flex items-center gap-3 px-3 py-2 rounded-xl text-gray-500 hover:text-gray-300 hover:bg-casino-card transition-all cursor-pointer">
            <span className="text-lg">🔍</span>
            <span className="hidden lg:block text-xs">Verify Bet</span>
          </div>
        </Link>
      </div>
    </aside>
  );
}
