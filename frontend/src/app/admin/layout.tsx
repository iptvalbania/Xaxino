'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/store/auth.store';

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const { user, isLoading } = useAuthStore();

  useEffect(() => {
    if (!isLoading) {
      if (!user) router.push('/auth/login');
      else if (user.role !== 'ADMIN' && user.role !== 'SUPER_ADMIN') router.push('/game/dice');
    }
  }, [user, isLoading, router]);

  if (isLoading || !user) return (
    <div className="min-h-screen bg-casino-bg flex items-center justify-center">
      <div className="spinner" />
    </div>
  );

  return (
    <div className="min-h-screen bg-casino-bg">
      <div className="bg-casino-surface border-b border-casino-border px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <span className="text-2xl">🎰</span>
          <span className="font-black text-xl">Xaxino</span>
          <span className="text-gray-500">/</span>
          <span className="text-casino-accent font-semibold">Admin Panel</span>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-sm text-gray-400">{user.username}</span>
          <a href="/game/dice" className="text-sm text-casino-accent hover:underline">Back to Casino</a>
        </div>
      </div>
      <div className="p-6">{children}</div>
    </div>
  );
}
