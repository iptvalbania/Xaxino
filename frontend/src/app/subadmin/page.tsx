'use client';

import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { subAdminApi } from '@/lib/api';
import { formatEur } from '@/lib/utils';
import { useAuthStore } from '@/store/auth.store';
import toast from 'react-hot-toast';

export default function SubAdminPage() {
  const { user } = useAuthStore();
  const [dashboard, setDashboard] = useState<any>(null);
  const [earnings, setEarnings] = useState<any[]>([]);
  const [showCreate, setShowCreate] = useState(false);
  const [createForm, setCreateForm] = useState({ email: '', username: '', password: '' });
  const [activeTab, setActiveTab] = useState<'overview' | 'users' | 'earnings'>('overview');

  useEffect(() => {
    if (!user || user.role !== 'SUB_ADMIN') return;
    loadData();
  }, [user]);

  const loadData = async () => {
    try {
      const [dashRes, earnRes] = await Promise.all([
        subAdminApi.getDashboard(),
        subAdminApi.getEarnings(),
      ]);
      setDashboard(dashRes.data);
      setEarnings(earnRes.data.earnings || []);
    } catch { toast.error('Failed to load'); }
  };

  const createUser = async () => {
    try {
      await subAdminApi.createUser(createForm);
      toast.success('User created!');
      setShowCreate(false);
      setCreateForm({ email: '', username: '', password: '' });
      loadData();
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed');
    }
  };

  const referralLink = `${typeof window !== 'undefined' ? window.location.origin : ''}/auth/login?ref=${dashboard?.referralCode}`;

  if (!user || user.role !== 'SUB_ADMIN') {
    return (
      <div className="min-h-screen bg-casino-bg flex items-center justify-center">
        <div className="text-center">
          <div className="text-4xl mb-4">🚫</div>
          <p className="text-gray-400">Access denied</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-casino-bg">
      <div className="bg-casino-surface border-b border-casino-border px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <span className="text-2xl">🎰</span>
          <span className="font-black text-xl">Xaxino</span>
          <span className="text-gray-500">/</span>
          <span className="text-casino-accent font-semibold">Affiliate Dashboard</span>
        </div>
        <div className="flex gap-3 items-center">
          <a href="/game/dice" className="text-sm text-casino-accent hover:underline">Play Games</a>
        </div>
      </div>

      <div className="max-w-6xl mx-auto p-6 space-y-6">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-black">Affiliate Dashboard</h1>
          <button onClick={() => setShowCreate(true)} className="btn-primary text-sm py-2 px-4">
            + Create User
          </button>
        </div>

        {/* Referral link */}
        {dashboard?.referralCode && (
          <div className="card-casino">
            <div className="text-sm text-gray-400 mb-2">Your Referral Code</div>
            <div className="flex gap-2 items-center">
              <div className="flex-1 bg-casino-bg rounded-xl px-4 py-2 font-mono text-casino-accent border border-casino-border">
                {dashboard.referralCode}
              </div>
              <button
                onClick={() => { navigator.clipboard.writeText(dashboard.referralCode); toast.success('Copied!'); }}
                className="btn-secondary py-2"
              >
                Copy Code
              </button>
            </div>
          </div>
        )}

        {/* Tabs */}
        <div className="flex gap-2 border-b border-casino-border">
          {(['overview', 'users', 'earnings'] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`px-4 py-2 text-sm font-semibold capitalize border-b-2 transition-all -mb-px ${
                activeTab === tab ? 'border-casino-accent text-casino-accent' : 'border-transparent text-gray-500 hover:text-gray-300'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>

        {activeTab === 'overview' && dashboard && (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { label: 'Your Balance', value: formatEur(dashboard.balance || 0), icon: '💰', color: 'text-casino-gold' },
              { label: 'Total Users', value: dashboard.totalUsers || 0, icon: '👥', color: 'text-casino-accent' },
              { label: 'Total Profit', value: formatEur(dashboard.totalProfit || 0), icon: '📈', color: 'text-casino-green' },
              { label: 'Commissions', value: formatEur(dashboard.totalCommission || 0), icon: '💸', color: 'text-casino-purple' },
            ].map((s) => (
              <div key={s.label} className="card-casino">
                <div className="text-2xl mb-2">{s.icon}</div>
                <div className={`text-xl font-black ${s.color}`}>{s.value}</div>
                <div className="text-xs text-gray-500 mt-1">{s.label}</div>
              </div>
            ))}
          </div>
        )}

        {activeTab === 'users' && (
          <div className="card-casino">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-gray-500 border-b border-casino-border">
                  <th className="text-left py-2">Username</th>
                  <th className="text-right py-2">Balance</th>
                  <th className="text-center py-2">Status</th>
                  <th className="text-right py-2">Joined</th>
                </tr>
              </thead>
              <tbody>
                {(dashboard?.users || []).map((u: any) => (
                  <tr key={u.id} className="border-b border-casino-border/50">
                    <td className="py-2 font-medium">{u.username}</td>
                    <td className="py-2 text-right font-mono">{formatEur(u.balance)}</td>
                    <td className="py-2 text-center">
                      <span className={`text-xs px-2 py-0.5 rounded-full ${u.isActive ? 'bg-casino-green/20 text-casino-green' : 'bg-casino-red/20 text-casino-red'}`}>
                        {u.isActive ? 'Active' : 'Disabled'}
                      </span>
                    </td>
                    <td className="py-2 text-right text-gray-500 text-xs">
                      {new Date(u.createdAt).toLocaleDateString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {activeTab === 'earnings' && (
          <div className="card-casino">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-gray-500 border-b border-casino-border">
                  <th className="text-left py-2">User</th>
                  <th className="text-left py-2">Game</th>
                  <th className="text-right py-2">House Profit</th>
                  <th className="text-right py-2">Commission</th>
                  <th className="text-right py-2">Rate</th>
                </tr>
              </thead>
              <tbody>
                {earnings.map((e) => (
                  <tr key={e.id} className="border-b border-casino-border/50">
                    <td className="py-2">{e.user?.username}</td>
                    <td className="py-2">{e.bet?.game}</td>
                    <td className="py-2 text-right">{formatEur(e.profit)}</td>
                    <td className="py-2 text-right text-casino-green font-bold">{formatEur(e.commission)}</td>
                    <td className="py-2 text-right text-casino-accent">{e.percentage}%</td>
                  </tr>
                ))}
                {earnings.length === 0 && (
                  <tr>
                    <td colSpan={5} className="text-center py-8 text-gray-500">No earnings yet</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Create User Modal */}
      {showCreate && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4">
          <motion.div
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="card-casino w-full max-w-md space-y-4"
          >
            <div className="flex justify-between items-center">
              <h2 className="font-bold text-lg">Create User</h2>
              <button onClick={() => setShowCreate(false)} className="text-gray-500 hover:text-white">✕</button>
            </div>
            <input placeholder="Email" type="email" value={createForm.email}
              onChange={(e) => setCreateForm({ ...createForm, email: e.target.value })} className="input-casino" />
            <input placeholder="Username" value={createForm.username}
              onChange={(e) => setCreateForm({ ...createForm, username: e.target.value })} className="input-casino" />
            <input placeholder="Password (min 8 chars)" type="password" value={createForm.password}
              onChange={(e) => setCreateForm({ ...createForm, password: e.target.value })} className="input-casino" />
            <p className="text-xs text-gray-500">User will get 100 EUR starting balance and be linked to your account</p>
            <div className="flex gap-2">
              <button onClick={() => setShowCreate(false)} className="flex-1 btn-secondary">Cancel</button>
              <button onClick={createUser} className="flex-1 btn-primary">Create</button>
            </div>
          </motion.div>
        </div>
      )}
    </div>
  );
}
