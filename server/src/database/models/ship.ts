import { Ship as ShipEntity, ShipUpgrade, ShipWithUpgrades } from '../../types/database-types';
import { GAME_CONSTANTS } from '../../utils/constants';
import { logger } from '../../utils/logger';

/**
 * Ship type definitions
 */
export type ShipType = 'SCOUT' | 'FIGHTER' | 'FREIGHTER' | 'EXPLORER' | 'BATTLECRUISER' | 'FLAGSHIP';
export type UpgradeType = 'ENGINE' | 'WEAPONS' | 'SHIELDS' | 'CARGO' | 'SENSORS';

/**
 * Ship statistics interface
 */
export interface ShipStats {
  health: number;
  maxHealth: number;
  fuel: number;
  maxFuel: number;
  cargoCapacity: number;
  currentCargo: number;
  speed: number;
  armor: number;
  damage: number;
  shield: number;
  sensorRange: number;
}

/**
 * Ship upgrade configuration
 */
export interface ShipUpgradeConfig {
  type: UpgradeType;
  maxLevel: number;
  baseCost: number;
  costMultiplier: number;
  effects: {
    health?: number;
    fuel?: number;
    cargoCapacity?: number;
    speed?: number;
    armor?: number;
    damage?: number;
    shield?: number;
    sensorRange?: number;
  };
}

/**
 * Domain model for Ship entity with business logic
 * Encapsulates ship-related operations, upgrades, and combat
 */
export class Ship {
  private _data: ShipEntity;
  private _upgrades: ShipUpgrade[] = [];

  // Ship type configurations
  private static readonly SHIP_CONFIGS: Record<ShipType, ShipStats> = {
    SCOUT: {
      health: 50, maxHealth: 50, fuel: 80, maxFuel: 80, cargoCapacity: 20, currentCargo: 0,
      speed: 15, armor: 5, damage: 8, shield: 10, sensorRange: 12
    },
    FIGHTER: {
      health: 80, maxHealth: 80, fuel: 60, maxFuel: 60, cargoCapacity: 15, currentCargo: 0,
      speed: 12, armor: 8, damage: 15, shield: 15, sensorRange: 8
    },
    FREIGHTER: {
      health: 120, maxHealth: 120, fuel: 40, maxFuel: 40, cargoCapacity: 100, currentCargo: 0,
      speed: 8, armor: 12, damage: 5, shield: 20, sensorRange: 6
    },
    EXPLORER: {
      health: 70, maxHealth: 70, fuel: 100, maxFuel: 100, cargoCapacity: 40, currentCargo: 0,
      speed: 10, armor: 6, damage: 10, shield: 12, sensorRange: 20
    },
    BATTLECRUISER: {
      health: 150, maxHealth: 150, fuel: 50, maxFuel: 50, cargoCapacity: 30, currentCargo: 0,
      speed: 9, armor: 15, damage: 25, shield: 25, sensorRange: 10
    },
    FLAGSHIP: {
      health: 200, maxHealth: 200, fuel: 70, maxFuel: 70, cargoCapacity: 60, currentCargo: 0,
      speed: 7, armor: 20, damage: 35, shield: 35, sensorRange: 15
    }
  };

  // Upgrade configurations
  private static readonly UPGRADE_CONFIGS: Record<UpgradeType, ShipUpgradeConfig> = {
    ENGINE: {
      type: 'ENGINE', maxLevel: 10, baseCost: 1000, costMultiplier: 1.5,
      effects: { speed: 1, fuel: 5 }
    },
    WEAPONS: {
      type: 'WEAPONS', maxLevel: 10, baseCost: 1500, costMultiplier: 1.6,
      effects: { damage: 3 }
    },
    SHIELDS: {
      type: 'SHIELDS', maxLevel: 10, baseCost: 1200, costMultiplier: 1.4,
      effects: { shield: 5, armor: 2 }
    },
    CARGO: {
      type: 'CARGO', maxLevel: 10, baseCost: 800, costMultiplier: 1.3,
      effects: { cargoCapacity: 10 }
    },
    SENSORS: {
      type: 'SENSORS', maxLevel: 10, baseCost: 900, costMultiplier: 1.4,
      effects: { sensorRange: 2 }
    }
  };

  constructor(data: ShipEntity, upgrades: ShipUpgrade[] = []) {
    this._data = { ...data };
    this._upgrades = [...upgrades];
    this.validate();
  }

