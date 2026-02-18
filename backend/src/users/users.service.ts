import { Injectable, ConflictException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Role } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { v4 as uuidv4 } from 'uuid';

@Injectable()
export class UsersService {
  constructor(private prisma: PrismaService) {}

  async findByEmail(email: string) {
    return this.prisma.user.findUnique({ where: { email } });
  }

  async findById(id: string) {
    return this.prisma.user.findUnique({ where: { id } });
  }

  async findAll(page = 1, limit = 20) {
    const skip = (page - 1) * limit;
    const [users, total] = await Promise.all([
      this.prisma.user.findMany({
        skip,
        take: limit,
        select: {
          id: true,
          email: true,
          username: true,
          role: true,
          balance: true,
          referralCode: true,
          referredById: true,
          isActive: true,
          createdAt: true,
        },
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.user.count(),
    ]);
    return { users, total, page, limit };
  }

  async createUser(dto: {
    email: string;
    username: string;
    password: string;
    role: Role;
    balance?: number;
    referredById?: string;
  }) {
    const existing = await this.prisma.user.findFirst({
      where: { OR: [{ email: dto.email }, { username: dto.username }] },
    });
    if (existing) throw new ConflictException('Email or username already exists');

    const hashedPassword = await bcrypt.hash(dto.password, 12);
    const referralCode =
      dto.role === Role.SUB_ADMIN ? uuidv4().slice(0, 8).toUpperCase() : null;

    return this.prisma.user.create({
      data: {
        email: dto.email,
        username: dto.username,
        password: hashedPassword,
        role: dto.role,
        balance: dto.balance || 0,
        referralCode,
        referredById: dto.referredById || null,
      },
      select: {
        id: true,
        email: true,
        username: true,
        role: true,
        balance: true,
        referralCode: true,
        createdAt: true,
      },
    });
  }

  async updateBalance(userId: string, amount: number) {
    return this.prisma.user.update({
      where: { id: userId },
      data: { balance: { increment: amount } },
    });
  }

  async setBalance(userId: string, balance: number) {
    return this.prisma.user.update({
      where: { id: userId },
      data: { balance },
    });
  }

  async toggleActive(userId: string) {
    const user = await this.findById(userId);
    if (!user) throw new NotFoundException('User not found');
    return this.prisma.user.update({
      where: { id: userId },
      data: { isActive: !user.isActive },
    });
  }

  async getUsersBySubAdmin(subAdminId: string) {
    return this.prisma.user.findMany({
      where: { referredById: subAdminId },
      select: {
        id: true,
        email: true,
        username: true,
        balance: true,
        isActive: true,
        createdAt: true,
      },
    });
  }

  async getStats() {
    const [totalUsers, totalBalance] = await Promise.all([
      this.prisma.user.count({ where: { role: 'USER' } }),
      this.prisma.user.aggregate({ _sum: { balance: true } }),
    ]);
    return { totalUsers, totalBalance: totalBalance._sum.balance || 0 };
  }
}
