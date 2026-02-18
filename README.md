# 🎰 Xaxino — Virtual Casino Platform

A full-stack modern online casino web application built with NestJS, Next.js, PostgreSQL, Redis, and Socket.IO. All balances are virtual EUR coins — **no real money, no payments**.

---

## Tech Stack

| Layer | Technology |
|---|---|
| Backend | NestJS + TypeScript |
| Database | PostgreSQL + Prisma ORM |
| Cache / RT | Redis + Socket.IO |
| Frontend | Next.js 14 + React |
| UI | TailwindCSS + Framer Motion |
| Auth | JWT + Bcrypt |
| Deployment | Docker + Docker Compose |

---

## Features

- **6 Games**: Dice, Crash (real-time), Mines, Roulette, Blackjack, Slots
- **Provably Fair**: SHA-256 verifiable results for every bet
- **Role System**: Super Admin → Admin → Sub Admin → User
- **Referral System**: Sub Admins earn % of house profit from their users
- **Real-time**: Crash game with Socket.IO live multiplayer
- **Wallet System**: Atomic transactions with full history
- **Admin Panel**: User management, RTP control, balance adjustments
- **Animations**: Framer Motion micro-interactions everywhere

---

## Quick Start (Docker)

### 1. Clone and configure
```bash
git clone <repo>
cd Xaxino
cp .env.example .env
# Edit .env with your secrets
```

### 2. Start everything
```bash
docker-compose up -d
```

### 3. Run migrations and seed
```bash
docker exec xaxino_backend npx prisma migrate deploy
docker exec xaxino_backend npx ts-node prisma/seed.ts
```

### 4. Access
- **Frontend**: http://localhost:3000
- **Backend API**: http://localhost:3001/api

### Default Super Admin credentials:
```
Email: superadmin@xaxino.com
Password: Admin@123456
```

---

## Local Development Setup

### Prerequisites
- Node.js 20+
- PostgreSQL 15+
- Redis 7+

### Backend
```bash
cd backend
cp .env.example .env
# Edit DATABASE_URL and REDIS_* to your local values
npm install
npx prisma generate
npx prisma migrate dev --name init
npx ts-node prisma/seed.ts
npm run start:dev
```

### Frontend
```bash
cd frontend
cp .env.example .env
# Set NEXT_PUBLIC_API_URL=http://localhost:3001/api
npm install
npm run dev
```

---

## Environment Variables

### Backend (`backend/.env`)
```env
DATABASE_URL="postgresql://user:pass@localhost:5432/xaxino?schema=public"
REDIS_HOST=localhost
REDIS_PORT=6379
REDIS_PASSWORD=your_redis_password
JWT_SECRET=your_super_secret_key
JWT_EXPIRY=7d
PORT=3001
FRONTEND_URL=http://localhost:3000
```

### Frontend (`frontend/.env`)
```env
NEXT_PUBLIC_API_URL=http://localhost:3001/api
NEXT_PUBLIC_WS_URL=http://localhost:3001
```

---

## API Endpoints

### Auth
| Method | Path | Description |
|---|---|---|
| POST | `/api/auth/login` | Login |
| GET | `/api/auth/profile` | Get current user |

### Wallet
| Method | Path | Description |
|---|---|---|
| GET | `/api/wallet/balance` | Get balance |
| GET | `/api/wallet/transactions` | Transaction history |

### Games
| Method | Path | Description |
|---|---|---|
| POST | `/api/games/dice/bet` | Place dice bet |
| GET | `/api/games/dice/verify/:id` | Verify bet |
| POST | `/api/games/mines/start` | Start mines game |
| POST | `/api/games/mines/reveal` | Reveal cell |
| POST | `/api/games/mines/cashout` | Cash out mines |
| POST | `/api/games/roulette/spin` | Spin roulette |
| POST | `/api/games/blackjack/start` | Start blackjack |
| POST | `/api/games/blackjack/hit` | Hit |
| POST | `/api/games/blackjack/stand` | Stand |
| POST | `/api/games/blackjack/double` | Double down |
| POST | `/api/games/slots/spin` | Spin slots |

### Admin
| Method | Path | Description |
|---|---|---|
| GET | `/api/admin/stats` | Platform statistics |
| POST | `/api/admin/users` | Create user |
| GET | `/api/admin/users` | List all users |
| PUT | `/api/admin/users/:id/balance` | Adjust balance |
| PUT | `/api/admin/users/:id/toggle` | Enable/disable user |
| GET | `/api/admin/bets` | All bets |
| GET | `/api/admin/games` | Game configs |
| PUT | `/api/admin/games/:game` | Update game config |

### Sub Admin
| Method | Path | Description |
|---|---|---|
| GET | `/api/subadmin/dashboard` | Affiliate dashboard |
| POST | `/api/subadmin/users` | Create referred user |
| GET | `/api/subadmin/earnings` | Commission earnings |

### WebSocket (Crash Game)
Connect to: `ws://localhost:3001/crash`

Events:
- `placeBet` → `{ betAmount, autoCashout? }`
- `cashout` → Cash out at current multiplier
- `getHistory` → Get recent crash history
- Server emits: `tick`, `crashed`, `waiting`, `playerBet`, `playerCashout`

---

## Database Schema

```
User         → id, email, username, password, role, balance, referralCode, referredById
Bet          → id, userId, game, betAmount, winAmount, multiplier, serverSeed, clientSeed, nonce, hash
Transaction  → id, userId, type, amount, balanceBefore, balanceAfter
ReferralEarning → id, subAdminId, userId, betId, profit, commission, percentage
GameConfig   → id, game, rtp, isEnabled, minBet, maxBet
SystemConfig → id, key, value
```

---

## User Roles

| Role | Capabilities |
|---|---|
| SUPER_ADMIN | Full access, create admins, modify RTP |
| ADMIN | Create users, adjust balances, view all bets |
| SUB_ADMIN | Referral code, create users, earn commissions |
| USER | Play games, view wallet |

---

## Security

- JWT authentication with Bearer tokens
- Bcrypt password hashing (12 rounds)
- Input validation via class-validator
- Rate limiting (100 req/min default)
- Server-side bet validation
- Atomic wallet transactions (no double-spend)
- Provably fair: SHA-256 HMAC verification

---

## Project Structure

```
Xaxino/
├── backend/
│   ├── prisma/           # Schema + seed
│   └── src/
│       ├── auth/         # JWT auth
│       ├── users/        # User management
│       ├── wallet/       # Wallet + transactions
│       ├── admin/        # Admin module
│       ├── subadmin/     # Affiliate module
│       ├── games/
│       │   ├── dice/     # Dice game
│       │   ├── crash/    # Real-time crash
│       │   ├── mines/    # Minesweeper
│       │   ├── roulette/ # European roulette
│       │   ├── blackjack/# Blackjack
│       │   └── slots/    # Slot machine
│       ├── common/       # Guards, decorators, provably fair
│       ├── prisma/       # Prisma service
│       └── redis/        # Redis service
└── frontend/
    └── src/
        ├── app/
        │   ├── auth/     # Login page
        │   ├── game/     # Game pages
        │   ├── admin/    # Admin panel
        │   ├── subadmin/ # Affiliate dashboard
        │   └── wallet/   # Transaction history
        ├── components/
        │   └── layout/   # Sidebar, topbar, live feed
        ├── lib/          # API client, utilities
        └── store/        # Zustand auth store
```
