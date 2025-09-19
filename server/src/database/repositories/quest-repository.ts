// Quest repository implementation
// Handles all quest-related database operations

import { PrismaClient } from '@prisma/client';
import { Quest, QuestRepository } from '../../types/database-types';

export class QuestRepositoryImpl implements QuestRepository {
  constructor(private prisma: PrismaClient) {}

  async findById(id: string): Promise<Quest | null> {
    return this.prisma.quest.findUnique({
      where: { id }
    });
  }

  async findAll(): Promise<Quest[]> {
    return this.prisma.quest.findMany({
      orderBy: { createdAt: 'desc' }
    });
  }

  async exists(id: string): Promise<boolean> {
    const quest = await this.prisma.quest.findUnique({
      where: { id },
      select: { id: true }
    });
    return !!quest;
  }

  async create(data: Partial<Quest>): Promise<Quest> {
    const createData: any = {
      title: data.title!,
      description: data.description!,
      type: data.type as any,
      objectives: data.objectives || [],
      rewards: data.rewards || [],
      isActive: data.isActive ?? true,
      createdAt: data.createdAt ?? new Date(),
    };

    if (data.timeLimit !== undefined) createData.timeLimit = data.timeLimit;
    if (data.prerequisites !== undefined) createData.prerequisites = data.prerequisites;

    return this.prisma.quest.create({
      data: createData
    });
  }

  async update(id: string, data: Partial<Quest>): Promise<Quest> {
    const updateData: any = {};

    if (data.title !== undefined) updateData.title = data.title;
    if (data.description !== undefined) updateData.description = data.description;
    if (data.type !== undefined) updateData.type = data.type;
    if (data.objectives !== undefined) updateData.objectives = data.objectives;
    if (data.rewards !== undefined) updateData.rewards = data.rewards;
    if (data.timeLimit !== undefined) updateData.timeLimit = data.timeLimit;
    if (data.prerequisites !== undefined) updateData.prerequisites = data.prerequisites;
    if (data.isActive !== undefined) updateData.isActive = data.isActive;

    return this.prisma.quest.update({
      where: { id },
      data: updateData
    });
  }

  async delete(id: string): Promise<void> {
    await this.prisma.quest.delete({
      where: { id }
    });
  }

  async findActiveByUser(userId: string): Promise<Quest[]> {
    // This would require joining with UserQuest table
    // For now, return all active quests
    return this.prisma.quest.findMany({
      where: { isActive: true },
      orderBy: { createdAt: 'desc' }
    });
  }

  async findCompletedByUser(userId: string): Promise<Quest[]> {
    // This would require joining with UserQuest table
    // For now, return empty array
    return [];
  }

  async updateProgress(questId: string, objectiveId: string, progress: number): Promise<void> {
    // This would update UserQuest progress
    // Implementation depends on how progress is stored
    // For now, this is a placeholder
  }

  async completeQuest(questId: string): Promise<Quest> {
    return this.prisma.quest.update({
      where: { id: questId },
      data: { isActive: false }
    });
  }

  async getUserQuests(userId: string): Promise<any[]> {
    return this.prisma.userQuest.findMany({
      where: { userId },
      include: {
        quest: true
      }
    });
  }

  async startUserQuest(userId: string, questId: string): Promise<any> {
    return this.prisma.userQuest.create({
      data: {
        userId,
        questId,
        progress: {},
        startedAt: new Date(),
        isActive: true,
      },
      include: {
        quest: true
      }
    });
  }

  async completeUserQuest(userId: string, questId: string): Promise<any> {
    return this.prisma.userQuest.update({
      where: {
        userId_questId: {
          userId,
          questId
        }
      },
      data: {
        completedAt: new Date(),
        isActive: false,
      },
      include: {
        quest: true
      }
    });
  }

  async findByUser(userId: string): Promise<Quest[]> {
    // This would need to join with user quests, but for now return active quests
    return this.prisma.quest.findMany({
      where: { isActive: true },
      orderBy: { createdAt: 'desc' }
    });
  }

  async findActive(): Promise<Quest[]> {
    return this.prisma.quest.findMany({
      where: { isActive: true },
      orderBy: { createdAt: 'desc' }
    });
  }
}