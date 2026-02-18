import { Injectable, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { TransactionType } from '@prisma/client';

@Injectable()
export class WalletService {
  constructor(private prisma: PrismaService) {}

  async getBalance(userId: string): Promise<number> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { balance: true },
    });
    return user?.balance || 0;
  }

  async debit(userId: string, amount: number, type: TransactionType, description?: string) {
    return this.prisma.$transaction(async (tx) => {
      const user = await tx.user.findUnique({ where: { id: userId } });
      if (!user) throw new BadRequestException('User not found');
      if (user.balance < amount) throw new BadRequestException('Insufficient balance');

      const balanceBefore = user.balance;
      const balanceAfter = balanceBefore - amount;

      await tx.user.update({
        where: { id: userId },
        data: { balance: { decrement: amount } },
      });

      return tx.transaction.create({
        data: {
          userId,
          type,
          amount: -amount,
          balanceBefore,
          balanceAfter,
          description,
        },
      });
    });
  }

  async credit(userId: string, amount: number, type: TransactionType, description?: string) {
    return this.prisma.$transaction(async (tx) => {
      const user = await tx.user.findUnique({ where: { id: userId } });
      if (!user) throw new BadRequestException('User not found');

      const balanceBefore = user.balance;
      const balanceAfter = balanceBefore + amount;

      await tx.user.update({
        where: { id: userId },
        data: { balance: { increment: amount } },
      });

      return tx.transaction.create({
        data: {
          userId,
          type,
          amount,
          balanceBefore,
          balanceAfter,
          description,
        },
      });
    });
  }

  async getTransactions(userId: string, page = 1, limit = 20) {
    const skip = (page - 1) * limit;
    const [transactions, total] = await Promise.all([
      this.prisma.transaction.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.transaction.count({ where: { userId } }),
    ]);
    return { transactions, total, page, limit };
  }

  async adminAdjust(userId: string, amount: number, description?: string) {
    if (amount > 0) {
      return this.credit(userId, amount, TransactionType.ADMIN_ADJUST, description);
    } else {
      return this.debit(userId, Math.abs(amount), TransactionType.ADMIN_ADJUST, description);
    }
  }
}
