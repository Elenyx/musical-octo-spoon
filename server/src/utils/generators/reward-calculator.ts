// Reward balancing and calculation system
// Determines appropriate rewards based on risk, difficulty, and player level

export interface RewardCalculation {
  baseReward: number;
  riskMultiplier: number;
  difficultyMultiplier: number;
  finalReward: number;
  bonusRewards: string[];
}

export interface ExperienceReward {
  experience: number;
  levelUp: boolean;
  newLevel?: number | undefined;
}

export interface CombatReward {
  credits: number;
  experience: number;
  items: Array<{ name: string; quality: string; quantity: number }>;
  reputation?: number | undefined;
}

export interface ExplorationReward {
  credits: number;
  experience: number;
  items: Array<{ name: string; quality: string; quantity: number }>;
  discoveryBonus?: boolean;
  sectorBonus?: number;
}

export interface QuestReward {
  credits: number;
  experience: number;
  items: Array<{ name: string; quality: string; quantity: number }>;
  reputation?: number | undefined;
  title?: string | undefined;
}

export class RewardCalculator {
  private static readonly BASE_REWARDS = {
    exploration: 100,
    combat: 150,
    mining: 80,
    crafting: 120,
    trading: 200,
    quest: 300,
    achievement: 500
  };

  private static readonly RISK_MULTIPLIERS = {
    low: 0.8,
    medium: 1.0,
    high: 1.3,
    extreme: 1.6
  };

  private static readonly DIFFICULTY_MULTIPLIERS = {
    easy: 0.7,
    normal: 1.0,
    hard: 1.4,
    expert: 1.8
  };

  // Experience scaling factors
  private static readonly EXPERIENCE_SCALING = {
    baseXP: 50,
    levelScaling: 1.15, // XP required increases by 15% per level
    activityBonus: {
      exploration: 1.0,
      combat: 1.2,
      mining: 0.8,
      crafting: 1.1,
      trading: 0.9,
      quest: 1.5,
      achievement: 2.0
    }
  };

  // Item drop rates by quality
  private static readonly ITEM_DROP_RATES = {
    common: 0.6,
    uncommon: 0.25,
    rare: 0.12,
    epic: 0.025,
    legendary: 0.005,
    mythical: 0.0005
  };

  /**
   * Calculate experience reward for any activity
   */
  static calculateExperience(
    activityType: keyof typeof this.EXPERIENCE_SCALING.activityBonus,
    playerLevel: number,
    difficulty: number = 1,
    bonusMultiplier: number = 1
  ): ExperienceReward {
    const baseXP = this.EXPERIENCE_SCALING.baseXP;
    const activityBonus = this.EXPERIENCE_SCALING.activityBonus[activityType];
    const levelScaling = Math.pow(this.EXPERIENCE_SCALING.levelScaling, playerLevel - 1);

    const experience = Math.floor(
      baseXP * activityBonus * difficulty * bonusMultiplier / levelScaling
    );

    // Calculate if this would cause a level up (simplified)
    const xpForNextLevel = this.calculateXPForLevel(playerLevel + 1);
    const currentXP = 0; // This would come from player data
    const wouldLevelUp = (currentXP + experience) >= xpForNextLevel;

    return {
      experience,
      levelUp: wouldLevelUp,
      newLevel: wouldLevelUp ? playerLevel + 1 : undefined
    };
  }

  /**
   * Calculate combat rewards based on enemy difficulty and player performance
   */
  static calculateCombatReward(
    enemyLevel: number,
    enemyType: 'common' | 'elite' | 'boss' = 'common',
    playerLevel: number,
    victory: boolean = true,
    streakBonus: number = 0
  ): CombatReward {
    const baseCredits = this.BASE_REWARDS.combat;
    const levelDifference = enemyLevel - playerLevel;
    const typeMultiplier = { common: 1.0, elite: 1.5, boss: 3.0 }[enemyType];

    // Credit calculation
    let creditMultiplier = typeMultiplier;
    if (levelDifference > 0) creditMultiplier *= (1 + levelDifference * 0.1);
    if (levelDifference < 0) creditMultiplier *= Math.max(0.1, 1 + levelDifference * 0.05);
    if (!victory) creditMultiplier *= 0.1; // Consolation prize

    const credits = Math.floor(baseCredits * creditMultiplier * (1 + streakBonus * 0.1));

    // Experience calculation
    const expReward = this.calculateExperience('combat', playerLevel, typeMultiplier);

    // Item drops
    const items = victory ? this.generateItemDrops(enemyLevel, enemyType) : [];

    // Reputation bonus for difficult fights
    const reputation = victory && enemyType === 'boss' ? Math.floor(enemyLevel * 2) : undefined;

    return {
      credits,
      experience: expReward.experience,
      items,
      reputation
    };
  }