  // Getters
  get id(): string { return this._data.id; }
  get userId(): string { return this._data.userId; }
  get name(): string { return this._data.name; }
  get type(): ShipType { return this._data.type as ShipType; }
  get level(): number { return this._data.level; }
  get experience(): number { return this._data.experience; }
  get health(): number { return this._data.health; }
  get maxHealth(): number { return this._data.maxHealth; }
  get fuel(): number { return this._data.fuel; }
  get maxFuel(): number { return this._data.maxFuel; }
  get cargoCapacity(): number { return this._data.cargoCapacity; }
  get currentCargo(): number { return this._data.currentCargo; }
  get createdAt(): Date { return this._data.createdAt; }
  get updatedAt(): Date { return this._data.updatedAt; }
  get upgrades(): ShipUpgrade[] { return [...this._upgrades]; }

  // Computed properties
  get cargoPercentage(): number {
    return Math.round((this.currentCargo / this.cargoCapacity) * 100);
  }

  get fuelPercentage(): number {
    return Math.round((this.fuel / this.maxFuel) * 100);
  }

  get healthPercentage(): number {
    return Math.round((this.health / this.maxHealth) * 100);
  }

  get isDestroyed(): boolean {
    return this.health <= 0;
  }

  get isCargoFull(): boolean {
    return this.currentCargo >= this.cargoCapacity;
  }

  get isOutOfFuel(): boolean {
    return this.fuel <= 0;
  }

  /**
   * Get current ship statistics including upgrades
   */
  getStats(): ShipStats {
    const baseStats = Ship.SHIP_CONFIGS[this.type];

    // Apply level bonuses (10% per level)
    const levelMultiplier = 1 + (this.level - 1) * 0.1;

    // Apply upgrade bonuses
    const upgradeBonuses = this.calculateUpgradeBonuses();

    return {
      health: Math.floor((baseStats.health + (upgradeBonuses.health || 0)) * levelMultiplier),
      maxHealth: Math.floor((baseStats.maxHealth + (upgradeBonuses.health || 0)) * levelMultiplier),
      fuel: Math.floor((baseStats.fuel + (upgradeBonuses.fuel || 0)) * levelMultiplier),
      maxFuel: Math.floor((baseStats.maxFuel + (upgradeBonuses.fuel || 0)) * levelMultiplier),
      cargoCapacity: Math.floor((baseStats.cargoCapacity + (upgradeBonuses.cargoCapacity || 0)) * levelMultiplier),
      currentCargo: this.currentCargo,
      speed: Math.floor((baseStats.speed + (upgradeBonuses.speed || 0)) * levelMultiplier),
      armor: Math.floor((baseStats.armor + (upgradeBonuses.armor || 0)) * levelMultiplier),
      damage: Math.floor((baseStats.damage + (upgradeBonuses.damage || 0)) * levelMultiplier),
      shield: Math.floor((baseStats.shield + (upgradeBonuses.shield || 0)) * levelMultiplier),
      sensorRange: Math.floor((baseStats.sensorRange + (upgradeBonuses.sensorRange || 0)) * levelMultiplier)
    };
  }

  /**
   * Calculate total bonuses from all upgrades
   */
  private calculateUpgradeBonuses(): Partial<ShipStats> {
    const bonuses: Partial<ShipStats> = {
      health: 0, fuel: 0, cargoCapacity: 0, speed: 0,
      armor: 0, damage: 0, shield: 0, sensorRange: 0
    };

    for (const upgrade of this._upgrades) {
      const config = Ship.UPGRADE_CONFIGS[upgrade.type as UpgradeType];
      if (config && config.effects) {
        for (const [key, value] of Object.entries(config.effects)) {
          const statKey = key as keyof ShipStats;
          if (bonuses[statKey] !== undefined && value !== undefined) {
            (bonuses[statKey] as number) += value * upgrade.level;
          }
        }
      }
    }

    return bonuses;
  }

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

    // Simple level calculation: 1000 XP per level
    const xpPerLevel = 1000;
    const newCalculatedLevel = Math.floor(this.experience / xpPerLevel) + 1;

    if (newCalculatedLevel > this.level) {
      this._data.level = newCalculatedLevel;
      leveledUp = true;
      newLevel = this.level;

      // Increase health and fuel capacity on level up
      this._data.maxHealth += 10;
      this._data.maxFuel += 5;
      this._data.health = Math.min(this._data.health + 10, this._data.maxHealth);
      this._data.fuel = Math.min(this._data.fuel + 5, this._data.maxFuel);

      logger.info(`Ship ${this.name} leveled up to ${this.level}`, {
        shipId: this.id,
        newMaxHealth: this.maxHealth,
        newMaxFuel: this.maxFuel
      });
    }

