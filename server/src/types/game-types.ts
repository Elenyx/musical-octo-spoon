// Core game entity types and interfaces
// Defines the fundamental data structures for the game

export interface User {
  id: string;
  discordId: string;
  username: string;
  level: number;
  experience: number;
  credits: number;
  energy: number;
  maxEnergy: number;
  fuel: number;
  maxFuel: number;
  createdAt: Date;
  updatedAt: Date;
  lastActive: Date;
  preferences: UserPreferences;
  factionStandings?: FactionStanding[];
  // Extended optional profile fields used by the profile embed
  experienceToNext?: number;
  nextLevelReward?: { amount?: number; title?: string } | null;
  prestige?: number;
  wallet?: number;
  bank?: number;
  net?: number;
  commandsCount?: number;
  favoriteCommand?: string | null;
  pet?: string | null;
  showcase?: string | null;
  avatarUrl?: string | null;
  adventures?: any[];
  // Expanded aggregate stats
  totalSectorsExplored?: number;
  totalResourcesMined?: number;
  totalCreditsEarned?: number;
  totalEnemiesDefeated?: number;
  playtimeHours?: number;
  bundlesCompleted?: number;
  badgesUnlocked?: number;
  itemsCollected?: number;
}

export interface UserPreferences {
  notifications: boolean;
  publicProfile: boolean;
  autoExplore: boolean;
  theme: 'light' | 'dark' | 'auto';
}

export interface Ship {
  id: string;
  userId: string;
  name: string;
  type: ShipType;
  level: number;
  experience: number;
  health: number;
  maxHealth: number;
  fuel: number;
  maxFuel: number;
  cargoCapacity: number;
  currentCargo: number;
  upgrades: ShipUpgrade[];
  createdAt: Date;
  updatedAt: Date;
}

export type ShipType =
  | 'scout'
  | 'fighter'
  | 'freighter'
  | 'explorer'
  | 'battlecruiser'
  | 'flagship';

export interface ShipUpgrade {
  type: 'engine' | 'weapons' | 'shields' | 'cargo' | 'sensors';
  level: number;
  bonus: number;
}

export interface Sector {
  id: string;
  name: string;
  coordinates: Coordinates;
  type: SectorType;
  dangerLevel: number;
  resources: Resource[];
  creatures: Creature[];
  discoveredBy?: string;
  discoveredAt?: Date;
  lastVisited?: Date;
  visitCount: number;
}

export type SectorType =
  | 'empty'
  | 'asteroid_field'
  | 'nebula'
  | 'planetary_system'
  | 'space_station'
  | 'wormhole'
  | 'anomaly';

export interface Coordinates {
  x: number;
  y: number;
  z: number;
}

export interface Resource {
  id: string;
  type: ResourceType;
  amount: number;
  quality: ResourceQuality;
  extractionDifficulty: number;
}

export type ResourceType =
  | 'nexium'
  | 'iron'
  | 'carbon'
  | 'titanium'
  | 'gold'
  | 'uranium'
  | 'crystals'
  | 'organic_matter';

export type ResourceQuality = 'poor' | 'standard' | 'good' | 'excellent' | 'pristine';

export interface Creature {
  id: string;
  name: string;
  type: CreatureType;
  level: number;
  health: number;
  attack: number;
  defense: number;
  specialAbility: string;
  lootTable: LootItem[];
  behavior: CreatureBehavior;
}

export type CreatureType =
  | 'beast'
  | 'insectoid'
  | 'energy'
  | 'mechanical'
  | 'alien'
  | 'undead'
  | 'elemental';

export type CreatureBehavior =
  | 'passive'
  | 'aggressive'
  | 'territorial'
  | 'migratory'
  | 'pack_hunter';

export interface LootItem {
  itemId: string;
  name: string;
  dropRate: number;
  minQuantity: number;
  maxQuantity: number;
}

export interface InventoryItem {
  id: string;
  userId: string;
  itemId: string;
  name: string;
  type: ItemType;
  quantity: number;
  quality: ItemQuality;
  durability?: number;
  maxDurability?: number;
  metadata?: Record<string, any>;
  acquiredAt: Date;
}

export type ItemType =
  | 'resource'
  | 'weapon'
  | 'armor'
  | 'tool'
  | 'consumable'
  | 'ship_part'
  | 'artifact'
  | 'cosmetic';

