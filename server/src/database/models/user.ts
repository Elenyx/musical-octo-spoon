import { User as UserEntity, UserWithRelations } from '../../types/database-types';
import { GAME_CONSTANTS, getExperienceForLevel } from '../../utils/constants';
import { logger } from '../../utils/logger';

/**
 * Domain model for User entity with business logic
 * Encapsulates user-related operations and validations
 */
export class User {
  private _data: UserEntity;

  constructor(data: UserEntity) {
    this._data = { ...data };
    this.validate();
  }

  // Getters
  get id(): string { return this._data.id; }
  get discordId(): string { return this._data.discordId; }
  get username(): string { return this._data.username; }
  get level(): number { return this._data.level; }
  get experience(): number { return this._data.experience; }
  get credits(): number { return this._data.credits; }
  get energy(): number { return this._data.energy; }
  get maxEnergy(): number { return this._data.maxEnergy; }
  get fuel(): number { return this._data.fuel; }
  get maxFuel(): number { return this._data.maxFuel; }
  get createdAt(): Date { return this._data.createdAt; }
  get updatedAt(): Date { return this._data.updatedAt; }
  get lastActive(): Date { return this._data.lastActive; }

  // Computed properties
  get experienceToNextLevel(): number {
    return getExperienceForLevel(this.level + 1);
  }

  get experienceProgress(): number {
    const currentLevelExp = getExperienceForLevel(this.level);
    const nextLevelExp = this.experienceToNextLevel;
    return (this.experience - currentLevelExp) / (nextLevelExp - currentLevelExp);
  }

  get isMaxLevel(): boolean {
    return this.level >= GAME_CONSTANTS.MAX_LEVEL;
  }

  get energyPercentage(): number {
    return Math.round((this.energy / this.maxEnergy) * 100);
  }

  get fuelPercentage(): number {
    return Math.round((this.fuel / this.maxFuel) * 100);
  }

  // Business logic methods

  /**
   * Add experience and handle level ups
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

    logger.info(`User ${this.username} gained ${amount} XP. Total: ${this.experience}`, {
      userId: this.id,
      amount,
      newLevel: this.level
    });

    return { leveledUp, ...(newLevel && { newLevel }) };
  }

  /**
   * Level up the user
   */
  private levelUp(): void {
    if (this.isMaxLevel) return;

    this._data.level += 1;

    // Increase max energy based on level (5 energy per level)
    const energyBonus = 5;
    this._data.maxEnergy += energyBonus;
    this._data.energy = Math.min(this._data.energy + energyBonus, this._data.maxEnergy);

    // Increase max fuel based on level (3 fuel per level)
    const fuelBonus = 3;
    this._data.maxFuel += fuelBonus;
    this._data.fuel = Math.min(this._data.fuel + fuelBonus, this._data.maxFuel);

    logger.info(`User ${this.username} leveled up to ${this.level}`, {
      userId: this.id,
      newMaxEnergy: this.maxEnergy,
      newMaxFuel: this.maxFuel
    });
  }

  /**
   * Consume energy for an action
   */
  consumeEnergy(amount: number): boolean {
    if (amount <= 0) {
      throw new Error('Energy consumption amount must be positive');
    }

    if (this.energy < amount) {
      return false; // Not enough energy
    }

    this._data.energy -= amount;
    this._data.updatedAt = new Date();

    logger.debug(`User ${this.username} consumed ${amount} energy. Remaining: ${this.energy}`, {
      userId: this.id,
      amount
    });

    return true;
  }

  /**
   * Restore energy (regeneration or rest)
   */
  restoreEnergy(amount: number): void {
    if (amount <= 0) {
      throw new Error('Energy restoration amount must be positive');
    }

    this._data.energy = Math.min(this.energy + amount, this.maxEnergy);
    this._data.updatedAt = new Date();

    logger.debug(`User ${this.username} restored ${amount} energy. Current: ${this.energy}/${this.maxEnergy}`, {
      userId: this.id,
      amount
    });
  }

  /**
   * Consume fuel for travel
   */
  consumeFuel(amount: number): boolean {
    if (amount <= 0) {
      throw new Error('Fuel consumption amount must be positive');
    }

    if (this.fuel < amount) {
      return false; // Not enough fuel
    }

    this._data.fuel -= amount;
    this._data.updatedAt = new Date();

    logger.debug(`User ${this.username} consumed ${amount} fuel. Remaining: ${this.fuel}`, {
      userId: this.id,
      amount
    });

    return true;
  }

  /**
   * Refuel the user's ship
   */
  refuel(amount: number): void {
    if (amount <= 0) {
      throw new Error('Refuel amount must be positive');
    }

    this._data.fuel = Math.min(this.fuel + amount, this.maxFuel);
    this._data.updatedAt = new Date();

    logger.debug(`User ${this.username} refueled ${amount}. Current: ${this.fuel}/${this.maxFuel}`, {
      userId: this.id,
      amount
    });
  }

