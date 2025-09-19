// Jest setup file
import 'jest';

// Declare Jest globals
declare const jest: any;
declare const describe: any;
declare const it: any;
declare const test: any;
declare const expect: any;
declare const beforeEach: any;
declare const afterEach: any;
declare const beforeAll: any;
declare const afterAll: any;

// Mock Discord.js components for testing
jest.mock('discord.js', () => ({
  EmbedBuilder: jest.fn().mockImplementation(() => ({
    setTitle: jest.fn().mockReturnThis(),
    setDescription: jest.fn().mockReturnThis(),
    setColor: jest.fn().mockReturnThis(),
    setFooter: jest.fn().mockReturnThis(),
    addFields: jest.fn().mockReturnThis(),
    setTimestamp: jest.fn().mockReturnThis(),
  })),
  ActionRowBuilder: jest.fn().mockImplementation(() => ({
    addComponents: jest.fn().mockReturnThis(),
  })),
  ButtonBuilder: jest.fn().mockImplementation(() => ({
    setCustomId: jest.fn().mockReturnThis(),
    setLabel: jest.fn().mockReturnThis(),
    setStyle: jest.fn().mockReturnThis(),
    setEmoji: jest.fn().mockReturnThis(),
    setDisabled: jest.fn().mockReturnThis(),
  })),
  StringSelectMenuBuilder: jest.fn().mockImplementation(() => ({
    setCustomId: jest.fn().mockReturnThis(),
    setPlaceholder: jest.fn().mockReturnThis(),
    addOptions: jest.fn().mockReturnThis(),
  })),
  SlashCommandBuilder: jest.fn().mockImplementation(() => ({
    setName: jest.fn().mockReturnThis(),
    setDescription: jest.fn().mockReturnThis(),
    addStringOption: jest.fn().mockReturnThis(),
    addIntegerOption: jest.fn().mockReturnThis(),
    addBooleanOption: jest.fn().mockReturnThis(),
    addUserOption: jest.fn().mockReturnThis(),
    addChannelOption: jest.fn().mockReturnThis(),
    addRoleOption: jest.fn().mockReturnThis(),
    addAttachmentOption: jest.fn().mockReturnThis(),
    addNumberOption: jest.fn().mockReturnThis(),
    setDefaultMemberPermissions: jest.fn().mockReturnThis(),
    setDMPermission: jest.fn().mockReturnThis(),
  })),
  ButtonStyle: {
    Primary: 1,
    Secondary: 2,
    Success: 3,
    Danger: 4,
    Link: 5,
  },
}));

// Mock winston logger
jest.mock('../src/utils/logger', () => ({
  logger: {
    info: jest.fn(),
    error: jest.fn(),
    warn: jest.fn(),
    debug: jest.fn(),
  },
}));

// Mock Prisma client
jest.mock('../src/database/client', () => ({
  default: jest.fn(),
}));

// Mock services
jest.mock('../src/services/exploration/sector-manager', () => ({
  SectorManager: {
    getSectorById: jest.fn().mockImplementation((id: string) => {
      if (id === 'sector-123') {
        return Promise.resolve({
          id: 'sector-123',
          name: 'Test Sector',
          coordinates: { x: 10, y: 20, z: 30 },
          type: 'asteroid_field',
          dangerLevel: 3,
          resources: ['iron', 'gold'],
          creatures: [],
          discovered: false,
          visitCount: 0
        });
      }
      return Promise.resolve(null);
    }),
    updateSectorVisit: jest.fn().mockResolvedValue(undefined)
  }
}));

jest.mock('../src/services/exploration/discovery-engine', () => ({
  DiscoveryEngine: {
    scanSector: jest.fn().mockResolvedValue({
      discoveries: ['alien_artifact'],
      resources: ['iron', 'gold'],
      fuelCost: 10
    })
  }
}));

