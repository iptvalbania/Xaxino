'use client';

import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { adminApi } from '@/lib/api';
import { formatEur } from '@/lib/utils';
import { useAuthStore } from '@/store/auth.store';
import toast from 'react-hot-toast';

interface Stats {
  totalUsers: number;
  totalBets: number;
  totalWagered: number;
  totalWins: number;
  houseProfit: number;
  avgBet: number;
}

interface User {
  id: string;
  email: string;
  username: string;
  role: string;
  balance: number;
  isActive: boolean;
  createdAt: string;
}

function StatCard({ label, value, icon, color }: {
  label: string; value: string; icon: string; color: string;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="card-casino flex items-center gap-4"
    >
      <div className={`w-12 h-12 rounded-xl flex items-center justify-center text-2xl ${color}`}>
        {icon}
      </div>
      <div>
        <div className="text-xs text-gray-500">{label}</div>
        <div className="text-xl font-black">{value}</div>
      </div>
    </motion.div>
  );
}

export default function AdminPage() {
  const { user } = useAuthStore();
  const [stats, setStats] = useState<Stats | null>(null);
  const [users, setUsers] = useState<User[]>([]);
  const [activeTab, setActiveTab] = useState<'overview' | 'users' | 'games' | 'bets'>('overview');
  const [showCreateUser, setShowCreateUser] = useState(false);
  const [createForm, setCreateForm] = useState({
    email: '', username: '', password: '', role: 'USER', balance: 100,
  });
  const [gameConfigs, setGameConfigs] = useState<any[]>([]);
  const [recentBets, setRecentBets] = useState<any[]>([]);
  const [adjusting, setAdjusting] = useState<{ userId: string; amount: string } | null>(null);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const [statsRes, usersRes, configsRes, betsRes] = await Promise.all([
        adminApi.getStats(),
        adminApi.getUsers(),
        adminApi.getGameConfigs(),
        adminApi.getBets(1, 20),
      ]);
      setStats(statsRes.data);
      setUsers(usersRes.data.users);
      setGameConfigs(configsRes.data);
      setRecentBets(betsRes.data.bets);
    } catch (err) {
      toast.error('Failed to load data');
    }
  };

  const createUser = async () => {
    try {
      await adminApi.createUser(createForm);
      toast.success('User created!');
      setShowCreateUser(false);
      setCreateForm({ email: '', username: '', password: '', role: 'USER', balance: 100 });
      loadData();
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed');
    }
  };

  const adjustBalance = async (userId: string, amount: number) => {
    try {
      await adminApi.adjustBalance(userId, amount, 'Admin adjustment');
      toast.success('Balance adjusted');
      loadData();
      setAdjusting(null);
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed');
    }
  };

  const toggleGameConfig = async (game: string, isEnabled: boolean) => {
    try {
      await adminApi.updateGameConfig(game, { isEnabled: !isEnabled });
      toast.success(`Game ${!isEnabled ? 'enabled' : 'disabled'}`);
      loadData();
    } catch (err: any) {
      toast.error('Failed');
    }
  };

  const updateRTP = async (game: string, rtp: number) => {
    try {
      await adminApi.updateGameConfig(game, { rtp });
      toast.success('RTP updated');
      loadData();
    } catch {
      toast.error('Failed');
    }
  };

  const tabs = ['overview', 'users', 'games', 'bets'] as const;

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-black">Admin Panel</h1>
        <motion.button
          onClick={() => setShowCreateUser(true)}
          whileHover={{ scale: 1.05 }}
          className="btn-primary text-sm py-2 px-4"
        >
          + Create User
        </motion.button>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 border-b border-casino-border pb-0">
        {tabs.map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`px-4 py-2 text-sm font-semibold capitalize border-b-2 transition-all -mb-px ${
              activeTab === tab
                ? 'border-casino-accent text-casino-accent'
                : 'border-transparent text-gray-500 hover:text-gray-300'
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      {/* Overview */}
      {activeTab === 'overview' && stats && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
            <StatCard label="Total Users" value={stats.totalUsers.toString()} icon="👥" color="bg-casino-accent/20" />
            <StatCard label="Total Bets" value={stats.totalBets.toLocaleString()} icon="🎲" color="bg-casino-blue/20" />
            <StatCard label="Total Wagered" value={formatEur(stats.totalWagered)} icon="💰" color="bg-casino-gold/20" />
            <StatCard label="Total Paid Out" value={formatEur(stats.totalWins)} icon="💸" color="bg-casino-purple/20" />
            <StatCard label="House Profit" value={formatEur(stats.houseProfit)} icon="🏦" color="bg-casino-green/20" />
            <StatCard label="Avg Bet" value={formatEur(stats.avgBet)} icon="📊" color="bg-casino-red/20" />
          </div>

          <div className="card-casino">
            <h2 className="font-bold mb-4">Recent Bets</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-gray-500 border-b border-casino-border">
                    <th className="text-left py-2">User</th>
                    <th className="text-left py-2">Game</th>
                    <th className="text-right py-2">Bet</th>
                    <th className="text-right py-2">Win</th>
                    <th className="text-right py-2">Profit</th>
                  </tr>
                </thead>
                <tbody>
                  {recentBets.map((bet) => (
                    <tr key={bet.id} className="border-b border-casino-border/50 hover:bg-casino-card/50">
                      <td className="py-2">{bet.user?.username}</td>
                      <td className="py-2">{bet.game}</td>
                      <td className="py-2 text-right">{formatEur(bet.betAmount)}</td>
                      <td className="py-2 text-right">{formatEur(bet.winAmount)}</td>
                      <td className={`py-2 text-right font-bold ${bet.profit >= 0 ? 'text-casino-green' : 'text-casino-red'}`}>
                        {bet.profit >= 0 ? '+' : ''}{formatEur(bet.profit)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Users */}
      {activeTab === 'users' && (
        <div className="card-casino">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-gray-500 border-b border-casino-border">
                  <th className="text-left py-2">Username</th>
                  <th className="text-left py-2">Email</th>
                  <th className="text-left py-2">Role</th>
                  <th className="text-right py-2">Balance</th>
                  <th className="text-center py-2">Status</th>
                  <th className="text-right py-2">Actions</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id} className="border-b border-casino-border/50 hover:bg-casino-card/50">
                    <td className="py-2 font-medium">{u.username}</td>
                    <td className="py-2 text-gray-400">{u.email}</td>
                    <td className="py-2">
                      <span className={`text-xs px-2 py-0.5 rounded-full ${
                        u.role === 'SUPER_ADMIN' ? 'bg-casino-gold/20 text-casino-gold' :
                        u.role === 'ADMIN' ? 'bg-casino-purple/20 text-casino-purple' :
                        u.role === 'SUB_ADMIN' ? 'bg-casino-blue/20 text-casino-blue' :
                        'bg-casino-green/20 text-casino-green'
                      }`}>
                        {u.role}
                      </span>
                    </td>
                    <td className="py-2 text-right font-mono">{formatEur(u.balance)}</td>
                    <td className="py-2 text-center">
                      <span className={`text-xs px-2 py-0.5 rounded-full ${u.isActive ? 'bg-casino-green/20 text-casino-green' : 'bg-casino-red/20 text-casino-red'}`}>
                        {u.isActive ? 'Active' : 'Disabled'}
                      </span>
                    </td>
                    <td className="py-2 text-right">
                      <div className="flex gap-1 justify-end">
                        {adjusting?.userId === u.id ? (
                          <div className="flex gap-1 items-center">
                            <input
                              type="number"
                              value={adjusting.amount}
                              onChange={(e) => setAdjusting({ userId: u.id, amount: e.target.value })}
                              className="input-casino w-20 text-sm py-1"
                              placeholder="Amount"
                            />
                            <button
                              onClick={() => adjustBalance(u.id, parseFloat(adjusting.amount))}
                              className="text-xs bg-casino-green/20 text-casino-green px-2 py-1 rounded-lg"
                            >
                              Save
                            </button>
                            <button
                              onClick={() => setAdjusting(null)}
                              className="text-xs text-gray-500 px-1 py-1"
                            >
                              ✕
                            </button>
                          </div>
                        ) : (
                          <button
                            onClick={() => setAdjusting({ userId: u.id, amount: '0' })}
                            className="text-xs bg-casino-accent/20 text-casino-accent px-2 py-1 rounded-lg hover:bg-casino-accent/30 transition-all"
                          >
                            Adjust Balance
                          </button>
                        )}
                        {user?.role === 'SUPER_ADMIN' && (
                          <button
                            onClick={async () => {
                              await adminApi.toggleUser(u.id);
                              loadData();
                            }}
                            className={`text-xs px-2 py-1 rounded-lg transition-all ${
                              u.isActive ? 'bg-casino-red/20 text-casino-red hover:bg-casino-red/30' : 'bg-casino-green/20 text-casino-green hover:bg-casino-green/30'
                            }`}
                          >
                            {u.isActive ? 'Disable' : 'Enable'}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Games */}
      {activeTab === 'games' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {gameConfigs.map((config) => (
            <div key={config.game} className="card-casino space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-bold">{config.game}</h3>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={config.isEnabled}
                    onChange={() => toggleGameConfig(config.game, config.isEnabled)}
                    className="sr-only peer"
                  />
                  <div className="w-10 h-5 bg-casino-border peer-focus:ring-2 peer-focus:ring-casino-accent rounded-full peer peer-checked:after:translate-x-5 peer-checked:bg-casino-green after:content-[''] after:absolute after:top-0.5 after:left-0.5 after:bg-white after:rounded-full after:h-4 after:w-4 after:transition-all" />
                </label>
              </div>
              <div className="space-y-2">
                <div>
                  <label className="text-xs text-gray-500">RTP: {config.rtp}%</label>
                  <input
                    type="range"
                    min="85"
                    max="99.9"
                    step="0.1"
                    value={config.rtp}
                    onChange={(e) => {
                      setGameConfigs(prev => prev.map(c => c.game === config.game ? { ...c, rtp: parseFloat(e.target.value) } : c));
                    }}
                    onMouseUp={(e) => updateRTP(config.game, parseFloat((e.target as HTMLInputElement).value))}
                    className="w-full accent-casino-accent"
                  />
                </div>
                <div className="flex justify-between text-xs text-gray-500">
                  <span>Min: {formatEur(config.minBet)}</span>
                  <span>Max: {formatEur(config.maxBet)}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Bets */}
      {activeTab === 'bets' && (
        <div className="card-casino">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-gray-500 border-b border-casino-border">
                  <th className="text-left py-2">User</th>
                  <th className="text-left py-2">Game</th>
                  <th className="text-right py-2">Bet</th>
                  <th className="text-right py-2">Multiplier</th>
                  <th className="text-right py-2">Win</th>
                  <th className="text-right py-2">Result</th>
                  <th className="text-right py-2">Time</th>
                </tr>
              </thead>
              <tbody>
                {recentBets.map((bet) => (
                  <tr key={bet.id} className="border-b border-casino-border/50 hover:bg-casino-card/50">
                    <td className="py-2">{bet.user?.username}</td>
                    <td className="py-2">{bet.game}</td>
                    <td className="py-2 text-right">{formatEur(bet.betAmount)}</td>
                    <td className="py-2 text-right text-casino-accent">{bet.multiplier.toFixed(2)}x</td>
                    <td className="py-2 text-right">{formatEur(bet.winAmount)}</td>
                    <td className={`py-2 text-right font-bold ${bet.isWin ? 'text-casino-green' : 'text-casino-red'}`}>
                      {bet.isWin ? 'WIN' : 'LOSS'}
                    </td>
                    <td className="py-2 text-right text-gray-500 text-xs">
                      {new Date(bet.createdAt).toLocaleTimeString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Create User Modal */}
      {showCreateUser && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4">
          <motion.div
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="card-casino w-full max-w-md space-y-4"
          >
            <div className="flex justify-between items-center">
              <h2 className="font-bold text-lg">Create New User</h2>
              <button onClick={() => setShowCreateUser(false)} className="text-gray-500 hover:text-white">✕</button>
            </div>

            <div className="space-y-3">
              <input
                placeholder="Email"
                type="email"
                value={createForm.email}
                onChange={(e) => setCreateForm({ ...createForm, email: e.target.value })}
                className="input-casino"
              />
              <input
                placeholder="Username"
                value={createForm.username}
                onChange={(e) => setCreateForm({ ...createForm, username: e.target.value })}
                className="input-casino"
              />
              <input
                placeholder="Password (min 8 chars)"
                type="password"
                value={createForm.password}
                onChange={(e) => setCreateForm({ ...createForm, password: e.target.value })}
                className="input-casino"
              />
              <select
                value={createForm.role}
                onChange={(e) => setCreateForm({ ...createForm, role: e.target.value })}
                className="input-casino"
              >
                <option value="USER">User</option>
                <option value="SUB_ADMIN">Sub Admin</option>
                {user?.role === 'SUPER_ADMIN' && <option value="ADMIN">Admin</option>}
              </select>
              <input
                placeholder="Starting Balance"
                type="number"
                value={createForm.balance}
                onChange={(e) => setCreateForm({ ...createForm, balance: parseFloat(e.target.value) || 0 })}
                className="input-casino"
              />
            </div>

            <div className="flex gap-2">
              <button onClick={() => setShowCreateUser(false)} className="flex-1 btn-secondary">Cancel</button>
              <button onClick={createUser} className="flex-1 btn-primary">Create</button>
            </div>
          </motion.div>
        </div>
      )}
    </div>
  );
}