    return { leveledUp, ...(newLevel && { newLevel }) };
  }

  /**
   * Take damage from combat
   */
  takeDamage(amount: number): number {
    if (amount <= 0) {
      throw new Error('Damage amount must be positive');
    }

    const stats = this.getStats();
    const actualDamage = Math.max(1, amount - stats.armor);

    this._data.health = Math.max(0, this.health - actualDamage);
    this._data.updatedAt = new Date();

    logger.debug(`Ship ${this.name} took ${actualDamage} damage. Health: ${this.health}/${this.maxHealth}`, {
      shipId: this.id,
      damage: actualDamage
    });

    return actualDamage;
  }

  /**
   * Repair ship health
   */
  repair(amount: number): void {
    if (amount <= 0) {
      throw new Error('Repair amount must be positive');
    }

    this._data.health = Math.min(this.health + amount, this.maxHealth);
    this._data.updatedAt = new Date();

    logger.debug(`Ship ${this.name} repaired ${amount} health. Current: ${this.health}/${this.maxHealth}`, {
      shipId: this.id,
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

    logger.debug(`Ship ${this.name} consumed ${amount} fuel. Remaining: ${this.fuel}`, {
      shipId: this.id,
      amount
    });

    return true;
  }

  /**
   * Refuel the ship
   */
  refuel(amount: number): void {
    if (amount <= 0) {
      throw new Error('Refuel amount must be positive');
    }

    this._data.fuel = Math.min(this.fuel + amount, this.maxFuel);
    this._data.updatedAt = new Date();

    logger.debug(`Ship ${this.name} refueled ${amount}. Current: ${this.fuel}/${this.maxFuel}`, {
      shipId: this.id,
      amount
    });
  }

  /**
   * Add cargo to ship
   */
  addCargo(amount: number): boolean {
    if (amount <= 0) {
      throw new Error('Cargo amount must be positive');
    }

    if (this.currentCargo + amount > this.cargoCapacity) {
      return false; // Not enough space
    }

    this._data.currentCargo += amount;
    this._data.updatedAt = new Date();

    logger.debug(`Ship ${this.name} loaded ${amount} cargo. Current: ${this.currentCargo}/${this.cargoCapacity}`, {
      shipId: this.id,
      amount
    });

    return true;
  }

  /**
   * Remove cargo from ship
   */
  removeCargo(amount: number): boolean {
    if (amount <= 0) {
      throw new Error('Cargo amount must be positive');
    }

    if (this.currentCargo < amount) {
      return false; // Not enough cargo
    }

    this._data.currentCargo -= amount;
    this._data.updatedAt = new Date();

    logger.debug(`Ship ${this.name} unloaded ${amount} cargo. Current: ${this.currentCargo}/${this.cargoCapacity}`, {
      shipId: this.id,
      amount
    });

    return true;
  }

  /**
   * Install or upgrade a ship upgrade
   */
  upgrade(upgradeType: UpgradeType): { success: boolean; cost: number; newLevel: number } {
    const config = Ship.UPGRADE_CONFIGS[upgradeType];
    if (!config) {
      throw new Error(`Invalid upgrade type: ${upgradeType}`);
    }

    // Find existing upgrade or create new one
    let upgrade = this._upgrades.find(u => u.type === upgradeType);
    const currentLevel = upgrade?.level || 0;

    if (currentLevel >= config.maxLevel) {
      return { success: false, cost: 0, newLevel: currentLevel };
    }

    const cost = Math.floor(config.baseCost * Math.pow(config.costMultiplier, currentLevel));

    // Upgrade logic would go here - cost checking handled by service layer
    const newLevel = currentLevel + 1;

    if (upgrade) {
      upgrade.level = newLevel;
      upgrade.bonus = this.calculateUpgradeBonus(upgradeType, newLevel);
    } else {
      upgrade = {
        id: `upgrade_${this.id}_${upgradeType}`,
        shipId: this.id,
        type: upgradeType,
        level: newLevel,
        bonus: this.calculateUpgradeBonus(upgradeType, newLevel)
      };
      this._upgrades.push(upgrade);
    }

    logger.info(`Ship ${this.name} upgraded ${upgradeType} to level ${newLevel}`, {
      shipId: this.id,
      upgradeType,
      newLevel,
      cost
    });

    return { success: true, cost, newLevel };
  }

  /**
   * Calculate upgrade bonus for display
   */
  private calculateUpgradeBonus(type: UpgradeType, level: number): number {
    const config = Ship.UPGRADE_CONFIGS[type];
    if (!config) return 0;

    // Simple bonus calculation - could be more complex
    return level * 10;
  }

  /**
   * Get upgrade cost for a specific type and level
   */
  getUpgradeCost(upgradeType: UpgradeType, targetLevel?: number): number {
    const config = Ship.UPGRADE_CONFIGS[upgradeType];
    if (!config) return 0;

    const currentLevel = this.getUpgradeLevel(upgradeType);
    const level = targetLevel ?? currentLevel + 1;

    if (level > config.maxLevel) return 0;

    return Math.floor(config.baseCost * Math.pow(config.costMultiplier, level - 1));
  }

  /**
   * Get current upgrade level
   */
  getUpgradeLevel(upgradeType: UpgradeType): number {
    const upgrade = this._upgrades.find(u => u.type === upgradeType);
    return upgrade?.level || 0;
  }

  /**
   * Check if ship can perform an action
   */
  canPerformAction(actionType: 'travel' | 'combat' | 'mine'): boolean {
    switch (actionType) {
      case 'travel':
        return !this.isOutOfFuel && !this.isDestroyed;
      case 'combat':
        return !this.isDestroyed && this.fuel >= 10;
      case 'mine':
        return !this.isDestroyed && !this.isCargoFull && this.fuel >= 5;
      default:
        return false;
    }
  }

  /**
   * Get ship status summary
   */
  getStatus(): ShipStatus {
    const stats = this.getStats();
    return {
      id: this.id,
      name: this.name,
      type: this.type,
      level: this.level,
      experience: this.experience,
      health: stats.health,
      maxHealth: stats.maxHealth,
      healthPercentage: this.healthPercentage,
      fuel: stats.fuel,
      maxFuel: stats.maxFuel,
      fuelPercentage: this.fuelPercentage,
      cargoCapacity: stats.cargoCapacity,
      currentCargo: stats.currentCargo,
      cargoPercentage: this.cargoPercentage,
      speed: stats.speed,
      armor: stats.armor,
      damage: stats.damage,
      shield: stats.shield,
      sensorRange: stats.sensorRange,
      isDestroyed: this.isDestroyed,
      isCargoFull: this.isCargoFull,
      isOutOfFuel: this.isOutOfFuel,
      upgrades: this.upgrades
    };
  }

  /**
   * Validate ship data integrity
   */
  private validate(): void {
    if (!this.id || !this.userId || !this.name) {
      throw new Error('Ship must have id, userId, and name');
    }

    if (!Ship.SHIP_CONFIGS[this.type]) {
      throw new Error(`Invalid ship type: ${this.type}`);
    }

    if (this.level < 1) {
      throw new Error('Ship level must be at least 1');
    }

    if (this.health < 0 || this.health > this.maxHealth) {
      throw new Error('Health must be between 0 and maxHealth');
    }

    if (this.fuel < 0 || this.fuel > this.maxFuel) {
      throw new Error('Fuel must be between 0 and maxFuel');
    }

    if (this.currentCargo < 0 || this.currentCargo > this.cargoCapacity) {
      throw new Error('Cargo must be between 0 and cargoCapacity');
    }
  }

  /**
   * Get raw data for persistence
   */
  toEntity(): ShipEntity {
    return { ...this._data };
  }

  /**
   * Get upgrades for persistence
   */
  getUpgradeEntities(): ShipUpgrade[] {
    return [...this._upgrades];
  }

  /**
   * Create Ship from entity data
   */
  static fromEntity(entity: ShipEntity, upgrades: ShipUpgrade[] = []): Ship {
    return new Ship(entity, upgrades);
  }

  /**
   * Create Ship from relations data
   */
  static fromRelations(entity: ShipWithUpgrades): Ship {
    return new Ship(entity, entity.upgrades);
  }

  /**
   * Get base stats for a ship type
   */
  static getBaseStats(shipType: ShipType): ShipStats {
    return { ...Ship.SHIP_CONFIGS[shipType] };
  }

  /**
   * Get upgrade configuration
   */
  static getUpgradeConfig(upgradeType: UpgradeType): ShipUpgradeConfig {
    return { ...Ship.UPGRADE_CONFIGS[upgradeType] };
  }
}

/**
 * Ship status interface for UI/display purposes
 */
export interface ShipStatus extends ShipStats {
  id: string;
  name: string;
  type: ShipType;
  level: number;
  experience: number;
  healthPercentage: number;
  fuelPercentage: number;
  cargoPercentage: number;
  isDestroyed: boolean;
  isCargoFull: boolean;
  isOutOfFuel: boolean;
  upgrades: ShipUpgrade[];
}