  /**
   * Add credits to user's balance
   */
  addCredits(amount: number): void {
    if (amount <= 0) {
      throw new Error('Credit amount must be positive');
    }

    this._data.credits += amount;
    this._data.updatedAt = new Date();

    logger.debug(`User ${this.username} gained ${amount} credits. Balance: ${this.credits}`, {
      userId: this.id,
      amount
    });
  }

  /**
   * Remove credits from user's balance
   */
  removeCredits(amount: number): boolean {
    if (amount <= 0) {
      throw new Error('Credit amount must be positive');
    }

    if (this.credits < amount) {
      return false; // Insufficient funds
    }

    this._data.credits -= amount;
    this._data.updatedAt = new Date();

    logger.debug(`User ${this.username} spent ${amount} credits. Balance: ${this.credits}`, {
      userId: this.id,
      amount
    });

    return true;
  }

  /**
   * Update last active timestamp
   */
  updateLastActive(): void {
    this._data.lastActive = new Date();
    this._data.updatedAt = new Date();
  }

  /**
   * Check if user can perform an action based on energy/fuel
   */
  canPerformAction(actionType: 'exploration' | 'combat' | 'mining' | 'crafting'): boolean {
    const costs = GAME_CONSTANTS.ENERGY_COSTS;
    const requiredEnergy = costs[actionType.toUpperCase() as keyof typeof costs] || 0;

    return this.energy >= requiredEnergy;
  }

  /**
   * Get user's current status summary
   */
  getStatus(): UserStatus {
    return {
      level: this.level,
      experience: this.experience,
      experienceToNext: this.experienceToNextLevel,
      experienceProgress: this.experienceProgress,
      credits: this.credits,
      energy: this.energy,
      maxEnergy: this.maxEnergy,
      energyPercentage: this.energyPercentage,
      fuel: this.fuel,
      maxFuel: this.maxFuel,
      fuelPercentage: this.fuelPercentage,
      isMaxLevel: this.isMaxLevel,
      lastActive: this.lastActive
    };
  }

  /**
   * Validate user data integrity
   */
  private validate(): void {
    if (!this.id || !this.discordId || !this.username) {
      throw new Error('User must have id, discordId, and username');
    }

    if (this.level < 1 || this.level > GAME_CONSTANTS.MAX_LEVEL) {
      throw new Error(`User level must be between 1 and ${GAME_CONSTANTS.MAX_LEVEL}`);
    }

    if (this.experience < 0) {
      throw new Error('Experience cannot be negative');
    }

    if (this.credits < 0) {
      throw new Error('Credits cannot be negative');
    }

    if (this.energy < 0 || this.energy > this.maxEnergy) {
      throw new Error('Energy must be between 0 and maxEnergy');
    }

    if (this.fuel < 0 || this.fuel > this.maxFuel) {
      throw new Error('Fuel must be between 0 and maxFuel');
    }
  }

  /**
   * Get raw data for persistence
   */
  toEntity(): UserEntity {
    return { ...this._data };
  }

  /**
   * Create User from entity data
   */
  static fromEntity(entity: UserEntity): User {
    return new User(entity);
  }

  /**
   * Create User from relations data
   */
  static fromRelations(entity: UserWithRelations): UserWithRelationsModel {
    return new UserWithRelationsModel(entity);
  }
}

/**
 * Extended User model with relations
 */
export class UserWithRelationsModel extends User {
  private _relations: UserWithRelations;

  constructor(data: UserWithRelations) {
    super(data);
    this._relations = data;
  }

  get ships() { return this._relations.ships; }
  get inventory() { return this._relations.inventory; }
  get quests() { return this._relations.quests; }
  get achievements() { return this._relations.achievements; }
  get marketListings() { return this._relations.marketListings; }
  get guildMember() { return this._relations.guildMember; }
  get ledGuilds() { return this._relations.ledGuilds; }
  get activityLogs() { return this._relations.activityLogs; }

  /**
   * Get user's active ship (first ship or most recently used)
   */
  getActiveShip() {
    return this.ships.length > 0 ? this.ships[0] : null;
  }

  /**
   * Check if user is in a guild
   */
  get isInGuild(): boolean {
    return this.guildMember !== null;
  }

  /**
   * Get user's guild if they are a member
   */
  get currentGuild() {
    return this.guildMember?.guild || null;
  }

  /**
   * Get user's role in their guild
   */
  get guildRole() {
    return this.guildMember?.role || null;
  }
}

/**
 * User status interface for UI/display purposes
 */
export interface UserStatus {
  level: number;
  experience: number;
  experienceToNext: number;
  experienceProgress: number;
  credits: number;
  energy: number;
  maxEnergy: number;
  energyPercentage: number;
  fuel: number;
  maxFuel: number;
  fuelPercentage: number;
  isMaxLevel: boolean;
  lastActive: Date;
}