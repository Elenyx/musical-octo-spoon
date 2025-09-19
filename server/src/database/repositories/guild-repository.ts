// Guild repository implementation
// Handles all guild-related database operations

import { PrismaClient } from '@prisma/client';
import { Guild, GuildMember, GuildRepository } from '../../types/database-types';

export class GuildRepositoryImpl implements GuildRepository {
  constructor(private prisma: PrismaClient) {}

  async findById(id: string): Promise<Guild | null> {
    if (!id || id.trim() === '') {
      return null;
    }

    return this.prisma.guild.findUnique({
      where: { id }
    });
  }

  async findAll(): Promise<Guild[]> {
    return this.prisma.guild.findMany({
      orderBy: { createdAt: 'desc' }
    });
  }

  async exists(id: string): Promise<boolean> {
    if (!id || id.trim() === '') {
      return false;
    }

    const guild = await this.prisma.guild.findUnique({
      where: { id },
      select: { id: true }
    });
    return !!guild;
  }

  async create(data: Partial<Guild>): Promise<Guild> {
    const createData: any = {
      name: data.name!,
      leaderId: data.leaderId!,
      memberCount: data.memberCount ?? 1,
      maxMembers: data.maxMembers ?? 50,
      level: data.level ?? 1,
      experience: data.experience ?? 0,
      treasury: data.treasury ?? 0,
      reputation: data.reputation ?? 0,
      createdAt: data.createdAt ?? new Date(),
    };

    if (data.description !== undefined) createData.description = data.description;

    return this.prisma.guild.create({
      data: createData
    });
  }

  async update(id: string, data: Partial<Guild>): Promise<Guild> {
    if (!id || id.trim() === '') {
      throw new Error('Invalid guild ID provided for update');
    }

    const updateData: any = {};

    if (data.name !== undefined) updateData.name = data.name;
    if (data.description !== undefined) updateData.description = data.description;
    if (data.leaderId !== undefined) updateData.leaderId = data.leaderId;
    if (data.memberCount !== undefined) updateData.memberCount = data.memberCount;
    if (data.maxMembers !== undefined) updateData.maxMembers = data.maxMembers;
    if (data.level !== undefined) updateData.level = data.level;
    if (data.experience !== undefined) updateData.experience = data.experience;
    if (data.treasury !== undefined) updateData.treasury = data.treasury;
    if (data.reputation !== undefined) updateData.reputation = data.reputation;

    return this.prisma.guild.update({
      where: { id },
      data: updateData
    });
  }

  async delete(id: string): Promise<void> {
    if (!id || id.trim() === '') {
      throw new Error('Invalid guild ID provided for deletion');
    }

    await this.prisma.guild.delete({
      where: { id }
    });
  }

  async findByName(name: string): Promise<Guild | null> {
    return this.prisma.guild.findUnique({
      where: { name }
    });
  }

  async addMember(guildId: string, userId: string, role: string): Promise<GuildMember> {
    if (!guildId || guildId.trim() === '' || !userId || userId.trim() === '') {
      throw new Error('Invalid guild ID or user ID provided for adding member');
    }

    return this.prisma.guildMember.create({
      data: {
        guildId,
        userId,
        role: role as any,
        joinedAt: new Date(),
        contribution: 0,
        lastActive: new Date(),
      }
    });
  }

  async removeMember(guildId: string, userId: string): Promise<void> {
    if (!guildId || guildId.trim() === '' || !userId || userId.trim() === '') {
      throw new Error('Invalid guild ID or user ID provided for removing member');
    }

    await this.prisma.guildMember.delete({
      where: {
        guildId_userId: {
          guildId,
          userId
        }
      }
    });
  }

  async updateTreasury(guildId: string, amount: number): Promise<Guild> {
    if (!guildId || guildId.trim() === '') {
      throw new Error('Invalid guild ID provided for treasury update');
    }

    return this.prisma.guild.update({
      where: { id: guildId },
      data: {
        treasury: {
          increment: amount
        }
      }
    });
  }

  // Additional helper methods
  async findByLeaderId(leaderId: string): Promise<Guild[]> {
    return this.prisma.guild.findMany({
      where: { leaderId },
      orderBy: { createdAt: 'desc' }
    });
  }

  async getMembers(guildId: string): Promise<GuildMember[]> {
    if (!guildId || guildId.trim() === '') {
      return [];
    }

    return this.prisma.guildMember.findMany({
      where: { guildId },
      include: {
        user: true
      },
      orderBy: { joinedAt: 'asc' }
    });
  }

  async updateMemberRole(guildId: string, userId: string, role: string): Promise<GuildMember> {
    if (!guildId || guildId.trim() === '' || !userId || userId.trim() === '') {
      throw new Error('Invalid guild ID or user ID provided for updating member role');
    }

    return this.prisma.guildMember.update({
      where: {
        guildId_userId: {
          guildId,
          userId
        }
      },
      data: { role: role as any }
    });
  }
}