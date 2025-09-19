// Environment configuration and constants
// Central location for all configuration values

export const CONFIG = {
  // Discord Bot Configuration
  DISCORD: {
    get TOKEN() { return process.env.DISCORD_TOKEN || ''; },
    get CLIENT_ID() { return process.env.DISCORD_CLIENT_ID || ''; },
  // GUILD_ID deprecated: commands now register globally
  get GUILD_ID() { return process.env.DISCORD_GUILD_ID || ''; },
  },

  // Database Configuration
  DATABASE: {
    get URL() { return process.env.DATABASE_URL || 'postgresql://localhost:5432/nexium'; },
    MAX_CONNECTIONS: parseInt(process.env.DB_MAX_CONNECTIONS || '10'),
  },

  // Redis Configuration
  REDIS: {
    get URL() { return process.env.REDIS_URL || 'redis://localhost:6379'; },
    TTL: {
      USER_SESSION: 3600, // 1 hour
      MARKET_DATA: 300,   // 5 minutes
      GAME_STATE: 1800,   // 30 minutes
    },
  },

  // Game Balance Constants
  GAME: {
    MAX_LEVEL: 100,
    STARTING_CREDITS: 1000,
    ENERGY_REGEN_RATE: 10, // per hour
    MAX_ENERGY: 100,
    FUEL_COST_PER_JUMP: 5,
  },

  // Rate Limiting
  RATE_LIMITS: {
    COMMANDS_PER_MINUTE: 30,
    MARKET_TRANSACTIONS_PER_HOUR: 50,
    EXPLORATION_ACTIONS_PER_HOUR: 20,
  },

  // Feature Flags
  FEATURES: {
    MARKET_SYSTEM: true,
    GUILD_SYSTEM: true,
    PVP_COMBAT: true,
    CROSS_SERVER: false, // Coming soon
  },
} as const;

// Environment validation
export function validateConfig(): void {
  const required = [
    'DISCORD_TOKEN',
    'DATABASE_URL',
  ];

  const missing = required.filter(key => !process.env[key]);

  if (missing.length > 0) {
    throw new Error(`Missing required environment variables: ${missing.join(', ')}`);
  }
}

// Development helpers
export const isDevelopment = process.env.NODE_ENV === 'development';
export const isProduction = process.env.NODE_ENV === 'production';
export const isTest = process.env.NODE_ENV === 'test';