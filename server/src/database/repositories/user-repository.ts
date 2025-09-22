// User repository implementation
// Handles all user-related database operations

import { PrismaClient } from '@prisma/client';
import { User as DomainUser } from '../../types/game-types';
import { User as DbUser, UserRepository, UserWithRelations as DbUserWithRelations } from '../../types/database-types';

export class UserRepositoryImpl implements UserRepository {
  constructor(private prisma: PrismaClient) {}

  async findById(id: string): Promise<DbUser | null> {
    if (!id || id.trim() === '') {
      return null;
    }

    const res = await this.prisma.user.findUnique({ where: { id } });
    return res as unknown as DbUser | null;
  }

  async findAll(): Promise<DbUser[]> {
    const rows = await this.prisma.user.findMany({ orderBy: { createdAt: 'desc' } });
    return rows as unknown as DbUser[];
  }

  async create(data: Partial<DbUser>): Promise<DbUser> {
    const created = await this.prisma.user.create({
      data: {
        discordId: (data as any).discordId!,
        username: (data as any).username!,
        credits: (data as any).credits ?? 1000,
        nexiumCrystals: (data as any).nexiumCrystals ?? 0,
        bank: (data as any).bank ?? 0,
        experience: (data as any).experience ?? 0,
        level: (data as any).level ?? 1,
        lastActive: new Date(),
        ...(data as any)
      }
    });
    return created as unknown as DbUser;
  }

  async update(id: string, data: Partial<DbUser>): Promise<DbUser> {
    if (!id || id.trim() === '') {
      throw new Error('Invalid user ID provided for update');
    }

    const updated = await this.prisma.user.update({
      where: { id },
      data: {
        ...(data as any),
        lastActive: (data as any).lastActive ?? new Date()
      }
    });

    return updated as unknown as DbUser;
  }

  async updateBank(id: string, bank: number): Promise<DbUser> {
    const res = await this.prisma.user.update({ where: { id }, data: { bank } as any });
    return res as unknown as DbUser;
  }

  async depositToBank(id: string, amount: number): Promise<DbUser> {
    if (amount <= 0) throw new Error('Deposit amount must be positive');
    const user = await this.findById(id);
    if (!user) throw new Error('User not found');

    const newCredits = user.credits - amount;
    if (newCredits < 0) throw new Error('Insufficient credits');

    const updated = await this.prisma.user.update({ where: { id }, data: { credits: newCredits, bank: (user as any).bank + amount } as any });
    return updated as unknown as DbUser;
  }

  async withdrawFromBank(id: string, amount: number): Promise<DbUser> {
    if (amount <= 0) throw new Error('Withdraw amount must be positive');
    const user = await this.findById(id);
    if (!user) throw new Error('User not found');

    const bankAmount = (user as any).bank ?? 0;
    if (bankAmount < amount) throw new Error('Insufficient bank balance');

    const updated = await this.prisma.user.update({ where: { id }, data: { credits: user.credits + amount, bank: bankAmount - amount } as any });
    return updated as unknown as DbUser;
  }

  async delete(id: string): Promise<void> {
    if (!id || id.trim() === '') {
      throw new Error('Invalid user ID provided for deletion');
    }

    await this.prisma.user.delete({
      where: { id }
    });
  }

  async exists(id: string): Promise<boolean> {
    if (!id || id.trim() === '') {
      return false;
    }

    const user = await this.prisma.user.findUnique({
      where: { id },
      select: { id: true }
    });
    return !!user;
  }

  async findByDiscordId(discordId: string): Promise<DbUser | null> {
    if (!discordId || discordId.trim() === '') {
      return null;
    }
    const res = await this.prisma.user.findUnique({ where: { discordId } });
    return res as unknown as DbUser | null;
  }

  async updateLastActive(id: string): Promise<void> {
    await this.prisma.user.update({
      where: { id },
      data: { lastActive: new Date() }
    });
  }

  async getLeaderboard(limit: number = 10): Promise<DbUser[]> {
    const rows = await this.prisma.user.findMany({ orderBy: { experience: 'desc' }, take: limit });
    return rows as unknown as DbUser[];
  }

  async findWithRelations(id: string): Promise<DbUserWithRelations | null> {
    // Return DB-shaped relations (not fully mapped to domain types here)
    const res = await this.prisma.user.findUnique({
      where: { id },
      include: {
        ships: true,
        inventory: true,
        quests: true,
        achievements: true,
        marketListings: true,
        guildMember: {
          include: {
            guild: true
          }
        },
        ledGuilds: true,
        activityLogs: true
      }
    });
    return res as unknown as DbUserWithRelations | null;
  }

  // Additional methods for user management
  async findByUsername(username: string): Promise<DbUser | null> {
    const res = await this.prisma.user.findFirst({ where: { username } });
    return res as unknown as DbUser | null;
  }

  async updateCredits(id: string, credits: number): Promise<DbUser> {
    const res = await this.prisma.user.update({ where: { id }, data: { credits } });
    return res as unknown as DbUser;
  }

  async updateExperience(id: string, experience: number): Promise<DbUser> {
    const user = await this.findById(id);
    if (!user) throw new Error('User not found');

    const newExperience = user.experience + experience;
    const newLevel = Math.floor(newExperience / 1000) + 1; // Simple leveling formula

    const res = await this.prisma.user.update({
      where: { id },
      data: {
        experience: newExperience,
        level: newLevel > user.level ? newLevel : user.level
      }
    });

    return res as unknown as DbUser;
  }

  async getUserWithRelations(id: string): Promise<DbUserWithRelations | null> {
    const res = await this.prisma.user.findUnique({
      where: { id },
      include: {
        ships: true,
        inventory: true,
        quests: true,
        achievements: true,
        marketListings: true,
        guildMember: {
          include: {
            guild: true
          }
        },
        ledGuilds: true,
        activityLogs: {
          orderBy: { createdAt: 'desc' },
          take: 10
        }
      }
    });
    return res as unknown as DbUserWithRelations | null;
  }

  async getActiveUsers(hours: number = 24): Promise<DbUser[]> {
    const since = new Date(Date.now() - hours * 60 * 60 * 1000);
    const rows = await this.prisma.user.findMany({ where: { lastActive: { gte: since } }, orderBy: { lastActive: 'desc' } });
    return rows as unknown as DbUser[];
  }

  private mapPrismaUser(prismaUser: any): DomainUser {
    return {
      id: prismaUser.id,
      discordId: prismaUser.discordId,
      username: prismaUser.username,
      level: prismaUser.level,
      experience: prismaUser.experience,
      credits: prismaUser.credits,
      energy: prismaUser.energy,
      maxEnergy: prismaUser.maxEnergy,
      fuel: prismaUser.fuel,
      maxFuel: prismaUser.maxFuel,
  bank: prismaUser.bank ?? 0,
      createdAt: prismaUser.createdAt,
      updatedAt: prismaUser.updatedAt,
      lastActive: prismaUser.lastActive,
      preferences: (prismaUser as any).preferences ?? { notifications: true, publicProfile: true, autoExplore: false, theme: 'dark' },
      // Optional profile extension fields are not stored directly in the Prisma schema; leave undefined unless populated elsewhere
    } as DomainUser;
  }
}