import { Quest as QuestEntity, UserQuest } from '../../types/database-types';
import { GAME_CONSTANTS } from '../../utils/constants';
import { logger } from '../../utils/logger';

/**
 * Quest type definitions
 */
export type QuestType = 'EXPLORATION' | 'COMBAT' | 'COLLECTION' | 'CRAFTING' | 'SOCIAL' | 'DAILY' | 'WEEKLY' | 'ACHIEVEMENT';

/**
 * Quest objective types
 */
export type ObjectiveType = 'EXPLORE_SECTORS' | 'DEFEAT_ENEMIES' | 'COLLECT_ITEMS' | 'CRAFT_ITEMS' | 'SPEND_CREDITS' | 'GAIN_EXPERIENCE' | 'COMPLETE_QUESTS';

/**
 * Quest objective definition
 */
export interface QuestObjective {
  type: ObjectiveType;
  target: number;
  current: number;
  description: string;
  itemId?: string; // For collection/crafting objectives
}

/**
 * Quest reward definition
 */
export interface QuestReward {
  type: 'CREDITS' | 'EXPERIENCE' | 'ITEM';
  amount: number;
  itemId?: string;
  itemName?: string;
  itemQuantity?: number;
}

/**
 * Quest progress result
 */
export interface QuestProgress {
  questId: string;
  completed: boolean;
  objectives: QuestObjective[];
  progressPercentage: number;
  rewards?: QuestReward[];
}

/**
 * Domain model for Quest entity with business logic
 * Encapsulates quest objectives, progress tracking, and reward distribution
 */
export class Quest {
  private _data: QuestEntity;

  constructor(data: QuestEntity) {
    this._data = { ...data };
    this.validate();
  }

  // Getters
  get id(): string { return this._data.id; }
  get title(): string { return this._data.title; }
  get description(): string { return this._data.description; }
  get type(): QuestType { return this._data.type as QuestType; }
  get objectives(): QuestObjective[] { return this.parseObjectives(); }
  get rewards(): QuestReward[] { return this.parseRewards(); }
  get timeLimit(): number | null { return this._data.timeLimit; }
  get prerequisites(): any { return this._data.prerequisites; }
  get isActive(): boolean { return this._data.isActive; }
  get createdAt(): Date { return this._data.createdAt; }

  // Computed properties
  get isTimed(): boolean { return this.timeLimit !== null; }
  get totalObjectives(): number { return this.objectives.length; }
  get completedObjectives(): number {
    return this.objectives.filter(obj => obj.current >= obj.target).length;
  }
  get isCompleted(): boolean { return this.completedObjectives === this.totalObjectives; }
  get progressPercentage(): number {
    if (this.totalObjectives === 0) return 100;
    return Math.round((this.completedObjectives / this.totalObjectives) * 100);
  }

  /**
   * Parse objectives from JSON data
   */
  private parseObjectives(): QuestObjective[] {
    try {
      return Array.isArray(this._data.objectives) ? this._data.objectives : [];
    } catch {
      return [];
    }
  }

  /**
   * Parse rewards from JSON data
   */
  private parseRewards(): QuestReward[] {
    try {
      return Array.isArray(this._data.rewards) ? this._data.rewards : [];
    } catch {
      return [];
    }
  }

  /**
   * Update objectives JSON data
   */
  private updateObjectives(objectives: QuestObjective[]): void {
    this._data.objectives = objectives;
  }

  /**
   * Update rewards JSON data
   */
  private updateRewards(rewards: QuestReward[]): void {
    this._data.rewards = rewards;
  }

  /**
   * Check if user can accept this quest
   */
  canAccept(userLevel: number, completedQuestIds: string[]): boolean {
    if (!this.isActive) return false;

    // Check level prerequisites
    if (this.prerequisites?.minLevel && userLevel < this.prerequisites.minLevel) {
      return false;
    }

    // Check quest prerequisites
    if (this.prerequisites?.requiredQuests) {
      const hasRequiredQuests = this.prerequisites.requiredQuests.every(
        (questId: string) => completedQuestIds.includes(questId)
      );
      if (!hasRequiredQuests) return false;
    }

    return true;
  }

