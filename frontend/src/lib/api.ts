import axios from 'axios';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api';

export const api = axios.create({
  baseURL: API_URL,
  headers: { 'Content-Type': 'application/json' },
});

api.interceptors.request.use((config) => {
  if (typeof window !== 'undefined') {
    const token = localStorage.getItem('xaxino_token');
    if (token) config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401 && typeof window !== 'undefined') {
      localStorage.removeItem('xaxino_token');
      localStorage.removeItem('xaxino_user');
      window.location.href = '/auth/login';
    }
    return Promise.reject(err);
  },
);

// Auth
export const authApi = {
  login: (email: string, password: string) =>
    api.post('/auth/login', { email, password }),
  getProfile: () => api.get('/auth/profile'),
};

// Wallet
export const walletApi = {
  getBalance: () => api.get('/wallet/balance'),
  getTransactions: (page = 1, limit = 20) =>
    api.get(`/wallet/transactions?page=${page}&limit=${limit}`),
};

// Games
export const diceApi = {
  placeBet: (data: {
    betAmount: number;
    targetNumber: number;
    direction: 'over' | 'under';
    clientSeed: string;
  }) => api.post('/games/dice/bet', data),
  getHistory: () => api.get('/games/dice/history'),
  verify: (betId: string) => api.get(`/games/dice/verify/${betId}`),
};

export const minesApi = {
  start: (data: { betAmount: number; mineCount: number; clientSeed: string }) =>
    api.post('/games/mines/start', data),
  reveal: (cellIndex: number) => api.post('/games/mines/reveal', { cellIndex }),
  cashout: () => api.post('/games/mines/cashout'),
  getActive: () => api.get('/games/mines/active'),
};

export const rouletteApi = {
  spin: (data: { bets: any[]; clientSeed: string }) =>
    api.post('/games/roulette/spin', data),
};

export const blackjackApi = {
  start: (data: { betAmount: number; clientSeed: string }) =>
    api.post('/games/blackjack/start', data),
  hit: () => api.post('/games/blackjack/hit'),
  stand: () => api.post('/games/blackjack/stand'),
  double: () => api.post('/games/blackjack/double'),
};

export const slotsApi = {
  spin: (data: { betAmount: number; clientSeed: string }) =>
    api.post('/games/slots/spin', data),
};

// Admin
export const adminApi = {
  getStats: () => api.get('/admin/stats'),
  getUsers: (page = 1, limit = 20) =>
    api.get(`/admin/users?page=${page}&limit=${limit}`),
  createUser: (data: any) => api.post('/admin/users', data),
  adjustBalance: (userId: string, amount: number, description?: string) =>
    api.put(`/admin/users/${userId}/balance`, { amount, description }),
  toggleUser: (userId: string) => api.put(`/admin/users/${userId}/toggle`),
  getBets: (page = 1, limit = 50) =>
    api.get(`/admin/bets?page=${page}&limit=${limit}`),
  getGameConfigs: () => api.get('/admin/games'),
  updateGameConfig: (game: string, data: any) =>
    api.put(`/admin/games/${game}`, data),
};

// SubAdmin
export const subAdminApi = {
  getDashboard: () => api.get('/subadmin/dashboard'),
  createUser: (data: any) => api.post('/subadmin/users', data),
  getEarnings: () => api.get('/subadmin/earnings'),
};