jest.mock('../src/database/repositories/user-repository', () => ({
  UserRepositoryImpl: jest.fn().mockImplementation(() => ({
    findByDiscordId: jest.fn().mockResolvedValue({
      id: 'test-user',
      discordId: '123456789',
      username: 'TestUser',
      level: 1,
      experience: 0,
      credits: 1000,
      energy: 50,
      maxEnergy: 100,
      fuel: 100,
      maxFuel: 100,
      createdAt: new Date(),
      updatedAt: new Date(),
      lastActive: new Date(),
      preferences: {
        notifications: true,
        publicProfile: true,
        autoExplore: false,
        theme: 'dark' as const
      }
    }),
    create: jest.fn().mockResolvedValue({
      id: 'test-user',
      discordId: '123456789',
      username: 'TestUser',
      level: 1,
      experience: 0,
      credits: 1000,
      energy: 50,
      maxEnergy: 100,
      fuel: 100,
      maxFuel: 100,
      createdAt: new Date(),
      updatedAt: new Date(),
      lastActive: new Date(),
      preferences: {
        notifications: true,
        publicProfile: true,
        autoExplore: false,
        theme: 'dark' as const
      }
    }),
    update: jest.fn().mockResolvedValue(undefined)
  }))
}));

jest.mock('../src/database/repositories/ship-repository', () => ({
  ShipRepositoryImpl: jest.fn().mockImplementation(() => ({
    findByUserId: jest.fn().mockResolvedValue([{
      id: 'test-ship',
      userId: 'test-user',
      name: 'Test Ship',
      type: 'scout',
      level: 1,
      experience: 0,
      health: 100,
      maxHealth: 100,
      fuel: 100,
      maxFuel: 100,
      cargoCapacity: 50,
      currentCargo: 0,
      upgrades: [],
      createdAt: new Date(),
      updatedAt: new Date()
    }])
  }))
}));

jest.mock('../src/database/repositories/inventory-repository', () => ({
  InventoryRepositoryImpl: jest.fn().mockImplementation(() => ({
    findByUserId: jest.fn().mockResolvedValue([]),
    create: jest.fn().mockResolvedValue({
      id: 'test-inventory',
      userId: 'test-user',
      itemId: 'test-item',
      quantity: 1
    })
  }))
}));

// Mock economy services
jest.mock('../src/services/economy/market-engine', () => ({
  MarketEngine: jest.fn().mockImplementation(() => ({
    getMarketListings: jest.fn().mockResolvedValue([
      {
        id: 'listing-1',
        sellerId: 'seller-123',
        itemId: 'iron-ore',
        quantity: 100,
        pricePerUnit: 50,
        totalPrice: 5000
      }
    ]),
    purchaseListing: jest.fn().mockResolvedValue({
      success: true,
      transactionId: 'txn-123'
    })
  }))
}));

jest.mock('../src/services/economy/shop-manager', () => ({
  ShopManager: jest.fn().mockImplementation(() => ({
    getShopItems: jest.fn().mockResolvedValue([
      {
        id: 'fuel-cell',
        name: 'Fuel Cell',
        price: 100,
        description: 'Restores 50 fuel to your ship'
      }
    ]),
    purchaseItem: jest.fn().mockResolvedValue({
      success: true,
      itemId: 'fuel-cell',
      quantity: 1
    })
  }))
}));

// Mock utility services
jest.mock('../src/utils/generators/reward-calculator', () => ({
  RewardCalculator: {
    calculateMiningRewards: jest.fn().mockReturnValue({
      resources: [{ type: 'iron', amount: 25 }],
      experience: 10
    })
  }
}));

// Global test utilities
declare global {
  var testUtils: {
    createMockInteraction: (type: 'button' | 'selectMenu', customId: string, values?: string[]) => any;
  };
}

global.testUtils = {
  createMockInteraction: (type: 'button' | 'selectMenu', customId: string, values?: string[]) => ({
    customId,
    values: values || [],
    user: { id: '123456789', tag: 'TestUser#1234' },
    reply: jest.fn(),
    deferReply: jest.fn(),
    deferUpdate: jest.fn(),
    followUp: jest.fn(),
    editReply: jest.fn(),
    isButton: () => type === 'button',
    isSelectMenu: () => type === 'selectMenu',
    isRepliable: () => true,
    replied: false,
    deferred: false,
  }),
};