// Achievement repository implementation
// Handles all achievement-related database operations

import { PrismaClient } from '@prisma/client';
import { Achievement, AchievementRepository } from '../../types/database-types';

export class AchievementRepositoryImpl implements AchievementRepository {
  constructor(private prisma: PrismaClient) {}

  async findById(id: string): Promise<Achievement | null> {
    return this.prisma.achievement.findUnique({
      where: { id }
    });
  }

  async findAll(): Promise<Achievement[]> {
    return this.prisma.achievement.findMany({
      orderBy: { createdAt: 'desc' }
    });
  }

  async exists(id: string): Promise<boolean> {
    const achievement = await this.prisma.achievement.findUnique({
      where: { id },
      select: { id: true }
    });
    return !!achievement;
  }

  async create(data: Partial<Achievement>): Promise<Achievement> {
    const createData: any = {
      name: data.name!,
      description: data.description!,
      category: data.category as any,
      icon: data.icon || '🏆',
      requirements: data.requirements || {},
      rewards: data.rewards || {},
      isHidden: data.isHidden ?? false,
      createdAt: data.createdAt ?? new Date(),
    };

    return this.prisma.achievement.create({
      data: createData
    });
  }

  async update(id: string, data: Partial<Achievement>): Promise<Achievement> {
    const updateData: any = {};

    if (data.name !== undefined) updateData.name = data.name;
    if (data.description !== undefined) updateData.description = data.description;
    if (data.category !== undefined) updateData.category = data.category;
    if (data.icon !== undefined) updateData.icon = data.icon;
    if (data.requirements !== undefined) updateData.requirements = data.requirements;
    if (data.rewards !== undefined) updateData.rewards = data.rewards;
    if (data.isHidden !== undefined) updateData.isHidden = data.isHidden;

    return this.prisma.achievement.update({
      where: { id },
      data: updateData
    });
  }

  async delete(id: string): Promise<void> {
    await this.prisma.achievement.delete({
      where: { id }
    });
  }

  async findByCategory(category: string): Promise<Achievement[]> {
    return this.prisma.achievement.findMany({
      where: { category: category as any },
      orderBy: { createdAt: 'desc' }
    });
  }

  async getUserAchievements(userId: string): Promise<any[]> {
    return this.prisma.userAchievement.findMany({
      where: { userId },
      include: {
        achievement: true
      },
      orderBy: { unlockedAt: 'desc' }
    });
  }

  async unlockAchievement(userId: string, achievementId: string): Promise<any> {
    return this.prisma.userAchievement.create({
      data: {
        userId,
        achievementId,
        unlockedAt: new Date(),
        progress: 100,
      },
      include: {
        achievement: true
      }
    });
  }
}