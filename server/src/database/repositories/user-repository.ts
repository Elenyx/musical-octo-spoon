// User repository implementation
// Handles all user-related database operations

import { PrismaClient } from '@prisma/client';
import { User, UserRepository, UserWithRelations } from '../../types/database-types';

export class UserRepositoryImpl implements UserRepository {
  constructor(private prisma: PrismaClient) {}

  async findById(id: string): Promise<User | null> {
    if (!id || id.trim() === '') {
      return null;
    }

    return this.prisma.user.findUnique({
      where: { id }
    });
  }

  async findAll(): Promise<User[]> {
    return this.prisma.user.findMany({
      orderBy: { createdAt: 'desc' }
    });
  }

  async create(data: Partial<User>): Promise<User> {
    return this.prisma.user.create({
      data: {
        discordId: data.discordId!,
        username: data.username!,
        credits: data.credits ?? 1000,
        experience: data.experience ?? 0,
        level: data.level ?? 1,
        lastActive: new Date(),
        ...data
      }
    });
  }

  async update(id: string, data: Partial<User>): Promise<User> {
    if (!id || id.trim() === '') {
      throw new Error('Invalid user ID provided for update');
    }

    return this.prisma.user.update({
      where: { id },
      data: {
        ...data,
        lastActive: data.lastActive ?? new Date()
      }
    });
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

  async findByDiscordId(discordId: string): Promise<User | null> {
    if (!discordId || discordId.trim() === '') {
      return null;
    }

    return this.prisma.user.findUnique({
      where: { discordId }
    });
  }

  async updateLastActive(id: string): Promise<void> {
    await this.prisma.user.update({
      where: { id },
      data: { lastActive: new Date() }
    });
  }

  async getLeaderboard(limit: number = 10): Promise<User[]> {
    return this.prisma.user.findMany({
      orderBy: { experience: 'desc' },
      take: limit
    });
  }

  async findWithRelations(id: string): Promise<UserWithRelations | null> {
    return this.prisma.user.findUnique({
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
  }

  // Additional methods for user management
  async findByUsername(username: string): Promise<User | null> {
    return this.prisma.user.findFirst({
      where: { username }
    });
  }

  async updateCredits(id: string, credits: number): Promise<User> {
    return this.prisma.user.update({
      where: { id },
      data: { credits }
    });
  }

  async updateExperience(id: string, experience: number): Promise<User> {
    const user = await this.findById(id);
    if (!user) throw new Error('User not found');

    const newExperience = user.experience + experience;
    const newLevel = Math.floor(newExperience / 1000) + 1; // Simple leveling formula

    return this.prisma.user.update({
      where: { id },
      data: {
        experience: newExperience,
        level: newLevel > user.level ? newLevel : user.level
      }
    });
  }

  async getUserWithRelations(id: string): Promise<UserWithRelations | null> {
    return this.prisma.user.findUnique({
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
  }

  async getActiveUsers(hours: number = 24): Promise<User[]> {
    const since = new Date(Date.now() - hours * 60 * 60 * 1000);
    return this.prisma.user.findMany({
      where: {
        lastActive: {
          gte: since
        }
      },
      orderBy: { lastActive: 'desc' }
    });
  }
}