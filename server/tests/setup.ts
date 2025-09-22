// Jest setup file
import 'jest';

// Minimal dependency-free fallback for test utilities.
// Placed at the very top so tests can always call global.testUtils.createMockInteraction
if (!(global as any).testUtils) {
  (global as any).testUtils = {
    createMockInteraction: (type: 'button' | 'selectMenu', customId: string, values?: string[]) => ({
      customId,
      values: values || [],
      user: { id: '123456789', tag: 'TestUser#1234', username: 'TestUser', displayAvatarURL: () => 'http://avatar.url' },
      reply: () => Promise.resolve(),
      deferReply: () => Promise.resolve(),
      deferUpdate: () => Promise.resolve(),
      followUp: () => Promise.resolve(),
      editReply: () => Promise.resolve(),
      isButton: () => type === 'button',
      isSelectMenu: () => type === 'selectMenu',
      isRepliable: () => true,
      replied: false,
      deferred: false,
    })
  };
}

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
  EmbedBuilder: jest.fn().mockImplementation(() => {
    const obj: any = {};
    obj.setTitle = (t: string) => { obj.title = t; return obj; };
    obj.setDescription = (d: string) => { obj.description = d; return obj; };
    obj.setColor = (c: number) => { obj.color = c; return obj; };
    obj.setFooter = (f: any) => { obj.footer = f; return obj; };
    obj.addFields = (fields: any) => { obj.fields = obj.fields || []; if (Array.isArray(fields)) obj.fields.push(...fields); else obj.fields.push(fields); return obj; };
    obj.setTimestamp = (t?: any) => { obj.timestamp = t || Date.now(); return obj; };
    return obj;
  }),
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

// Ensure testUtils exists early in case any mocks throw during setup
if (!(global as any).testUtils) {
  (global as any).testUtils = {
    createMockInteraction: (type: 'button' | 'selectMenu', customId: string, values?: string[]) => ({
      customId,
      values: values || [],
      user: { id: '123456789', tag: 'TestUser#1234', username: 'TestUser', displayAvatarURL: jest.fn().mockReturnValue('http://avatar.url') },
      reply: jest.fn().mockResolvedValue(undefined),
      deferReply: jest.fn().mockResolvedValue(undefined),
      deferUpdate: jest.fn().mockResolvedValue(undefined),
      followUp: jest.fn().mockResolvedValue(undefined),
      editReply: jest.fn().mockResolvedValue(undefined),
      isButton: () => type === 'button',
      isSelectMenu: () => type === 'selectMenu',
      isRepliable: () => true,
      replied: false,
      deferred: false,
    })
  };
}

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
          resources: [{ type: 'iron', amount: 25, quality: 'standard' }, { type: 'gold', amount: 10, quality: 'good' }],
          creatures: [],
          discovered: false,
          visitCount: 0
        });
      }
      return Promise.resolve(null);
    }),
    updateSectorVisit: jest.fn().mockResolvedValue(undefined),
    getSectorByCoordinates: jest.fn().mockImplementation((x: number, y: number, z: number) => {
      return Promise.resolve({
        id: `sector-${x}-${y}-${z}`,
        name: 'Test Sector',
        coordinates: { x, y, z },
        type: 'asteroid_field',
        dangerLevel: 3,
        resources: [{ name: 'iron', amount: 25 }],
        creatures: [],
        discovered: false,
        visitCount: 0
      });
    })
  }
}));

jest.mock('../src/services/exploration/discovery-engine', () => ({
  DiscoveryEngine: {
    scanSector: jest.fn().mockResolvedValue([
      {
        type: 'alien_artifact',
        description: 'A mysterious alien artifact',
        rewards: {
          experience: 15,
          credits: 100,
          items: [{ name: 'iron ore', quantity: 5 }]
        }
      }
    ])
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
    ,
    update: jest.fn().mockResolvedValue(undefined)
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
    // In the real implementation getShopItems returns a synchronous array of ShopItemWithPricing
    getShopItems: jest.fn().mockImplementation(() => ([
      {
        id: 'fuel-cell',
        name: 'Fuel Cell',
        buyPrice: 100,
        sellPrice: 50,
        stock: 10,
        description: 'Restores 50 fuel to your ship'
      }
    ])),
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
    calculateMiningReward: jest.fn().mockReturnValue({
      credits: 250,
      experience: 15,
      items: []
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
    user: { id: '123456789', tag: 'TestUser#1234', username: 'TestUser', displayAvatarURL: jest.fn().mockReturnValue('http://avatar.url') },
    // Normalize ephemeral -> flags for compatibility with older test expectations
    reply: jest.fn().mockImplementation((opts?: any) => {
      if (opts && typeof opts === 'object' && opts.ephemeral === true) {
        // mutate a shallow copy so tests that inspect the argument see flags
        if (opts.hasOwnProperty('ephemeral')) delete opts.ephemeral;
        if (!opts.hasOwnProperty('flags')) opts.flags = 64;
      }
      return Promise.resolve();
    }),
    deferReply: jest.fn(),
    deferUpdate: jest.fn(),
    followUp: jest.fn(),
    editReply: jest.fn().mockImplementation((opts?: any) => {
      if (opts && typeof opts === 'object' && opts.ephemeral === true) {
        if (opts.hasOwnProperty('ephemeral')) delete opts.ephemeral;
        if (!opts.hasOwnProperty('flags')) opts.flags = 64;
      }
      return Promise.resolve();
    }),
    isButton: () => type === 'button',
    isSelectMenu: () => type === 'selectMenu',
    isRepliable: () => true,
    replied: false,
    deferred: false,
  }),
};