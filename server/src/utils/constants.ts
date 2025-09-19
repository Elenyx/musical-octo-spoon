// Game balance constants and configuration values
// All magic numbers and balance values should be defined here

export const GAME_CONSTANTS = {
  // Player Progression
  MAX_LEVEL: 100,
  EXPERIENCE_BASE: 100,
  EXPERIENCE_MULTIPLIER: 1.5,

  // Resources
  STARTING_CREDITS: 1000,
  MAX_INVENTORY_SLOTS: 50,
  MAX_SHIP_SLOTS: 10,

  // Energy System
  MAX_ENERGY: 100,
  ENERGY_REGEN_RATE: 10, // per hour
  ENERGY_COSTS: {
    EXPLORE: 15,
    MINE: 20,
    COMBAT: 25,
    CRAFT: 30,
    TRADE: 10,
  },

  // Fuel System
  MAX_FUEL: 100,
  FUEL_COST_PER_JUMP: 5,
  FUEL_REGEN_RATE: 2, // per hour

  // Combat
  COMBAT_TIMEOUT: 300000, // 5 minutes
  MAX_COMBAT_PARTICIPANTS: 10,
  BASE_DAMAGE: 10,
  CRITICAL_HIT_CHANCE: 0.1,
  CRITICAL_HIT_MULTIPLIER: 1.5,

  // Exploration
  SECTOR_DISCOVERY_REWARD: 500,
  PLANET_EXPLORATION_TIME: 30000, // 30 seconds
  SCAN_RADIUS: 5,

  // Economy
  MARKET_TAX_RATE: 0.05, // 5%
  MIN_SELL_PRICE: 1,
  MAX_MARKET_LISTINGS: 100,
  AUCTION_DURATION: 86400000, // 24 hours

  // Crafting
  BASE_CRAFTING_TIME: 300000, // 5 minutes
  CRAFTING_SUCCESS_BASE_RATE: 0.8,
  MATERIAL_QUALITY_MULTIPLIER: 1.2,

  // Guild System
  MAX_GUILD_MEMBERS: 50,
  GUILD_CREATION_COST: 10000,
  GUILD_UPGRADE_COST_MULTIPLIER: 2,

  // Faction System
  FACTIONS: {
    UNITED_EARTH_FEDERATION: 'United Earth Federation',
    SOLAR_CORPORATION: 'Solar Corporation',
    NEXIUM_MINERS_GUILD: 'Nexium Miners Guild',
    FREE_TRADERS_ALLIANCE: 'Free Traders Alliance',
    PIRATE_CLANS: 'Pirate Clans',
    ANCIENT_ALIENS: 'Ancient Aliens',
  } as const,

  // Time Constants
  DAILY_RESET_HOUR: 0, // Midnight UTC
  WEEKLY_RESET_DAY: 1, // Monday
  MONTHLY_RESET_DAY: 1, // 1st of month

  // Cooldowns (in milliseconds)
  COOLDOWNS: {
    EXPLORE: 30000,   // 30 seconds
    MINE: 60000,      // 1 minute
    COMBAT: 120000,   // 2 minutes
    CRAFT: 300000,    // 5 minutes
    TRADE: 10000,     // 10 seconds
  },

  // Rarity Probabilities
  RARITY_CHANCES: {
    COMMON: 0.6,
    UNCOMMON: 0.25,
    RARE: 0.12,
    EPIC: 0.03,
  },

  // Reward Multipliers
  REWARD_MULTIPLIERS: {
    FIRST_DISCOVERY: 2.0,
    GUILD_BONUS: 1.1,
    SEASONAL_EVENT: 1.5,
    WEEKEND_BONUS: 1.2,
  },
} as const;

// Derived constants
export const EXPERIENCE_TABLE = Array.from(
  { length: GAME_CONSTANTS.MAX_LEVEL },
  (_, level) => Math.floor(GAME_CONSTANTS.EXPERIENCE_BASE * Math.pow(GAME_CONSTANTS.EXPERIENCE_MULTIPLIER, level))
);

// Utility functions for constants
export function getExperienceForLevel(level: number): number {
  const index = Math.max(0, Math.min(level - 1, EXPERIENCE_TABLE.length - 1));
  return EXPERIENCE_TABLE[index] || 0;
}

export function getLevelFromExperience(experience: number): number {
  return EXPERIENCE_TABLE.findIndex(exp => experience < exp) + 1;
}

export function getCooldownTime(action: keyof typeof GAME_CONSTANTS.COOLDOWNS): number {
  return GAME_CONSTANTS.COOLDOWNS[action];
}

export function getEnergyCost(action: keyof typeof GAME_CONSTANTS.ENERGY_COSTS): number {
  return GAME_CONSTANTS.ENERGY_COSTS[action];
}