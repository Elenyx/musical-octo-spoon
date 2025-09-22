// Quest repository implementation
// Handles all quest-related database operations

import { PrismaClient } from '@prisma/client';
import { Quest, QuestRepository, UserQuest } from '../../types/database-types';

export class QuestRepositoryImpl implements QuestRepository {
  constructor(private prisma: PrismaClient) {}

  async findById(id: string): Promise<Quest | null> {
    const quest = await this.prisma.quest.findUnique({ where: { id } });
    return quest ? this.mapPrismaToQuest(quest) : null;
  }

  async findAll(): Promise<Quest[]> {
    const quests = await this.prisma.quest.findMany({ orderBy: { createdAt: 'desc' } });
    return quests.map(q => this.mapPrismaToQuest(q));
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

    const quest = await this.prisma.quest.create({ data: createData });
    return this.mapPrismaToQuest(quest);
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

    const quest = await this.prisma.quest.update({ where: { id }, data: updateData });
    return this.mapPrismaToQuest(quest);
  }

  async delete(id: string): Promise<void> {
    await this.prisma.quest.delete({
      where: { id }
    });
  }

  async findActiveByUser(userId: string): Promise<Quest[]> {
    // This would require joining with UserQuest table
    // For now, return all active quests
    const quests = await this.prisma.quest.findMany({ where: { isActive: true }, orderBy: { createdAt: 'desc' } });
    return quests.map(q => this.mapPrismaToQuest(q));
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
    const quest = await this.prisma.quest.update({ where: { id: questId }, data: { isActive: false } });
    return this.mapPrismaToQuest(quest);
  }

  async getUserQuests(userId: string): Promise<any[]> {
    const userQuests = await this.prisma.userQuest.findMany({ where: { userId }, include: { quest: true } });
    return userQuests.map(uq => this.mapPrismaToUserQuest(uq));
  }

  async startUserQuest(userId: string, questId: string): Promise<any> {
    const created = await this.prisma.userQuest.create({
      data: {
        userId,
        questId,
        progress: {},
        startedAt: new Date(),
        isActive: true,
      },
      include: { quest: true }
    });
    return this.mapPrismaToUserQuest(created);
  }

  async completeUserQuest(userId: string, questId: string): Promise<any> {
    const updated = await this.prisma.userQuest.update({
      where: { userId_questId: { userId, questId } },
      data: { completedAt: new Date(), isActive: false },
      include: { quest: true }
    });
    return this.mapPrismaToUserQuest(updated);
  }

  async findByUser(userId: string): Promise<Quest[]> {
    // This would need to join with user quests, but for now return active quests
    const quests = await this.prisma.quest.findMany({ where: { isActive: true }, orderBy: { createdAt: 'desc' } });
    return quests.map(q => this.mapPrismaToQuest(q));
  }

  async findActive(): Promise<Quest[]> {
    const quests = await this.prisma.quest.findMany({ where: { isActive: true }, orderBy: { createdAt: 'desc' } });
    return quests.map(q => this.mapPrismaToQuest(q));
  }

  private mapPrismaToQuest(prismaQuest: any): Quest {
    return {
      id: prismaQuest.id,
      title: prismaQuest.title,
      description: prismaQuest.description,
      type: prismaQuest.type,
      objectives: prismaQuest.objectives,
      rewards: prismaQuest.rewards,
      timeLimit: prismaQuest.timeLimit,
      prerequisites: prismaQuest.prerequisites,
      isActive: prismaQuest.isActive,
      createdAt: prismaQuest.createdAt,
    };
  }

  private mapPrismaToUserQuest(prismaUQ: any): (UserQuest & { quest?: Quest | undefined }) {
    const base: UserQuest = {
      id: prismaUQ.id,
      userId: prismaUQ.userId,
      questId: prismaUQ.questId,
      progress: prismaUQ.progress,
      startedAt: prismaUQ.startedAt,
      completedAt: prismaUQ.completedAt,
      isActive: prismaUQ.isActive,
    };

    return {
      ...base,
      quest: prismaUQ.quest ? this.mapPrismaToQuest(prismaUQ.quest) : undefined
    };
  }
}