  /**
   * Update quest progress for a user
   */
  updateProgress(
    userId: string,
    progressType: ObjectiveType,
    amount: number = 1,
    itemId?: string
  ): QuestProgress {
    const objectives = this.objectives;
    let progressChanged = false;

    // Update relevant objectives
    objectives.forEach(objective => {
      if (objective.type === progressType) {
        // Check item-specific objectives
        if (objective.itemId && itemId && objective.itemId !== itemId) {
          return; // Wrong item type
        }

        const oldProgress = objective.current;
        objective.current = Math.min(objective.current + amount, objective.target);

        if (objective.current > oldProgress) {
          progressChanged = true;
        }
      }
    });

    if (progressChanged) {
      this.updateObjectives(objectives);

      logger.debug(`Quest progress updated: ${this.title}`, {
        questId: this.id,
        userId,
        progressType,
        amount,
        progressPercentage: this.progressPercentage
      });
    }

    return {
      questId: this.id,
      completed: this.isCompleted,
      objectives: [...objectives],
      progressPercentage: this.progressPercentage,
      ...(this.isCompleted && { rewards: this.rewards })
    };
  }

  /**
   * Get quest status for a user
   */
  getStatus(userQuest?: UserQuest): QuestStatus {
    const objectives = this.objectives.map(obj => ({
      ...obj,
      completed: obj.current >= obj.target,
      progressPercentage: Math.min((obj.current / obj.target) * 100, 100)
    }));

    return {
      questId: this.id,
      title: this.title,
      description: this.description,
      type: this.type,
      objectives,
      progressPercentage: this.progressPercentage,
      isCompleted: this.isCompleted,
      isActive: this.isActive,
      timeLimit: this.timeLimit,
      ...(userQuest && {
        userProgress: {
          startedAt: userQuest.startedAt,
          isActive: userQuest.isActive,
          completedAt: userQuest.completedAt
        }
      })
    };
  }

  /**
   * Calculate time remaining for timed quests
   */
  getTimeRemaining(startTime: Date): number | null {
    if (!this.isTimed) return null;

    const elapsed = Date.now() - startTime.getTime();
    const remaining = (this.timeLimit! * 1000) - elapsed;

    return Math.max(0, remaining);
  }

  /**
   * Check if quest has expired
   */
  isExpired(startTime: Date): boolean {
    if (!this.isTimed) return false;

    const timeRemaining = this.getTimeRemaining(startTime);
    return timeRemaining !== null && timeRemaining <= 0;
  }

  /**
   * Generate quest rewards for completion
   */
  generateRewards(userLevel: number): QuestReward[] {
    const baseRewards = this.rewards;

    // Scale rewards based on user level and quest difficulty
    return baseRewards.map(reward => ({
      ...reward,
      amount: Math.floor(reward.amount * (1 + (userLevel - 1) * 0.1)) // 10% bonus per level
    }));
  }

  /**
   * Validate quest data integrity
   */
  private validate(): void {
    if (!this.id || !this.title || !this.description) {
      throw new Error('Quest must have id, title, and description');
    }

    if (!this.objectives || this.objectives.length === 0) {
      throw new Error('Quest must have at least one objective');
    }

    if (!this.rewards || this.rewards.length === 0) {
      throw new Error('Quest must have at least one reward');
    }

    // Validate objectives
    this.objectives.forEach((objective, index) => {
      if (!objective.type || !objective.description) {
        throw new Error(`Objective ${index} must have type and description`);
      }
      if (objective.target <= 0) {
        throw new Error(`Objective ${index} target must be positive`);
      }
      if (objective.current < 0) {
        throw new Error(`Objective ${index} current progress cannot be negative`);
      }
    });

    // Validate rewards
    this.rewards.forEach((reward, index) => {
      if (!reward.type) {
        throw new Error(`Reward ${index} must have a type`);
      }
      if (reward.amount <= 0) {
        throw new Error(`Reward ${index} amount must be positive`);
      }
    });
  }

  /**
   * Get raw data for persistence
   */
  toEntity(): QuestEntity {
    return { ...this._data };
  }