  /**
   * Calculate exploration rewards based on sector danger and discoveries
   */
  static calculateExplorationReward(
    sectorDanger: number,
    playerLevel: number,
    discoveries: number = 0,
    firstDiscovery: boolean = false
  ): ExplorationReward {
    const baseCredits = this.BASE_REWARDS.exploration;
    const dangerMultiplier = 1 + (sectorDanger - 1) * 0.2; // 20% bonus per danger level above 1

    let credits = Math.floor(baseCredits * dangerMultiplier);
    let sectorBonus = 0;

    // Discovery bonuses
    if (firstDiscovery) {
      credits = Math.floor(credits * 1.5);
      sectorBonus = Math.floor(sectorDanger * 50);
    }

    credits += discoveries * 25; // 25 credits per discovery

    const expReward = this.calculateExperience('exploration', playerLevel, dangerMultiplier);

    // Chance for rare items based on danger level
    const items = this.generateExplorationDrops(sectorDanger, discoveries);

    return {
      credits,
      experience: expReward.experience,
      items,
      discoveryBonus: firstDiscovery,
      sectorBonus
    };
  }

  /**
   * Calculate quest completion rewards
   */
  static calculateQuestReward(
    questType: 'exploration' | 'combat' | 'collection' | 'crafting' | 'social' | 'daily' | 'weekly',
    questDifficulty: number,
    playerLevel: number,
    completionTime?: number // in minutes
  ): QuestReward {
    const baseCredits = this.BASE_REWARDS.quest;
    const typeMultipliers = {
      exploration: 1.0,
      combat: 1.3,
      collection: 0.9,
      crafting: 1.1,
      social: 0.8,
      daily: 0.7,
      weekly: 1.2
    };

    const credits = Math.floor(
      baseCredits * typeMultipliers[questType] * questDifficulty
    );

    const expReward = this.calculateExperience('quest', playerLevel, questDifficulty);

    // Generate quest-specific items
    const items = this.generateQuestDrops(questType, questDifficulty);

    // Time bonus for quick completion
    let timeBonus = 0;
    if (completionTime && completionTime < 30) { // Under 30 minutes
      timeBonus = Math.floor(credits * 0.2);
    }

    // Special rewards for weekly quests
    const title = questType === 'weekly' && Math.random() < 0.1 ? 'Speed Runner' : undefined;
    const reputation = questType === 'weekly' ? 10 : undefined;

    return {
      credits: credits + timeBonus,
      experience: expReward.experience,
      items,
      reputation,
      title
    };
  }

  /**
   * Calculate mining rewards based on resource quality and quantity
   */
  static calculateMiningReward(
    resourceQuality: 'common' | 'uncommon' | 'rare' | 'epic',
    quantity: number,
    playerLevel: number,
    efficiency: number = 1.0 // Mining efficiency multiplier
  ): { credits: number; experience: number; items: any[] } {
    const qualityMultipliers = {
      common: 1.0,
      uncommon: 2.0,
      rare: 5.0,
      epic: 15.0
    };

    const baseValue = 10; // Base credits per unit
    const credits = Math.floor(
      baseValue * quantity * qualityMultipliers[resourceQuality] * efficiency
    );

    const expReward = this.calculateExperience('mining', playerLevel, qualityMultipliers[resourceQuality]);

    // Chance to find special items while mining
    const items = Math.random() < 0.05 ? [{
      name: 'Rare Crystal',
      quality: 'rare',
      quantity: 1
    }] : [];

    return {
      credits,
      experience: expReward.experience,
      items
    };
  }

  /**
   * Calculate crafting rewards
   */
  static calculateCraftingReward(
    itemQuality: 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary',
    recipeComplexity: number,
    playerLevel: number,
    success: boolean = true
  ): { credits: number; experience: number; item?: any } {
    if (!success) {
      return {
        credits: 0,
        experience: Math.floor(this.calculateExperience('crafting', playerLevel, 0.1).experience),
        item: undefined
      };
    }

    const qualityMultipliers = {
      common: 1.0,
      uncommon: 2.5,
      rare: 7.0,
      epic: 20.0,
      legendary: 50.0
    };

    const baseValue = 50;
    const credits = Math.floor(
      baseValue * qualityMultipliers[itemQuality] * recipeComplexity
    );

    const expReward = this.calculateExperience('crafting', playerLevel, recipeComplexity);

    return {
      credits,
      experience: expReward.experience,
      item: {
        name: `Crafted ${itemQuality} Item`,
        quality: itemQuality,
        quantity: 1
      }
    };
  }

  // Private helper methods

  private static calculateXPForLevel(level: number): number {
    // Simplified XP calculation: base * level^1.5
    return Math.floor(100 * Math.pow(level, 1.5));
  }

