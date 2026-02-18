import { Injectable, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { UsersService } from '../users/users.service';
import { WalletService } from '../wallet/wallet.service';
import { Role, GameType } from '@prisma/client';

@Injectable()
export class AdminService {
  constructor(
    private prisma: PrismaService,
    private usersService: UsersService,
    private walletService: WalletService,
  ) {}

  async createUser(dto: {
    email: string;
    username: string;
    password: string;
    role: Role;
    balance?: number;
    referredById?: string;
  }) {
    return this.usersService.createUser(dto);
  }

  async adjustBalance(userId: string, amount: number, description?: string) {
    return this.walletService.adminAdjust(userId, amount, description);
  }

  async getAllUsers(page = 1, limit = 20) {
    return this.usersService.findAll(page, limit);
  }

  async getAllBets(page = 1, limit = 50, game?: GameType) {
    const skip = (page - 1) * limit;
    const where = game ? { game } : {};
    const [bets, total] = await Promise.all([
      this.prisma.bet.findMany({
        where,
        include: { user: { select: { username: true, email: true } } },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.bet.count({ where }),
    ]);
    return { bets, total, page, limit };
  }

  async getGameConfigs() {
    return this.prisma.gameConfig.findMany();
  }

  async updateGameConfig(game: GameType, dto: { rtp?: number; isEnabled?: boolean; minBet?: number; maxBet?: number }) {
    return this.prisma.gameConfig.update({ where: { game }, data: dto });
  }

  async getPlatformStats() {
    const [
      totalUsers,
      totalBets,
      betStats,
      transactionStats,
    ] = await Promise.all([
      this.prisma.user.count({ where: { role: 'USER' } }),
      this.prisma.bet.count(),
      this.prisma.bet.aggregate({
        _sum: { betAmount: true, winAmount: true, profit: true },
        _avg: { betAmount: true },
      }),
      this.prisma.transaction.aggregate({ _sum: { amount: true } }),
    ]);

    const houseProfit = (betStats._sum.betAmount || 0) - (betStats._sum.winAmount || 0);

    return {
      totalUsers,
      totalBets,
      totalWagered: betStats._sum.betAmount || 0,
      totalWins: betStats._sum.winAmount || 0,
      houseProfit,
      avgBet: betStats._avg.betAmount || 0,
    };
  }

  async getRecentBets(limit = 20) {
    return this.prisma.bet.findMany({
      include: { user: { select: { username: true } } },
      orderBy: { createdAt: 'desc' },
      take: limit,
    });
  }

  async toggleUser(userId: string) {
    return this.usersService.toggleActive(userId);
  }

  async getSystemConfig() {
    return this.prisma.systemConfig.findMany();
  }

  async updateSystemConfig(key: string, value: string) {
    return this.prisma.systemConfig.update({ where: { key }, data: { value } });
  }
}
