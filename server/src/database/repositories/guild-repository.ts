// Guild repository implementation
// Handles all guild-related database operations

import { PrismaClient } from '@prisma/client';
import { Guild, GuildMember, GuildMemberWithRelations, GuildRepository } from '../../types/database-types';

export class GuildRepositoryImpl implements GuildRepository {
  constructor(private prisma: PrismaClient) {}

  async findById(id: string): Promise<Guild | null> {
    if (!id || id.trim() === '') {
      return null;
    }

    const guild = await this.prisma.guild.findUnique({ where: { id } });
    return guild ? this.mapPrismaToGuild(guild) : null;
  }

  async findAll(): Promise<Guild[]> {
    const guilds = await this.prisma.guild.findMany({ orderBy: { createdAt: 'desc' } });
    return guilds.map(g => this.mapPrismaToGuild(g));
  }

  async exists(id: string): Promise<boolean> {
    if (!id || id.trim() === '') {
      return false;
    }

    const guild = await this.prisma.guild.findUnique({ where: { id }, select: { id: true } });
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

    const guild = await this.prisma.guild.create({ data: createData });
    return this.mapPrismaToGuild(guild);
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

    const guild = await this.prisma.guild.update({ where: { id }, data: updateData });
    return this.mapPrismaToGuild(guild);
  }

  async delete(id: string): Promise<void> {
    if (!id || id.trim() === '') {
      throw new Error('Invalid guild ID provided for deletion');
    }

    await this.prisma.guild.delete({ where: { id } });
  }

  async findByName(name: string): Promise<Guild | null> {
    const guild = await this.prisma.guild.findUnique({ where: { name } });
    return guild ? this.mapPrismaToGuild(guild) : null;
  }

  async addMember(guildId: string, userId: string, role: string): Promise<GuildMember> {
    if (!guildId || guildId.trim() === '' || !userId || userId.trim() === '') {
      throw new Error('Invalid guild ID or user ID provided for adding member');
    }

    const member = await this.prisma.guildMember.create({
      data: { guildId, userId, role: role as any, joinedAt: new Date(), contribution: 0, lastActive: new Date() }
    });
    return this.mapPrismaToGuildMember(member);
  }

  async removeMember(guildId: string, userId: string): Promise<void> {
    if (!guildId || guildId.trim() === '' || !userId || userId.trim() === '') {
      throw new Error('Invalid guild ID or user ID provided for removing member');
    }

    await this.prisma.guildMember.delete({ where: { guildId_userId: { guildId, userId } } });
  }

  async updateTreasury(guildId: string, amount: number): Promise<Guild> {
    if (!guildId || guildId.trim() === '') {
      throw new Error('Invalid guild ID provided for treasury update');
    }

    const guild = await this.prisma.guild.update({ where: { id: guildId }, data: { treasury: { increment: amount } } });
    return this.mapPrismaToGuild(guild);
  }

  // Additional helper methods
  async findByLeaderId(leaderId: string): Promise<Guild[]> {
    const guilds = await this.prisma.guild.findMany({ where: { leaderId }, orderBy: { createdAt: 'desc' } });
    return guilds.map(g => this.mapPrismaToGuild(g));
  }

  async getMembers(guildId: string): Promise<GuildMemberWithRelations[]> {
    if (!guildId || guildId.trim() === '') {
      return [];
    }

    const members = await this.prisma.guildMember.findMany({ where: { guildId }, include: { user: true, guild: true }, orderBy: { joinedAt: 'asc' } });
    return members.map(m => this.mapPrismaToGuildMemberWithRelations(m));
  }

  async updateMemberRole(guildId: string, userId: string, role: string): Promise<GuildMember> {
    if (!guildId || guildId.trim() === '' || !userId || userId.trim() === '') {
      throw new Error('Invalid guild ID or user ID provided for updating member role');
    }

    const member = await this.prisma.guildMember.update({ where: { guildId_userId: { guildId, userId } }, data: { role: role as any } });
    return this.mapPrismaToGuildMember(member);
  }

  // Additional methods needed for guild commands
  async findUserMembership(userId: string): Promise<GuildMemberWithRelations | null> {
    if (!userId || userId.trim() === '') {
      return null;
    }

    const membership = await this.prisma.guildMember.findUnique({ where: { userId }, include: { guild: true, user: true } });
    return membership ? this.mapPrismaToGuildMemberWithRelations(membership) : null;
  }

  async isUserMember(userId: string, guildId: string): Promise<boolean> {
    if (!userId || userId.trim() === '' || !guildId || guildId.trim() === '') {
      return false;
    }

    const membership = await this.prisma.guildMember.findUnique({ where: { guildId_userId: { guildId, userId } } });
    return !!membership;
  }

  async getUserRole(userId: string, guildId: string): Promise<string | null> {
    if (!userId || userId.trim() === '' || !guildId || guildId.trim() === '') {
      return null;
    }

    const membership = await this.prisma.guildMember.findUnique({ where: { guildId_userId: { guildId, userId } }, select: { role: true } });
    return membership?.role || null;
  }

  async getGuildMembers(guildId: string): Promise<GuildMemberWithRelations[]> {
    if (!guildId || guildId.trim() === '') {
      return [];
    }

    const members = await this.prisma.guildMember.findMany({ where: { guildId }, include: { user: true, guild: true }, orderBy: { joinedAt: 'asc' } });
    return members.map(m => this.mapPrismaToGuildMemberWithRelations(m));
  }

  private mapPrismaToGuild(g: any): Guild {
    return {
      id: g.id,
      name: g.name,
      description: g.description,
      leaderId: g.leaderId,
      memberCount: g.memberCount,
      maxMembers: g.maxMembers,
      level: g.level,
      experience: g.experience,
      treasury: g.treasury,
      reputation: g.reputation,
      createdAt: g.createdAt,
    };
  }

  private mapPrismaToGuildMember(gm: any): GuildMember {
    return {
      id: gm.id,
      guildId: gm.guildId,
      userId: gm.userId,
      role: gm.role,
      joinedAt: gm.joinedAt,
      contribution: gm.contribution,
      lastActive: gm.lastActive,
    };
  }

  private mapPrismaToGuildMemberWithRelations(gm: any): GuildMemberWithRelations {
    return {
      ...this.mapPrismaToGuildMember(gm),
      guild: gm.guild ? this.mapPrismaToGuild(gm.guild) : (gm.guild as any),
      user: gm.user ? {
        id: gm.user.id,
        discordId: gm.user.discordId,
        username: gm.user.username,
        level: gm.user.level,
        experience: gm.user.experience,
        credits: gm.user.credits,
        energy: gm.user.energy,
        maxEnergy: gm.user.maxEnergy,
        fuel: gm.user.fuel,
        maxFuel: gm.user.maxFuel,
        factionStandings: gm.user.factionStandings,
        createdAt: gm.user.createdAt,
        updatedAt: gm.user.updatedAt,
        lastActive: gm.user.lastActive,
        lastEnergyRegen: gm.user.lastEnergyRegen,
      } : (gm.user as any),
    };
  }
}