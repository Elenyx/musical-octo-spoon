import { Achievement as AchievementEntity, UserAchievement } from '../../types/database-types';
import { GAME_CONSTANTS } from '../../utils/constants';
import { logger } from '../../utils/logger';

/**
 * Achievement category definitions
 */
export type AchievementCategory = 'EXPLORATION' | 'COMBAT' | 'ECONOMY' | 'CRAFTING' | 'SOCIAL' | 'COLLECTION' | 'SPECIAL';

/**
 * Achievement requirement types
 */
export type RequirementType = 'EXPLORE_SECTORS' | 'DEFEAT_ENEMIES' | 'EARN_CREDITS' | 'CRAFT_ITEMS' | 'GAIN_LEVEL' | 'COMPLETE_QUESTS' | 'SPEND_TIME';

/**
 * Achievement requirement definition
 */
export interface AchievementRequirement {
  type: RequirementType;
  target: number;
  current: number;
  description: string;
}

/**
 * Achievement reward definition
 */
export interface AchievementReward {
  type: 'CREDITS' | 'EXPERIENCE' | 'TITLE' | 'ITEM';
  amount?: number;
  title?: string;
  itemId?: string;
  itemName?: string;
  itemQuantity?: number;
}

/**
 * Achievement progress result
 */
export interface AchievementProgress {
  achievementId: string;
  unlocked: boolean;
  progress: number;
  requirements: AchievementRequirement[];
  rewards?: AchievementReward[];
}

/**
 * Domain model for Achievement entity with business logic
 * Encapsulates achievement unlocking, progress tracking, and reward distribution
 */
export class Achievement {
  private _data: AchievementEntity;

  constructor(data: AchievementEntity) {
    this._data = { ...data };
    this.validate();
  }

  // Getters
  get id(): string { return this._data.id; }
  get name(): string { return this._data.name; }
  get description(): string { return this._data.description; }
  get category(): AchievementCategory { return this._data.category as AchievementCategory; }
  get icon(): string { return this._data.icon; }
  get requirements(): AchievementRequirement[] { return this.parseRequirements(); }
  get rewards(): AchievementReward[] { return this.parseRewards(); }
  get isHidden(): boolean { return this._data.isHidden; }
  get createdAt(): Date { return this._data.createdAt; }

  // Computed properties
  get totalRequirements(): number { return this.requirements.length; }
  get completedRequirements(): number {
    return this.requirements.filter(req => req.current >= req.target).length;
  }
  get isCompleted(): boolean { return this.completedRequirements === this.totalRequirements; }
  get progressPercentage(): number {
    if (this.totalRequirements === 0) return 100;
    return Math.round((this.completedRequirements / this.totalRequirements) * 100);
  }

  /**
   * Parse requirements from JSON data
   */
  private parseRequirements(): AchievementRequirement[] {
    try {
      return Array.isArray(this._data.requirements) ? this._data.requirements : [];
    } catch {
      return [];
    }
  }

  /**
   * Parse rewards from JSON data
   */
  private parseRewards(): AchievementReward[] {
    try {
      return Array.isArray(this._data.rewards) ? this._data.rewards : [];
    } catch {
      return [];
    }
  }

  /**
   * Update requirements JSON data
   */
  private updateRequirements(requirements: AchievementRequirement[]): void {
    this._data.requirements = requirements;
  }

  /**
   * Update rewards JSON data
   */
  private updateRewards(rewards: AchievementReward[]): void {
    this._data.rewards = rewards;
  }

  /**
   * Update achievement progress
   */
  updateProgress(
    userId: string,
    progressType: RequirementType,
    amount: number = 1
  ): AchievementProgress {
    const requirements = this.requirements;
    let progressChanged = false;

    // Update relevant requirements
    requirements.forEach(requirement => {
      if (requirement.type === progressType) {
        const oldProgress = requirement.current;
        requirement.current = Math.min(requirement.current + amount, requirement.target);

        if (requirement.current > oldProgress) {
          progressChanged = true;
        }
      }
    });

    if (progressChanged) {
      this.updateRequirements(requirements);

      logger.debug(`Achievement progress updated: ${this.name}`, {
        achievementId: this.id,
        userId,
        progressType,
        amount,
        progressPercentage: this.progressPercentage
      });
    }

    return {
      achievementId: this.id,
      unlocked: this.isCompleted,
      progress: this.progressPercentage,
      requirements: [...requirements],
      ...(this.isCompleted && { rewards: this.rewards })
    };
  }

