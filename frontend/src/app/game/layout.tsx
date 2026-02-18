'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/store/auth.store';
import { Sidebar } from '@/components/layout/Sidebar';
import { TopBar } from '@/components/layout/TopBar';
import { LiveBetsFeed } from '@/components/layout/LiveBetsFeed';

export default function GameLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const { user, isLoading } = useAuthStore();

  useEffect(() => {
    if (!isLoading && !user) {
      router.push('/auth/login');
    }
  }, [user, isLoading, router]);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-casino-bg flex items-center justify-center">
        <div className="text-center">
          <div className="text-4xl mb-4">🎰</div>
          <div className="spinner mx-auto" />
          <p className="text-gray-500 mt-4 text-sm">Loading Xaxino...</p>
        </div>
      </div>
    );
  }

  if (!user) return null;

  return (
    <div className="flex bg-casino-bg min-h-screen">
      <Sidebar />
      <div className="flex-1 ml-16 lg:ml-56 xl:mr-64">
        <TopBar />
        <main className="p-4 lg:p-6">{children}</main>
      </div>
      <LiveBetsFeed />
    </div>
  );
}
