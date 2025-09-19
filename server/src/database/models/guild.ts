import { Guild as GuildEntity, GuildMember, User, GuildWithMembers } from '../../types/database-types';
import { GAME_CONSTANTS } from '../../utils/constants';
import { logger } from '../../utils/logger';

/**
 * Guild role definitions
 */
export type GuildRole = 'LEADER' | 'OFFICER' | 'MEMBER' | 'RECRUIT';

/**
 * Guild permission levels
 */
export enum GuildPermission {
  MANAGE_MEMBERS = 'manage_members',
  MANAGE_TREASURY = 'manage_treasury',
  MANAGE_SETTINGS = 'manage_settings',
  INVITE_MEMBERS = 'invite_members',
  KICK_MEMBERS = 'kick_members'
}

/**
 * Guild statistics
 */
export interface GuildStats {
  level: number;
  experience: number;
  memberCount: number;
  maxMembers: number;
  treasury: number;
  reputation: number;
  averageMemberLevel: number;
  totalMemberExperience: number;
}

/**
 * Guild treasury transaction
 */
export interface TreasuryTransaction {
  type: 'deposit' | 'withdrawal' | 'expense' | 'reward';
  amount: number;
  description: string;
  performedBy: string;
  timestamp: Date;
}

/**
 * Domain model for Guild entity with business logic
 * Encapsulates guild management, member operations, and treasury logic
 */
export class Guild {
  private _data: GuildEntity;
  private _members: GuildMember[] = [];

  // Role hierarchy for permissions
  private static readonly ROLE_HIERARCHY: Record<GuildRole, number> = {
    RECRUIT: 1,
    MEMBER: 2,
    OFFICER: 3,
    LEADER: 4
  };

  // Permission requirements by role
  private static readonly ROLE_PERMISSIONS: Record<GuildRole, GuildPermission[]> = {
    RECRUIT: [],
    MEMBER: [GuildPermission.INVITE_MEMBERS],
    OFFICER: [
      GuildPermission.INVITE_MEMBERS,
      GuildPermission.KICK_MEMBERS,
      GuildPermission.MANAGE_TREASURY
    ],
    LEADER: [
      GuildPermission.INVITE_MEMBERS,
      GuildPermission.KICK_MEMBERS,
      GuildPermission.MANAGE_TREASURY,
      GuildPermission.MANAGE_MEMBERS,
      GuildPermission.MANAGE_SETTINGS
    ]
  };

  constructor(data: GuildEntity, members: GuildMember[] = []) {
    this._data = { ...data };
    this._members = [...members];
    this.validate();
  }

  // Getters
  get id(): string { return this._data.id; }
  get name(): string { return this._data.name; }
  get description(): string | null { return this._data.description; }
  get leaderId(): string { return this._data.leaderId; }
  get memberCount(): number { return this._data.memberCount; }
  get maxMembers(): number { return this._data.maxMembers; }
  get level(): number { return this._data.level; }
  get experience(): number { return this._data.experience; }
  get treasury(): number { return this._data.treasury; }
  get reputation(): number { return this._data.reputation; }
  get createdAt(): Date { return this._data.createdAt; }
  get members(): GuildMember[] { return [...this._members]; }

  // Computed properties
  get experienceToNextLevel(): number {
    return this.calculateExperienceForLevel(this.level + 1);
  }

  get experienceProgress(): number {
    const currentLevelExp = this.calculateExperienceForLevel(this.level);
    const nextLevelExp = this.experienceToNextLevel;
    return (this.experience - currentLevelExp) / (nextLevelExp - currentLevelExp);
  }

  get isMaxLevel(): boolean {
    return this.level >= GAME_CONSTANTS.MAX_LEVEL;
  }

  get availableMemberSlots(): number {
    return this.maxMembers - this.memberCount;
  }

  get canAcceptMembers(): boolean {
    return this.availableMemberSlots > 0;
  }

  get leader(): GuildMember | null {
    return this._members.find(m => m.userId === this.leaderId) || null;
  }

