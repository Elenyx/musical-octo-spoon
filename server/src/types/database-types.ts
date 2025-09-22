// Database schema types and interfaces
// Mirrors the Prisma schema for type safety

// Base entity types (manually defined to match Prisma schema)
export interface User {
  id: string;
  discordId: string;
  username: string;
  level: number;
  experience: number;
  credits: number;
  nexiumCrystals: number;
  bank: number;
  energy: number;
  maxEnergy: number;
  fuel: number;
  maxFuel: number;
  factionStandings?: any; // JSON field for faction reputation data
  createdAt: Date;
  updatedAt: Date;
  lastActive: Date;
  lastEnergyRegen: Date;
}

export interface Ship {
  id: string;
  userId: string;
  name: string;
  type: 'SCOUT' | 'FIGHTER' | 'FREIGHTER' | 'EXPLORER' | 'BATTLECRUISER' | 'FLAGSHIP';
  level: number;
  experience: number;
  health: number;
  maxHealth: number;
  fuel: number;
  maxFuel: number;
  cargoCapacity: number;
  currentCargo: number;
  speed: number;
  weapons: number;
  sensors: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface Sector {
  id: string;
  name: string;
  coordinates: { x: number; y: number; z: number };
  type: 'EMPTY' | 'ASTEROID_FIELD' | 'NEBULA' | 'PLANETARY_SYSTEM' | 'SPACE_STATION' | 'WORMHOLE' | 'ANOMALY';
  dangerLevel: number;
  resources: any[];
  creatures: any[];
  discoveredBy?: string;
  discoveredAt?: Date;
  lastVisited?: Date;
  visitCount: number;
}

export interface InventoryItem {
  id: string;
  userId: string;
  itemId: string;
  name: string;
  type: string; // ItemType enum
  quantity: number;
  quality: string; // ItemQuality enum
  durability: number | null;
  maxDurability: number | null;
  metadata?: any;
  acquiredAt: Date;
}

export interface MarketListing {
  id: string;
  sellerId: string;
  itemId: string;
  itemName: string;
  quantity: number;
  pricePerUnit: number;
  totalPrice: number;
  listingType: string; // ListingType enum
  createdAt: Date;
  expiresAt: Date | null;
  isActive: boolean;
}

export interface Guild {
  id: string;
  name: string;
  description: string | null;
  leaderId: string;
  memberCount: number;
  maxMembers: number;
  level: number;
  experience: number;
  treasury: number;
  reputation: number;
  createdAt: Date;
}

export interface GuildMember {
  id: string;
  guildId: string;
  userId: string;
  role: string;
  joinedAt: Date;
  contribution: number;
  lastActive: Date;
}

export interface GuildMemberWithRelations extends GuildMember {
  guild: Guild;
  user: User;
}

export interface Quest {
  id: string;
  title: string;
  description: string;
  type: 'EXPLORATION' | 'COMBAT' | 'COLLECTION' | 'CRAFTING' | 'SOCIAL' | 'DAILY' | 'WEEKLY' | 'ACHIEVEMENT';
  objectives: any;
  rewards: any;
  timeLimit: number | null;
  prerequisites?: any;
  isActive: boolean;
  createdAt: Date;
}

export interface Achievement {
  id: string;
  name: string;
  description: string;
  category: 'EXPLORATION' | 'COMBAT' | 'ECONOMY' | 'CRAFTING' | 'SOCIAL' | 'COLLECTION' | 'SPECIAL';
  icon: string;
  requirements: any;
  rewards: any;
  isHidden: boolean;
  createdAt: Date;
}

export interface ActivityLog {
  id: string;
  userId: string;
  type: string; // ActivityType enum
  description: string;
  metadata?: any;
  createdAt: Date;
}

export interface ShipUpgrade {
  id: string;
  shipId: string;
  type: 'ENGINE' | 'WEAPONS' | 'SHIELDS' | 'CARGO' | 'SENSORS';
  level: number;
  bonus: number;
}

export interface UserQuest {
  id: string;
  userId: string;
  questId: string;
  progress: any;
  startedAt: Date;
  completedAt: Date | null;
  isActive: boolean;
}

export interface UserAchievement {
  id: string;
  userId: string;
  achievementId: string;
  unlockedAt: Date;
  progress: number;
}

// Extended types with relations
export type UserWithRelations = User & {
  ships: Ship[];
  inventory: InventoryItem[];
  quests: UserQuest[];
  achievements: UserAchievement[];
  marketListings: MarketListing[];
  guildMember?: (GuildMember & { guild: Guild }) | null;
  ledGuilds: Guild[];
  activityLogs: ActivityLog[];
};

export type ShipWithUpgrades = Ship & {
  upgrades: ShipUpgrade[];
};

export type SectorWithDetails = Sector;

export type GuildWithMembers = Guild & {
  members: (GuildMember & { user: User })[];
  leader: User;
};

export type MarketWithSeller = MarketListing & {
  seller: User;
};

export type QuestWithObjectives = Quest;

// Repository interface types
export interface Repository<T> {
  findById(id: string): Promise<T | null>;
  findAll(): Promise<T[]>;
  create(data: Partial<T>): Promise<T>;
  update(id: string, data: Partial<T>): Promise<T>;
  delete(id: string): Promise<void>;
  exists(id: string): Promise<boolean>;
}

export interface UserRepository extends Repository<User> {
  findByDiscordId(discordId: string): Promise<User | null>;
  updateLastActive(id: string): Promise<void>;
  getLeaderboard(limit?: number): Promise<User[]>;
  findWithRelations(id: string): Promise<UserWithRelations | null>;
}

export interface ShipRepository extends Repository<Ship> {
  findByUserId(userId: string): Promise<Ship[]>;
  findByUserIdWithUpgrades(userId: string): Promise<ShipWithUpgrades[]>;
  updateFuel(id: string, fuelChange: number): Promise<Ship>;
  updateCargo(id: string, cargoChange: number): Promise<Ship>;
  getUserActiveShip(userId: string): Promise<Ship | null>;
  upgradeShip(id: string, upgrade: any): Promise<Ship>;
  getShipUpgrades(shipId: string): Promise<any[]>;
}

export interface SectorRepository extends Repository<Sector> {
  findByCoordinates(x: number, y: number, z: number): Promise<Sector | null>;
  findNearbySectors(x: number, y: number, z: number, radius: number): Promise<Sector[]>;
  updateVisitCount(id: string): Promise<Sector>;
}

export interface InventoryRepository extends Repository<InventoryItem> {
  findByUserId(userId: string): Promise<InventoryItem[]>;
  addItem(userId: string, item: Omit<InventoryItem, 'id' | 'userId' | 'acquiredAt'>): Promise<InventoryItem>;
  removeItem(userId: string, itemId: string, quantity: number): Promise<void>;
  getItemCount(userId: string, itemId: string): Promise<number>;
}

export interface MarketRepository extends Repository<MarketListing> {
  findActiveListings(): Promise<MarketListing[]>;
  findBySeller(sellerId: string): Promise<MarketListing[]>;
  findByItemType(itemType: string): Promise<MarketListing[]>;
  createListing(listing: Omit<MarketListing, 'id' | 'createdAt'>): Promise<MarketListing>;
  cancelListing(id: string): Promise<void>;
}

// Repository interfaces for dependency injection
export interface UserRepository {
  findById(id: string): Promise<User | null>;
  findAll(): Promise<User[]>;
  create(data: Partial<User>): Promise<User>;
  update(id: string, data: Partial<User>): Promise<User>;
  delete(id: string): Promise<void>;
  exists(id: string): Promise<boolean>;
  findByDiscordId(discordId: string): Promise<User | null>;
  updateLastActive(id: string): Promise<void>;
  getLeaderboard(limit?: number): Promise<User[]>;
  findWithRelations(id: string): Promise<UserWithRelations | null>;
  findByUsername(username: string): Promise<User | null>;
  updateCredits(id: string, credits: number): Promise<User>;
  updateExperience(id: string, experience: number): Promise<User>;
  getUserWithRelations(id: string): Promise<UserWithRelations | null>;
  getActiveUsers(hours?: number): Promise<User[]>;
  updateBank(id: string, bank: number): Promise<User>;
  depositToBank(id: string, amount: number): Promise<User>;
  withdrawFromBank(id: string, amount: number): Promise<User>;
}

export interface ShipRepository {
  findById(id: string): Promise<Ship | null>;
  findByUserId(userId: string): Promise<Ship[]>;
  findByUserIdWithUpgrades(userId: string): Promise<ShipWithUpgrades[]>;
  create(data: Partial<Ship>): Promise<Ship>;
  update(id: string, data: Partial<Ship>): Promise<Ship>;
  delete(id: string): Promise<void>;
  updateFuel(id: string, fuelChange: number): Promise<Ship>;
  updateCargo(id: string, cargoChange: number): Promise<Ship>;
  getUserActiveShip(userId: string): Promise<Ship | null>;
  upgradeShip(id: string, upgrade: any): Promise<Ship>;
  getShipUpgrades(shipId: string): Promise<any[]>;
}

export interface SectorRepository {
  findById(id: string): Promise<Sector | null>;
  findByCoordinates(x: number, y: number, z: number): Promise<Sector | null>;
  findAll(): Promise<Sector[]>;
  create(data: Partial<Sector>): Promise<Sector>;
  update(id: string, data: Partial<Sector>): Promise<Sector>;
  delete(id: string): Promise<void>;
  findNearbySectors(x: number, y: number, z: number, radius: number): Promise<Sector[]>;
  updateVisitCount(id: string): Promise<Sector>;
}

export interface GuildRepository {
  findById(id: string): Promise<Guild | null>;
  findAll(): Promise<Guild[]>;
  exists(id: string): Promise<boolean>;
  create(data: Partial<Guild>): Promise<Guild>;
  update(id: string, data: Partial<Guild>): Promise<Guild>;
  delete(id: string): Promise<void>;
  findByName(name: string): Promise<Guild | null>;
  addMember(guildId: string, userId: string, role: string): Promise<GuildMember>;
  removeMember(guildId: string, userId: string): Promise<void>;
  updateTreasury(guildId: string, amount: number): Promise<Guild>;
  findByLeaderId(leaderId: string): Promise<Guild[]>;
  getMembers(guildId: string): Promise<GuildMemberWithRelations[]>;
  updateMemberRole(guildId: string, userId: string, role: string): Promise<GuildMember>;
  findUserMembership(userId: string): Promise<GuildMemberWithRelations | null>;
  isUserMember(userId: string, guildId: string): Promise<boolean>;
  getUserRole(userId: string, guildId: string): Promise<string | null>;
  getGuildMembers(guildId: string): Promise<GuildMemberWithRelations[]>;
}

export interface AchievementRepository extends Repository<Achievement> {
  findByCategory(category: string): Promise<Achievement[]>;
  getUserAchievements(userId: string): Promise<UserAchievement[]>;
  unlockAchievement(userId: string, achievementId: string): Promise<UserAchievement>;
}

export interface ActivityRepository {
  findById(id: string): Promise<ActivityLog | null>;
  findByUserId(userId: string, limit?: number): Promise<ActivityLog[]>;
  findByType(type: string, limit?: number): Promise<ActivityLog[]>;
  create(data: Partial<ActivityLog>): Promise<ActivityLog>;
  delete(id: string): Promise<void>;
  getActivityStats(userId: string): Promise<any>;
  cleanupOldLogs(daysOld: number): Promise<number>;
}

export interface MarketRepository {
  findById(id: string): Promise<MarketListing | null>;
  findAll(): Promise<MarketListing[]>;
  exists(id: string): Promise<boolean>;
  create(data: Partial<MarketListing>): Promise<MarketListing>;
  update(id: string, data: Partial<MarketListing>): Promise<MarketListing>;
  delete(id: string): Promise<void>;
  findActiveListings(): Promise<MarketListing[]>;
  findBySeller(sellerId: string): Promise<MarketListing[]>;
  findByItemType(itemType: string): Promise<MarketListing[]>;
  createListing(listing: Omit<MarketListing, 'id' | 'createdAt'>): Promise<MarketListing>;
  cancelListing(id: string): Promise<void>;
  expireListing(id: string): Promise<MarketListing>;
  getMarketStats(): Promise<any>;
  findRecentByItem(itemId: string, limit: number): Promise<MarketListing[]>;
  findByItem(itemId: string): Promise<MarketListing[]>;
}

export interface QuestRepository {
  findById(id: string): Promise<Quest | null>;
  findAll(): Promise<Quest[]>;
  findByUser(userId: string): Promise<Quest[]>;
  findActive(): Promise<Quest[]>;
  create(data: Partial<Quest>): Promise<Quest>;
  update(id: string, data: Partial<Quest>): Promise<Quest>;
  delete(id: string): Promise<void>;
}

// Migration and seeding types
export interface MigrationResult {
  success: boolean;
  executedMigrations: string[];
  errors: string[];
  duration: number;
}

// SeedData interface for database seeding
export interface SeedData {
  users?: Partial<User>[];
  ships?: Partial<Ship>[];
  sectors?: Partial<Sector>[];
  items?: Partial<InventoryItem>[];
  guilds?: Partial<Guild>[];
  quests?: Partial<Quest>[];
}

// Database health check types
export interface DatabaseHealth {
  status: 'healthy' | 'degraded' | 'unhealthy';
  responseTime: number;
  connectionCount: number;
  activeConnections: number;
  lastMigration?: Date;
  version: string;
  uptime: number;
}