  private static generateItemDrops(enemyLevel: number, enemyType: string): Array<{ name: string; quality: string; quantity: number }> {
    const items: Array<{ name: string; quality: string; quantity: number }> = [];
    const dropChance = Math.random();

    let quality: string;
    if (dropChance < this.ITEM_DROP_RATES.mythical && enemyType === 'boss') {
      quality = 'mythical';
    } else if (dropChance < this.ITEM_DROP_RATES.legendary) {
      quality = 'legendary';
    } else if (dropChance < this.ITEM_DROP_RATES.epic) {
      quality = 'epic';
    } else if (dropChance < this.ITEM_DROP_RATES.rare) {
      quality = 'rare';
    } else if (dropChance < this.ITEM_DROP_RATES.uncommon) {
      quality = 'uncommon';
    } else {
      quality = 'common';
    }

    if (Math.random() < 0.3) { // 30% chance to drop an item
      items.push({
        name: `${quality} ${enemyType} Loot`,
        quality,
        quantity: 1
      });
    }

    return items;
  }

  private static generateExplorationDrops(dangerLevel: number, discoveries: number): Array<{ name: string; quality: string; quantity: number }> {
    const items: Array<{ name: string; quality: string; quantity: number }> = [];

    // Higher danger levels increase drop chances
    const dropChance = Math.min(0.5, dangerLevel * 0.1 + discoveries * 0.05);

    if (Math.random() < dropChance) {
      const qualities = ['common', 'uncommon', 'rare', 'epic'];
      const quality = qualities[Math.min(qualities.length - 1, Math.floor(dangerLevel / 2))]!;

      items.push({
        name: `Exploration ${quality} Find`,
        quality,
        quantity: 1
      });
    }

    return items;
  }

  private static generateQuestDrops(questType: string, difficulty: number): Array<{ name: string; quality: string; quantity: number }> {
    const items: Array<{ name: string; quality: string; quantity: number }> = [];

    // Quest-specific drops
    const questItems = {
      exploration: ['Ancient Map', 'Sector Scanner', 'Navigation Log'],
      combat: ['Weapon Fragment', 'Armor Shard', 'Combat Data'],
      collection: ['Rare Resource', 'Exotic Material', 'Collection Item'],
      crafting: ['Recipe Fragment', 'Crafting Tool', 'Material Sample'],
      social: ['Diplomatic Seal', 'Alliance Token', 'Communication Log'],
      daily: ['Daily Token', 'Experience Crystal', 'Small Cache'],
      weekly: ['Weekly Cache', 'Rare Blueprint', 'Legendary Component']
    };

    const possibleItems = questItems[questType as keyof typeof questItems] || questItems.daily;
    const itemName = possibleItems[Math.floor(Math.random() * possibleItems.length)]!;

    const qualities = ['common', 'uncommon', 'rare', 'epic'];
    const qualityIndex = Math.min(qualities.length - 1, Math.floor(difficulty / 2));
    const quality = qualities[qualityIndex]!;

    items.push({
      name: itemName,
      quality,
      quantity: 1
    });

    return items;
  }

  // Legacy methods for backward compatibility
  static calculateLegacyExplorationReward(
    sectorRisk: keyof typeof this.RISK_MULTIPLIERS,
    playerLevel: number,
    discoveryBonus: boolean = false
  ): RewardCalculation {
    const baseReward = this.BASE_REWARDS.exploration;
    const riskMultiplier = this.RISK_MULTIPLIERS[sectorRisk];
    const difficultyMultiplier = this.getDifficultyMultiplier(playerLevel);

    let finalReward = Math.floor(
      baseReward * riskMultiplier * difficultyMultiplier * (1 + playerLevel * 0.1)
    );

    const bonusRewards: string[] = [];

    if (discoveryBonus) {
      finalReward *= 1.5;
      bonusRewards.push('First Discovery Bonus');
    }

    if (Math.random() < 0.1) {
      bonusRewards.push('Rare Material');
    }

    return {
      baseReward,
      riskMultiplier,
      difficultyMultiplier,
      finalReward,
      bonusRewards
    };
  }

  static calculateLegacyCombatReward(
    enemyLevel: number,
    playerLevel: number,
    victory: boolean
  ): RewardCalculation {
    const baseReward = this.BASE_REWARDS.combat;
    const riskMultiplier = enemyLevel > playerLevel ? 1.2 : 0.9;
    const difficultyMultiplier = this.getDifficultyMultiplier(playerLevel);

    const finalReward = victory
      ? Math.floor(baseReward * riskMultiplier * difficultyMultiplier)
      : Math.floor(baseReward * 0.1); // Small consolation reward

    return {
      baseReward,
      riskMultiplier,
      difficultyMultiplier,
      finalReward,
      bonusRewards: victory ? ['Combat Experience'] : []
    };
  }

  private static getDifficultyMultiplier(playerLevel: number): number {
    if (playerLevel < 10) return this.DIFFICULTY_MULTIPLIERS.easy;
    if (playerLevel < 25) return this.DIFFICULTY_MULTIPLIERS.normal;
    if (playerLevel < 50) return this.DIFFICULTY_MULTIPLIERS.hard;
    return this.DIFFICULTY_MULTIPLIERS.expert;
  }
}