export type ItemQuality =
  | 'common'
  | 'uncommon'
  | 'rare'
  | 'epic'
  | 'legendary'
  | 'mythical';

export interface MarketListing {
  id: string;
  sellerId: string;
  itemId: string;
  itemName: string;
  quantity: number;
  pricePerUnit: number;
  totalPrice: number;
  listingType: 'sell' | 'buy';
  createdAt: Date;
  expiresAt?: Date;
  isActive: boolean;
}

export interface Guild {
  id: string;
  name: string;
  description: string;
  leaderId: string;
  memberCount: number;
  maxMembers: number;
  level: number;
  experience: number;
  treasury: number;
  reputation: number;
  createdAt: Date;
  settings: GuildSettings;
}

export interface GuildSettings {
  isPublic: boolean;
  autoAcceptMembers: boolean;
  minimumLevel: number;
  taxRate: number;
  allowPvp: boolean;
}

export interface GuildMember {
  id: string;
  guildId: string;
  userId: string;
  role: GuildRole;
  joinedAt: Date;
  contribution: number;
  lastActive: Date;
}

export type GuildRole =
  | 'leader'
  | 'officer'
  | 'member'
  | 'recruit';

export type FactionType =
  | 'united_earth_federation'
  | 'solar_corporation'
  | 'nexium_miners_guild'
  | 'free_traders_alliance'
  | 'pirate_clans'
  | 'ancient_aliens';

export interface FactionStanding {
  faction: FactionType;
  reputation: number;
  level: 'hostile' | 'unfriendly' | 'neutral' | 'friendly' | 'honored' | 'exalted';
  lastUpdated: Date;
}

export interface Quest {
  id: string;
  title: string;
  description: string;
  type: QuestType;
  objectives: QuestObjective[];
  rewards: QuestReward[];
  timeLimit?: number;
  prerequisites?: QuestPrerequisite[];
  isActive: boolean;
  createdAt: Date;
}

export type QuestType =
  | 'exploration'
  | 'combat'
  | 'collection'
  | 'crafting'
  | 'social'
  | 'daily'
  | 'weekly'
  | 'achievement';

export interface QuestObjective {
  id: string;
  description: string;
  type: 'kill' | 'collect' | 'explore' | 'craft' | 'trade' | 'social';
  target: string;
  current: number;
  required: number;
  isCompleted: boolean;
}

export interface QuestReward {
  type: 'credits' | 'experience' | 'item' | 'ship_upgrade' | 'title';
  value: number | string;
  quantity?: number;
}

export interface QuestPrerequisite {
  type: 'level' | 'quest' | 'item' | 'achievement';
  value: number | string;
}

// Activity and progression types
export interface ActivityLog {
  id: string;
  userId: string;
  type: ActivityType;
  description: string;
  metadata?: Record<string, any>;
  createdAt: Date;
}

export type ActivityType =
  | 'exploration'
  | 'combat'
  | 'mining'
  | 'crafting'
  | 'trading'
  | 'guild'
  | 'achievement'
  | 'quest';

export interface Achievement {
  id: string;
  name: string;
  description: string;
  category: AchievementCategory;
  icon: string;
  requirements: AchievementRequirement[];
  rewards: AchievementReward[];
  isHidden: boolean;
  createdAt: Date;
}

export type AchievementCategory =
  | 'exploration'
  | 'combat'
  | 'economy'
  | 'crafting'
  | 'social'
  | 'collection'
  | 'special';

export interface AchievementRequirement {
  type: 'stat' | 'action' | 'item' | 'level';
  target: string;
  value: number;
}

export interface AchievementReward {
  type: 'title' | 'item' | 'credits' | 'experience';
  value: string | number;
}

// Game state and session types
export interface GameSession {
  id: string;
  userId: string;
  startTime: Date;
  lastActivity: Date;
  currentSector?: string;
  activeQuests: string[];
  temporaryBuffs: Buff[];
  isActive: boolean;
}

export interface Buff {
  id: string;
  name: string;
  type: BuffType;
  value: number;
  duration: number; // in milliseconds
  appliedAt: Date;
  expiresAt: Date;
}

export type BuffType =
  | 'damage_boost'
  | 'defense_boost'
  | 'energy_regen'
  | 'fuel_efficiency'
  | 'luck_boost'
  | 'experience_boost';