  /**
   * Check if achievement can be displayed to user
   */
  canDisplay(userProgress?: number): boolean {
    if (!this.isHidden) return true;

    // Hidden achievements are revealed when 50% complete
    return userProgress !== undefined && userProgress >= 50;
  }

  /**
   * Get achievement status for a user
   */
  getStatus(userAchievement?: UserAchievement): AchievementStatus {
    const requirements = this.requirements.map(req => ({
      ...req,
      completed: req.current >= req.target,
      progressPercentage: Math.min((req.current / req.target) * 100, 100)
    }));

    return {
      achievementId: this.id,
      name: this.name,
      description: this.description,
      category: this.category,
      icon: this.icon,
      requirements,
      progressPercentage: this.progressPercentage,
      isCompleted: this.isCompleted,
      isHidden: this.isHidden,
      canDisplay: this.canDisplay(userAchievement?.progress),
      ...(userAchievement && {
        userProgress: {
          unlockedAt: userAchievement.unlockedAt,
          progress: userAchievement.progress
        }
      })
    };
  }

  /**
   * Generate achievement rewards
   */
  generateRewards(): AchievementReward[] {
    return [...this.rewards];
  }

  /**
   * Validate achievement data integrity
   */
  private validate(): void {
    if (!this.id || !this.name || !this.description || !this.icon) {
      throw new Error('Achievement must have id, name, description, and icon');
    }

    if (!this.requirements || this.requirements.length === 0) {
      throw new Error('Achievement must have at least one requirement');
    }

    if (!this.rewards || this.rewards.length === 0) {
      throw new Error('Achievement must have at least one reward');
    }

    // Validate requirements
    this.requirements.forEach((requirement, index) => {
      if (!requirement.type || !requirement.description) {
        throw new Error(`Requirement ${index} must have type and description`);
      }
      if (requirement.target <= 0) {
        throw new Error(`Requirement ${index} target must be positive`);
      }
      if (requirement.current < 0) {
        throw new Error(`Requirement ${index} current progress cannot be negative`);
      }
    });

    // Validate rewards
    this.rewards.forEach((reward, index) => {
      if (!reward.type) {
        throw new Error(`Reward ${index} must have a type`);
      }
      if (reward.amount !== undefined && reward.amount <= 0) {
        throw new Error(`Reward ${index} amount must be positive`);
      }
    });
  }

  /**
   * Get raw data for persistence
   */
  toEntity(): AchievementEntity {
    return { ...this._data };
  }

  /**
   * Create Achievement from entity data
   */
  static fromEntity(entity: AchievementEntity): Achievement {
    return new Achievement(entity);
  }

