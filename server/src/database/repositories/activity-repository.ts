// Activity repository implementation
// Handles all activity logging database operations

import { PrismaClient } from '@prisma/client';
import { ActivityLog, ActivityRepository } from '../../types/database-types';

export class ActivityRepositoryImpl implements ActivityRepository {
  constructor(private prisma: PrismaClient) {}

  async findById(id: string): Promise<ActivityLog | null> {
    return this.prisma.activityLog.findUnique({
      where: { id }
    });
  }

  async findByUserId(userId: string, limit: number = 50): Promise<ActivityLog[]> {
    return this.prisma.activityLog.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: limit
    });
  }

  async findByType(type: string, limit: number = 50): Promise<ActivityLog[]> {
    return this.prisma.activityLog.findMany({
      where: { type: type as any },
      orderBy: { createdAt: 'desc' },
      take: limit
    });
  }

  async create(data: Partial<ActivityLog>): Promise<ActivityLog> {
    return this.prisma.activityLog.create({
      data: {
        userId: data.userId!,
        type: data.type as any,
        description: data.description!,
        metadata: data.metadata,
        createdAt: data.createdAt ?? new Date(),
      }
    });
  }

  async delete(id: string): Promise<void> {
    await this.prisma.activityLog.delete({
      where: { id }
    });
  }

  async getActivityStats(userId: string): Promise<any> {
    const totalActivities = await this.prisma.activityLog.count({
      where: { userId }
    });

    const activitiesByType = await this.prisma.activityLog.groupBy({
      by: ['type'],
      where: { userId },
      _count: true,
      orderBy: { _count: { type: 'desc' } }
    });

    const recentActivities = await this.prisma.activityLog.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: 10
    });

    return {
      totalActivities,
      activitiesByType,
      recentActivities
    };
  }

  async cleanupOldLogs(daysOld: number): Promise<number> {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - daysOld);

    const result = await this.prisma.activityLog.deleteMany({
      where: {
        createdAt: {
          lt: cutoffDate
        }
      }
    });

    return result.count;
  }
}