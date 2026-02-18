import { Injectable, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { UsersService } from '../users/users.service';
import { Role } from '@prisma/client';

@Injectable()
export class SubAdminService {
  constructor(
    private prisma: PrismaService,
    private usersService: UsersService,
  ) {}

  async getDashboard(subAdminId: string) {
    const [users, earnings] = await Promise.all([
      this.prisma.user.findMany({
        where: { referredById: subAdminId },
        select: { id: true, username: true, balance: true, isActive: true, createdAt: true },
      }),
      this.prisma.referralEarning.aggregate({
        where: { subAdminId },
        _sum: { profit: true, commission: true },
        _count: true,
      }),
    ]);

    const subAdmin = await this.prisma.user.findUnique({
      where: { id: subAdminId },
      select: { balance: true, referralCode: true, username: true },
    });

    return {
      referralCode: subAdmin?.referralCode,
      username: subAdmin?.username,
      balance: subAdmin?.balance,
      totalUsers: users.length,
      users,
      totalProfit: earnings._sum.profit || 0,
      totalCommission: earnings._sum.commission || 0,
      totalBetsFromUsers: earnings._count,
    };
  }

  async createUser(subAdminId: string, dto: {
    email: string;
    username: string;
    password: string;
  }) {
    return this.usersService.createUser({
      ...dto,
      role: Role.USER,
      balance: 100, // Starting bonus
      referredById: subAdminId,
    });
  }

  async getEarnings(subAdminId: string, page = 1, limit = 20) {
    const skip = (page - 1) * limit;
    const [earnings, total] = await Promise.all([
      this.prisma.referralEarning.findMany({
        where: { subAdminId },
        include: {
          user: { select: { username: true } },
          bet: { select: { game: true, betAmount: true, createdAt: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.referralEarning.count({ where: { subAdminId } }),
    ]);
    return { earnings, total, page, limit };
  }

  async getPerformanceStats(subAdminId: string) {
    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

    const dailyEarnings = await this.prisma.referralEarning.groupBy({
      by: ['createdAt'],
      where: {
        subAdminId,
        createdAt: { gte: thirtyDaysAgo },
      },
      _sum: { commission: true },
      orderBy: { createdAt: 'asc' },
    });

    return { dailyEarnings };
  }
}