  get officers(): GuildMember[] {
    return this._members.filter(m => m.role === 'OFFICER');
  }

  get onlineMembers(): GuildMember[] {
    const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);
    return this._members.filter(m => m.lastActive > oneHourAgo);
  }

  /**
   * Add experience to guild and handle level ups
   */
  addExperience(amount: number): { leveledUp: boolean; newLevel?: number } {
    if (amount <= 0) {
      throw new Error('Experience amount must be positive');
    }

    this._data.experience += amount;
    let leveledUp = false;
    let newLevel: number | undefined;

    // Check for level ups
    while (!this.isMaxLevel && this.experience >= this.experienceToNextLevel) {
      this.levelUp();
      leveledUp = true;
      newLevel = this.level;
    }

    logger.info(`Guild ${this.name} gained ${amount} XP. Total: ${this.experience}`, {
      guildId: this.id,
      amount,
      newLevel: this.level
    });

    return { leveledUp, ...(newLevel && { newLevel }) };
  }

  /**
   * Level up the guild
   */
  private levelUp(): void {
    if (this.isMaxLevel) return;

    this._data.level += 1;

    // Increase max members on level up
    const memberBonus = 2; // 2 additional members per level
    this._data.maxMembers += memberBonus;

    logger.info(`Guild ${this.name} leveled up to ${this.level}`, {
      guildId: this.id,
      newMaxMembers: this.maxMembers
    });
  }

  /**
   * Calculate experience required for a specific guild level
   */
  private calculateExperienceForLevel(level: number): number {
    // Guilds require more XP than individuals: base * (multiplier ^ (level - 1)) * 10
    return Math.floor(GAME_CONSTANTS.EXPERIENCE_BASE *
      Math.pow(GAME_CONSTANTS.EXPERIENCE_MULTIPLIER, level - 1) * 10);
  }

  /**
   * Add member to guild
   */
  addMember(userId: string, role: GuildRole = 'RECRUIT'): GuildMember {
    if (!this.canAcceptMembers) {
      throw new Error('Guild is at maximum capacity');
    }

    if (this.isMember(userId)) {
      throw new Error('User is already a member of this guild');
    }

    const member: GuildMember = {
      id: `guild_member_${this.id}_${userId}`,
      guildId: this.id,
      userId,
      role,
      joinedAt: new Date(),
      contribution: 0,
      lastActive: new Date()
    };

    this._members.push(member);
    this._data.memberCount += 1;

    logger.info(`User ${userId} joined guild ${this.name} as ${role}`, {
      guildId: this.id,
      userId,
      role
    });

    return member;
  }

  /**
   * Remove member from guild
   */
  removeMember(userId: string): void {
    const memberIndex = this._members.findIndex(m => m.userId === userId);

    if (memberIndex === -1) {
      throw new Error('User is not a member of this guild');
    }

    const member = this._members[memberIndex];
    if (!member) {
      throw new Error('Member not found');
    }

    // Cannot remove leader without transferring leadership
    if (member.userId === this.leaderId) {
      throw new Error('Cannot remove guild leader. Transfer leadership first.');
    }

    this._members.splice(memberIndex, 1);
    this._data.memberCount -= 1;

    logger.info(`User ${userId} left guild ${this.name}`, {
      guildId: this.id,
      userId
    });
  }

  /**
   * Update member role
   */
  updateMemberRole(userId: string, newRole: GuildRole, performedBy: string): void {
    const member = this._members.find(m => m.userId === userId);

    if (!member) {
      throw new Error('User is not a member of this guild');
    }

    // Check permissions
    if (!this.hasPermission(performedBy, GuildPermission.MANAGE_MEMBERS)) {
      throw new Error('Insufficient permissions to manage member roles');
    }

    // Cannot change leader role through this method
    if (member.userId === this.leaderId) {
      throw new Error('Cannot change leader role. Use transferLeadership instead.');
    }

    // Cannot promote above performer's role (except for leader)
    const performerRole = this.getMemberRole(performedBy);
    if (performerRole !== 'LEADER' && Guild.ROLE_HIERARCHY[newRole] >= Guild.ROLE_HIERARCHY[performerRole]) {
      throw new Error('Cannot promote member to or above your own role level');
    }

    member.role = newRole;

    logger.info(`User ${userId} role changed to ${newRole} in guild ${this.name}`, {
      guildId: this.id,
      userId,
      newRole,
      performedBy
    });
  }

  /**
   * Transfer guild leadership
   */
  transferLeadership(newLeaderId: string, currentLeaderId: string): void {
    if (currentLeaderId !== this.leaderId) {
      throw new Error('Only the current leader can transfer leadership');
    }

    if (!this.isMember(newLeaderId)) {
      throw new Error('New leader must be a member of the guild');
    }

    // Update old leader to officer
    const oldLeader = this._members.find(m => m.userId === this.leaderId);
    if (oldLeader) {
      oldLeader.role = 'OFFICER';
    }

    // Update new leader
    const newLeader = this._members.find(m => m.userId === newLeaderId);
    if (newLeader) {
      newLeader.role = 'LEADER';
    }

    this._data.leaderId = newLeaderId;

    logger.info(`Guild ${this.name} leadership transferred to ${newLeaderId}`, {
      guildId: this.id,
      oldLeader: currentLeaderId,
      newLeader: newLeaderId
    });
  }

  /**
   * Add to guild treasury
   */
  addToTreasury(amount: number, userId: string): void {
    if (amount <= 0) {
      throw new Error('Treasury deposit amount must be positive');
    }

    this._data.treasury += amount;

    // Add contribution to member
    const member = this._members.find(m => m.userId === userId);
    if (member) {
      member.contribution += amount;
    }

    logger.info(`User ${userId} added ${amount} credits to guild ${this.name} treasury`, {
      guildId: this.id,
      userId,
      amount,
      newBalance: this.treasury
    });
  }

  /**
   * Remove from guild treasury
   */
  removeFromTreasury(amount: number, userId: string, reason: string): void {
    if (amount <= 0) {
      throw new Error('Treasury withdrawal amount must be positive');
    }

    if (!this.hasPermission(userId, GuildPermission.MANAGE_TREASURY)) {
      throw new Error('Insufficient permissions to manage treasury');
    }

    if (this.treasury < amount) {
      throw new Error('Insufficient guild treasury funds');
    }

    this._data.treasury -= amount;

    logger.info(`User ${userId} withdrew ${amount} credits from guild ${this.name} treasury: ${reason}`, {
      guildId: this.id,
      userId,
      amount,
      reason,
      newBalance: this.treasury
    });
  }

  /**
   * Update member activity
   */
  updateMemberActivity(userId: string): void {
    const member = this._members.find(m => m.userId === userId);
    if (member) {
      member.lastActive = new Date();
    }
  }

  /**
   * Check if user is a member
   */
  isMember(userId: string): boolean {
    return this._members.some(m => m.userId === userId);
  }

  /**
   * Get member role
   */
  getMemberRole(userId: string): GuildRole {
    const member = this._members.find(m => m.userId === userId);
    return (member?.role as GuildRole) || 'RECRUIT';
  }

  /**
   * Check if user has permission
   */
  hasPermission(userId: string, permission: GuildPermission): boolean {
    const role = this.getMemberRole(userId);
    return Guild.ROLE_PERMISSIONS[role].includes(permission);
  }

  /**
   * Get guild statistics
   */
  getStats(memberDetails?: User[]): GuildStats {
    const totalExperience = memberDetails?.reduce((sum, user) => sum + user.experience, 0) || 0;
    const averageMemberLevel = memberDetails ?
      memberDetails.reduce((sum, user) => sum + user.level, 0) / memberDetails.length : 0;

    return {
      level: this.level,
      experience: this.experience,
      memberCount: this.memberCount,
      maxMembers: this.maxMembers,
      treasury: this.treasury,
      reputation: this.reputation,
      averageMemberLevel,
      totalMemberExperience: totalExperience
    };
  }

  /**
   * Get guild information for display
   */
  getInfo(): GuildInfo {
    return {
      id: this.id,
      name: this.name,
      description: this.description,
      leaderId: this.leaderId,
      memberCount: this.memberCount,
      maxMembers: this.maxMembers,
      level: this.level,
      experience: this.experience,
      experienceToNext: this.experienceToNextLevel,
      experienceProgress: this.experienceProgress,
      treasury: this.treasury,
      reputation: this.reputation,
      createdAt: this.createdAt,
      canAcceptMembers: this.canAcceptMembers,
      availableSlots: this.availableMemberSlots,
      isMaxLevel: this.isMaxLevel
    };
  }

  /**
   * Validate guild data integrity
   */
  private validate(): void {
    if (!this.id || !this.name || !this.leaderId) {
      throw new Error('Guild must have id, name, and leaderId');
    }

    if (this.level < 1 || this.level > GAME_CONSTANTS.MAX_LEVEL) {
      throw new Error(`Guild level must be between 1 and ${GAME_CONSTANTS.MAX_LEVEL}`);
    }

    if (this.memberCount < 1) {
      throw new Error('Guild must have at least one member (the leader)');
    }

    if (this.maxMembers < this.memberCount) {
      throw new Error('Max members cannot be less than current member count');
    }

    if (this.treasury < 0) {
      throw new Error('Treasury cannot be negative');
    }

    if (this.reputation < -1000 || this.reputation > 1000) {
      throw new Error('Reputation must be between -1000 and 1000');
    }
  }

  /**
   * Get raw data for persistence
   */
  toEntity(): GuildEntity {
    return { ...this._data };
  }

  /**
   * Get members for persistence
   */
  getMemberEntities(): GuildMember[] {
    return [...this._members];
  }

  /**
   * Create Guild from entity data
   */
  static fromEntity(entity: GuildEntity, members: GuildMember[] = []): Guild {
    return new Guild(entity, members);
  }

  /**
   * Create Guild from relations data
   */
  static fromRelations(entity: GuildWithMembers): Guild {
    return new Guild(entity, entity.members);
  }

  /**
   * Create a new guild
   */
  static create(name: string, description: string | null, leaderId: string): Guild {
    if (name.length < 3 || name.length > 50) {
      throw new Error('Guild name must be between 3 and 50 characters');
    }

    if (description && description.length > 500) {
      throw new Error('Guild description cannot exceed 500 characters');
    }

    const entity: GuildEntity = {
      id: `guild_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      name,
      description,
      leaderId,
      memberCount: 1,
      maxMembers: GAME_CONSTANTS.MAX_GUILD_MEMBERS,
      level: 1,
      experience: 0,
      treasury: 0,
      reputation: 0,
      createdAt: new Date()
    };

    // Create leader member
    const leaderMember: GuildMember = {
      id: `guild_member_${entity.id}_${leaderId}`,
      guildId: entity.id,
      userId: leaderId,
      role: 'LEADER',
      joinedAt: new Date(),
      contribution: 0,
      lastActive: new Date()
    };

    return new Guild(entity, [leaderMember]);
  }

  /**
   * Check if role has permission
   */
  static roleHasPermission(role: GuildRole, permission: GuildPermission): boolean {
    return Guild.ROLE_PERMISSIONS[role].includes(permission);
  }

  /**
   * Get role hierarchy level
   */
  static getRoleLevel(role: GuildRole): number {
    return Guild.ROLE_HIERARCHY[role];
  }
}

/**
 * Guild information interface for UI/display purposes
 */
export interface GuildInfo {
  id: string;
  name: string;
  description: string | null;
  leaderId: string;
  memberCount: number;
  maxMembers: number;
  level: number;
  experience: number;
  experienceToNext: number;
  experienceProgress: number;
  treasury: number;
  reputation: number;
  createdAt: Date;
  canAcceptMembers: boolean;
  availableSlots: number;
  isMaxLevel: boolean;
}