  /**
   * Create a new achievement
   */
  static create(
    name: string,
    description: string,
    category: AchievementCategory,
    icon: string,
    requirements: AchievementRequirement[],
    rewards: AchievementReward[],
    isHidden: boolean = false
  ): Achievement {
    if (requirements.length === 0) {
      throw new Error('Achievement must have at least one requirement');
    }

    if (rewards.length === 0) {
      throw new Error('Achievement must have at least one reward');
    }

    const entity: AchievementEntity = {
      id: `achievement_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      name,
      description,
      category,
      icon,
      requirements,
      rewards,
      isHidden,
      createdAt: new Date()
    };

    return new Achievement(entity);
  }

  /**
   * Generate standard exploration achievements
   */
  static generateExplorationAchievements(): Achievement[] {
    return [
      Achievement.create(
        'First Steps',
        'Explore your first sector',
        'EXPLORATION',
        '🗺️',
        [{ type: 'EXPLORE_SECTORS', target: 1, current: 0, description: 'Explore 1 sector' }],
        [{ type: 'CREDITS', amount: 100 }, { type: 'EXPERIENCE', amount: 50 }]
      ),
      Achievement.create(
        'Pathfinder',
        'Explore 10 different sectors',
        'EXPLORATION',
        '🧭',
        [{ type: 'EXPLORE_SECTORS', target: 10, current: 0, description: 'Explore 10 sectors' }],
        [{ type: 'CREDITS', amount: 500 }, { type: 'EXPERIENCE', amount: 200 }]
      ),
      Achievement.create(
        'Galactic Explorer',
        'Explore 100 different sectors',
        'EXPLORATION',
        '🌌',
        [{ type: 'EXPLORE_SECTORS', target: 100, current: 0, description: 'Explore 100 sectors' }],
        [{ type: 'CREDITS', amount: 5000 }, { type: 'EXPERIENCE', amount: 1000 }]
      )
    ];
  }

  /**
   * Generate standard combat achievements
   */
  static generateCombatAchievements(): Achievement[] {
    return [
      Achievement.create(
        'First Blood',
        'Defeat your first enemy',
        'COMBAT',
        '⚔️',
        [{ type: 'DEFEAT_ENEMIES', target: 1, current: 0, description: 'Defeat 1 enemy' }],
        [{ type: 'CREDITS', amount: 150 }, { type: 'EXPERIENCE', amount: 75 }]
      ),
      Achievement.create(
        'Warrior',
        'Defeat 50 enemies',
        'COMBAT',
        '🛡️',
        [{ type: 'DEFEAT_ENEMIES', target: 50, current: 0, description: 'Defeat 50 enemies' }],
        [{ type: 'CREDITS', amount: 1000 }, { type: 'EXPERIENCE', amount: 500 }]
      ),
      Achievement.create(
        'Legendary Fighter',
        'Defeat 500 enemies',
        'COMBAT',
        '👑',
        [{ type: 'DEFEAT_ENEMIES', target: 500, current: 0, description: 'Defeat 500 enemies' }],
        [{ type: 'CREDITS', amount: 10000 }, { type: 'EXPERIENCE', amount: 2500 }]
      )
    ];
  }

  /**
   * Generate standard economy achievements
   */
  static generateEconomyAchievements(): Achievement[] {
    return [
      Achievement.create(
        'First Sale',
        'Sell your first item on the market',
        'ECONOMY',
        '💰',
        [{ type: 'EARN_CREDITS', target: 1, current: 0, description: 'Earn credits from sales' }],
        [{ type: 'CREDITS', amount: 200 }]
      ),
      Achievement.create(
        'Merchant',
        'Earn 10,000 credits total',
        'ECONOMY',
        '🏪',
        [{ type: 'EARN_CREDITS', target: 10000, current: 0, description: 'Earn 10,000 credits' }],
        [{ type: 'CREDITS', amount: 2000 }, { type: 'TITLE', title: 'Merchant' }]
      ),
      Achievement.create(
        'Tycoon',
        'Earn 100,000 credits total',
        'ECONOMY',
        '💎',
        [{ type: 'EARN_CREDITS', target: 100000, current: 0, description: 'Earn 100,000 credits' }],
        [{ type: 'CREDITS', amount: 10000 }, { type: 'TITLE', title: 'Galactic Tycoon' }]
      )
    ];
  }

  /**
   * Generate level-based achievements
   */
  static generateLevelAchievements(): Achievement[] {
    return [
      Achievement.create(
        'Apprentice',
        'Reach level 10',
        'SPECIAL',
        '⭐',
        [{ type: 'GAIN_LEVEL', target: 10, current: 0, description: 'Reach level 10' }],
        [{ type: 'CREDITS', amount: 1000 }, { type: 'EXPERIENCE', amount: 500 }]
      ),
      Achievement.create(
        'Journeyman',
        'Reach level 25',
        'SPECIAL',
        '🌟',
        [{ type: 'GAIN_LEVEL', target: 25, current: 0, description: 'Reach level 25' }],
        [{ type: 'CREDITS', amount: 2500 }, { type: 'EXPERIENCE', amount: 1000 }]
      ),
      Achievement.create(
        'Master',
        'Reach level 50',
        'SPECIAL',
        '👑',
        [{ type: 'GAIN_LEVEL', target: 50, current: 0, description: 'Reach level 50' }],
        [{ type: 'CREDITS', amount: 10000 }, { type: 'EXPERIENCE', amount: 2500 }]
      ),
      Achievement.create(
        'Legend',
        'Reach the maximum level',
        'SPECIAL',
        '🏆',
        [{ type: 'GAIN_LEVEL', target: GAME_CONSTANTS.MAX_LEVEL, current: 0, description: `Reach level ${GAME_CONSTANTS.MAX_LEVEL}` }],
        [{ type: 'CREDITS', amount: 50000 }, { type: 'TITLE', title: 'Legendary Captain' }],
        true // Hidden achievement
      )
    ];
  }
}

/**
 * Achievement status interface for UI/display purposes
 */
export interface AchievementStatus {
  achievementId: string;
  name: string;
  description: string;
  category: AchievementCategory;
  icon: string;
  requirements: Array<AchievementRequirement & { completed: boolean; progressPercentage: number }>;
  progressPercentage: number;
  isCompleted: boolean;
  isHidden: boolean;
  canDisplay: boolean;
  userProgress?: {
    unlockedAt: Date;
    progress: number;
  };
}