  /**
   * Create Quest from entity data
   */
  static fromEntity(entity: QuestEntity): Quest {
    return new Quest(entity);
  }

  /**
   * Create a new quest
   */
  static create(
    title: string,
    description: string,
    type: QuestType,
    objectives: QuestObjective[],
    rewards: QuestReward[],
    timeLimit?: number,
    prerequisites?: any
  ): Quest {
    if (objectives.length === 0) {
      throw new Error('Quest must have at least one objective');
    }

    if (rewards.length === 0) {
      throw new Error('Quest must have at least one reward');
    }

    const entity: QuestEntity = {
      id: `quest_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      title,
      description,
      type,
      objectives,
      rewards,
      timeLimit: timeLimit || null,
      prerequisites: prerequisites || null,
      isActive: true,
      createdAt: new Date()
    };

    return new Quest(entity);
  }

  /**
   * Generate a random exploration quest
   */
  static generateExplorationQuest(sectorName: string, difficulty: number = 1): Quest {
    const objectives: QuestObjective[] = [
      {
        type: 'EXPLORE_SECTORS',
        target: Math.floor(3 * difficulty),
        current: 0,
        description: `Explore ${Math.floor(3 * difficulty)} sectors`
      }
    ];

    const rewards: QuestReward[] = [
      {
        type: 'CREDITS',
        amount: Math.floor(500 * difficulty)
      },
      {
        type: 'EXPERIENCE',
        amount: Math.floor(100 * difficulty)
      }
    ];

    return Quest.create(
      `Explore ${sectorName}`,
      `Chart the unknown regions around ${sectorName}. Discover new sectors and map the galaxy.`,
      'EXPLORATION',
      objectives,
      rewards,
      3600000 * difficulty // 1 hour per difficulty level
    );
  }

  /**
   * Generate a random combat quest
   */
  static generateCombatQuest(enemyType: string, difficulty: number = 1): Quest {
    const objectives: QuestObjective[] = [
      {
        type: 'DEFEAT_ENEMIES',
        target: Math.floor(5 * difficulty),
        current: 0,
        description: `Defeat ${Math.floor(5 * difficulty)} ${enemyType}s`
      }
    ];

    const rewards: QuestReward[] = [
      {
        type: 'CREDITS',
        amount: Math.floor(300 * difficulty)
      },
      {
        type: 'EXPERIENCE',
        amount: Math.floor(150 * difficulty)
      }
    ];

    return Quest.create(
      `Combat: ${enemyType} Threat`,
      `Eliminate the ${enemyType} threat in the sector. Show your combat prowess.`,
      'COMBAT',
      objectives,
      rewards,
      1800000 * difficulty // 30 minutes per difficulty level
    );
  }

  /**
   * Generate a random collection quest
   */
  static generateCollectionQuest(itemName: string, itemId: string, difficulty: number = 1): Quest {
    const objectives: QuestObjective[] = [
      {
        type: 'COLLECT_ITEMS',
        target: Math.floor(10 * difficulty),
        current: 0,
        description: `Collect ${Math.floor(10 * difficulty)} ${itemName}`,
        itemId
      }
    ];

    const rewards: QuestReward[] = [
      {
        type: 'CREDITS',
        amount: Math.floor(200 * difficulty)
      },
      {
        type: 'EXPERIENCE',
        amount: Math.floor(80 * difficulty)
      }
    ];

    return Quest.create(
      `Collect ${itemName}`,
      `Gather ${itemName} from various sources. These items are needed for important research.`,
      'COLLECTION',
      objectives,
      rewards,
      7200000 * difficulty // 2 hours per difficulty level
    );
  }
}

/**
 * Quest status interface for UI/display purposes
 */
export interface QuestStatus {
  questId: string;
  title: string;
  description: string;
  type: QuestType;
  objectives: Array<QuestObjective & { completed: boolean; progressPercentage: number }>;
  progressPercentage: number;
  isCompleted: boolean;
  isActive: boolean;
  timeLimit: number | null;
  userProgress?: {
    startedAt: Date;
    isActive: boolean;
    completedAt?: Date | null;
  };
}