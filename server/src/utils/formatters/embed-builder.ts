// Discord embed builders for consistent UI across the bot
// Provides standardized embed formats for different types of content

import { EmbedBuilder, ColorResolvable } from 'discord.js';
import { formatCredits, formatExperience, formatFuel, formatCargo, formatHealth, formatLevel, formatQuality } from './number-formatter';
import { formatRelativeTime, formatDuration, formatLastActive } from './time-formatter';

// Color constants for consistent theming
export const EMBED_COLORS = {
  PRIMARY: 0x5865f2,      // Discord blurple
  SUCCESS: 0x00ff00,      // Green
  ERROR: 0xff0000,        // Red
  WARNING: 0xffff00,      // Yellow
  INFO: 0x0099ff,         // Blue
  ECONOMY: 0xffd700,      // Gold
  EXPLORATION: 0x8a2be2,  // Blue violet
  COMBAT: 0xdc143c,       // Crimson
  QUEST: 0xff6347,        // Tomato
  GUILD: 0x32cd32,        // Lime green
  RARITY_COMMON: 0x808080,    // Gray
  RARITY_UNCOMMON: 0x00ff00,  // Green
  RARITY_RARE: 0x0080ff,      // Blue
  RARITY_EPIC: 0x8000ff,      // Purple
  RARITY_LEGENDARY: 0xffd700, // Gold
  RARITY_MYTHICAL: 0xff1493   // Deep pink
} as const;

/**
 * Create a standard user profile embed
 */
export function createUserProfileEmbed(user: {
  username: string;
  level: number;
  experience: number;
  credits: number;
  energy: number;
  maxEnergy: number;
  fuel: number;
  maxFuel: number;
  lastActive: Date;
  ships?: number;
  achievements?: number;
  guildName?: string;
}): EmbedBuilder {
  const embed = new EmbedBuilder()
    .setTitle(`👤 ${user.username}'s Profile`)
    .setColor(EMBED_COLORS.PRIMARY)
    .addFields([
      {
        name: '📊 Stats',
        value: [
          formatLevel(user.level),
          formatExperience(user.experience),
          formatCredits(user.credits)
        ].join('\n'),
        inline: true
      },
      {
        name: '⚡ Resources',
        value: [
          `Energy: ${user.energy}/${user.maxEnergy}`,
          formatFuel(user.fuel, user.maxFuel)
        ].join('\n'),
        inline: true
      },
      {
        name: '🏆 Achievements',
        value: [
          `Ships: ${user.ships || 0}`,
          `Achievements: ${user.achievements || 0}`,
          user.guildName ? `Guild: ${user.guildName}` : 'No Guild'
        ].join('\n'),
        inline: true
      }
    ])
    .setFooter({ text: `Last active: ${formatLastActive(user.lastActive)}` });

  return embed;
}

/**
 * Create a ship status embed
 */
export function createShipEmbed(ship: {
  name: string;
  type: string;
  level: number;
  experience: number;
  health: number;
  maxHealth: number;
  fuel: number;
  maxFuel: number;
  cargoCapacity: number;
  currentCargo: number;
  upgrades?: Array<{ type: string; level: number; bonus: number }>;
}): EmbedBuilder {
  const embed = new EmbedBuilder()
    .setTitle(`🚀 ${ship.name}`)
    .setDescription(`**${ship.type}** - ${formatLevel(ship.level)}`)
    .setColor(EMBED_COLORS.EXPLORATION)
    .addFields([
      {
        name: '❤️ Health',
        value: formatHealth(ship.health, ship.maxHealth),
        inline: true
      },
      {
        name: '⛽ Fuel',
        value: formatFuel(ship.fuel, ship.maxFuel),
        inline: true
      },
      {
        name: '📦 Cargo',
        value: formatCargo(ship.currentCargo, ship.cargoCapacity),
        inline: true
      }
    ]);

  if (ship.upgrades && ship.upgrades.length > 0) {
    const upgradeText = ship.upgrades
      .map(upgrade => `${upgrade.type}: +${upgrade.bonus.toFixed(1)} (Lv.${upgrade.level})`)
      .join('\n');
    embed.addFields({
      name: '🔧 Upgrades',
      value: upgradeText,
      inline: false
    });
  }

  return embed;
}

/**
 * Create a sector exploration embed
 */
export function createSectorEmbed(sector: {
  name: string;
  coordinates: { x: number; y: number; z: number };
  type: string;
  dangerLevel: number;
  resources?: Array<{ name: string; quality: string; amount: number }>;
  creatures?: Array<{ name: string; level: number; danger: string }>;
  discoveredBy?: string;
  visitCount: number;
}): EmbedBuilder {
  const embed = new EmbedBuilder()
    .setTitle(`🌌 ${sector.name}`)
    .setDescription(`**${sector.type}** sector at (${sector.coordinates.x}, ${sector.coordinates.y}, ${sector.coordinates.z})`)
    .setColor(getSectorColor(sector.type));

  // Danger level indicator
  const dangerEmoji = sector.dangerLevel >= 8 ? '🔴' : sector.dangerLevel >= 5 ? '🟠' : '🟢';
  embed.addFields({
    name: `${dangerEmoji} Danger Level`,
    value: `${sector.dangerLevel}/10`,
    inline: true
  });

  if (sector.resources && sector.resources.length > 0) {
    const resourceText = sector.resources
      .slice(0, 5) // Limit to 5 resources
      .map(r => `${formatQuality(r.quality)} ${r.name} (${r.amount})`)
      .join('\n');
    embed.addFields({
      name: '💎 Resources',
      value: resourceText,
      inline: false
    });
  }

  if (sector.creatures && sector.creatures.length > 0) {
    const creatureText = sector.creatures
      .slice(0, 3) // Limit to 3 creatures
      .map(c => `${c.name} (Lv.${c.level}) - ${c.danger}`)
      .join('\n');
    embed.addFields({
      name: '👾 Creatures',
      value: creatureText,
      inline: false
    });
  }

  const footerText = sector.discoveredBy
    ? `Discovered by ${sector.discoveredBy} • Visited ${sector.visitCount} times`
    : `Visited ${sector.visitCount} times`;

  embed.setFooter({ text: footerText });

  return embed;
}

/**
 * Create an inventory embed
 */
export function createInventoryEmbed(userId: string, items: Array<{
  name: string;
  type: string;
  quantity: number;
  quality: string;
  durability?: number;
  maxDurability?: number;
}>, page: number = 1, totalPages: number = 1): EmbedBuilder {
  const embed = new EmbedBuilder()
    .setTitle('🎒 Inventory')
    .setColor(EMBED_COLORS.INFO);

  if (items.length === 0) {
    embed.setDescription('Your inventory is empty.');
    return embed;
  }

  const itemText = items
    .map(item => {
      const qualityEmoji = formatQuality(item.quality);
      const durability = item.durability && item.maxDurability
        ? ` (${item.durability}/${item.maxDurability})`
        : '';
      return `${qualityEmoji} ${item.name} x${item.quantity}${durability}`;
    })
    .join('\n');

  embed.setDescription(itemText);

  if (totalPages > 1) {
    embed.setFooter({ text: `Page ${page}/${totalPages}` });
  }

  return embed;
}

/**
 * Create a market listing embed
 */
export function createMarketEmbed(listings: Array<{
  itemName: string;
  quantity: number;
  pricePerUnit: number;
  totalPrice: number;
  sellerName: string;
  listingType: 'SELL' | 'BUY';
  expiresAt?: Date;
}>, title: string = '🏪 Market Listings'): EmbedBuilder {
  const embed = new EmbedBuilder()
    .setTitle(title)
    .setColor(EMBED_COLORS.ECONOMY);

  if (listings.length === 0) {
    embed.setDescription('No listings available.');
    return embed;
  }

  const listingText = listings
    .slice(0, 10) // Limit to 10 listings
    .map(listing => {
      const typeEmoji = listing.listingType === 'SELL' ? '📤' : '📥';
      const expiry = listing.expiresAt ? ` • Expires ${formatRelativeTime(listing.expiresAt)}` : '';
      return `${typeEmoji} ${listing.itemName} x${listing.quantity} - ${formatCredits(listing.pricePerUnit)} each by ${listing.sellerName}${expiry}`;
    })
    .join('\n');

  embed.setDescription(listingText);

  return embed;
}

/**
 * Create a quest embed
 */
export function createQuestEmbed(quest: {
  title: string;
  description: string;
  type: string;
  objectives: any;
  rewards: any;
  timeLimit?: number;
  progress?: number;
  isCompleted?: boolean;
}): EmbedBuilder {
  const embed = new EmbedBuilder()
    .setTitle(`📋 ${quest.title}`)
    .setDescription(quest.description)
    .setColor(quest.isCompleted ? EMBED_COLORS.SUCCESS : EMBED_COLORS.QUEST);

  embed.addFields({
    name: '🎯 Type',
    value: quest.type,
    inline: true
  });

  if (quest.timeLimit) {
    embed.addFields({
      name: '⏰ Time Limit',
      value: formatDuration(quest.timeLimit),
      inline: true
    });
  }

  if (quest.objectives) {
    const objectivesText = formatQuestObjectives(quest.objectives);
    embed.addFields({
      name: '📝 Objectives',
      value: objectivesText,
      inline: false
    });
  }

  if (quest.rewards) {
    const rewardsText = formatQuestRewards(quest.rewards);
    embed.addFields({
      name: '🎁 Rewards',
      value: rewardsText,
      inline: false
    });
  }

  if (quest.progress !== undefined) {
    const progressBar = createProgressBar(quest.progress, 10);
    embed.addFields({
      name: '📊 Progress',
      value: `${progressBar} ${Math.round(quest.progress * 100)}%`,
      inline: false
    });
  }

  return embed;
}

/**
 * Create a combat result embed
 */
export function createCombatEmbed(result: {
  attackerName: string;
  defenderName: string;
  winner: string;
  damage: number;
  attackerHealth: number;
  defenderHealth: number;
  rewards?: { credits?: number; experience?: number; items?: string[] };
  log: string[];
}): EmbedBuilder {
  const embed = new EmbedBuilder()
    .setTitle('⚔️ Combat Result')
    .setColor(result.winner === result.attackerName ? EMBED_COLORS.SUCCESS : EMBED_COLORS.ERROR);

  embed.addFields([
    {
      name: '👊 Attacker',
      value: `${result.attackerName}\n❤️ ${result.attackerHealth}`,
      inline: true
    },
    {
      name: '🛡️ Defender',
      value: `${result.defenderName}\n❤️ ${result.defenderHealth}`,
      inline: true
    },
    {
      name: '🏆 Winner',
      value: result.winner,
      inline: true
    }
  ]);

  if (result.log.length > 0) {
    const logText = result.log.slice(-5).join('\n'); // Last 5 actions
    embed.addFields({
      name: '📜 Combat Log',
      value: `\`\`\`\n${logText}\n\`\`\``,
      inline: false
    });
  }

  if (result.rewards) {
    const rewardsText = [];
    if (result.rewards.credits) rewardsText.push(formatCredits(result.rewards.credits));
    if (result.rewards.experience) rewardsText.push(formatExperience(result.rewards.experience));
    if (result.rewards.items && result.rewards.items.length > 0) {
      rewardsText.push(`Items: ${result.rewards.items.join(', ')}`);
    }

    if (rewardsText.length > 0) {
      embed.addFields({
        name: '🎁 Rewards',
        value: rewardsText.join('\n'),
        inline: false
      });
    }
  }

  return embed;
}

/**
 * Create an error embed
 */
export function createErrorEmbed(title: string, description: string): EmbedBuilder {
  return new EmbedBuilder()
    .setTitle(`❌ ${title}`)
    .setDescription(description)
    .setColor(EMBED_COLORS.ERROR);
}

/**
 * Create a success embed
 */
export function createSuccessEmbed(title: string, description: string): EmbedBuilder {
  return new EmbedBuilder()
    .setTitle(`✅ ${title}`)
    .setDescription(description)
    .setColor(EMBED_COLORS.SUCCESS);
}

/**
 * Create an info embed
 */
export function createInfoEmbed(title: string, description: string): EmbedBuilder {
  return new EmbedBuilder()
    .setTitle(`ℹ️ ${title}`)
    .setDescription(description)
    .setColor(EMBED_COLORS.INFO);
}

/**
 * Create a guild information embed
 */
export function createGuildEmbed(guild: {
  name: string;
  description?: string;
  leader: string;
  memberCount: number;
  maxMembers: number;
  level: number;
  treasury: number;
  reputation: number;
  experience: number;
  createdAt: Date;
}): EmbedBuilder {
  const embed = new EmbedBuilder()
    .setTitle(`🏢 ${guild.name}`)
    .setColor(EMBED_COLORS.GUILD)
    .setDescription(guild.description || 'A space corporation exploring the galaxy.')
    .addFields([
      { name: '👑 Leader', value: guild.leader, inline: true },
      { name: '👥 Members', value: `${guild.memberCount}/${guild.maxMembers}`, inline: true },
      { name: '⭐ Level', value: guild.level.toString(), inline: true },
      { name: '💰 Treasury', value: `${guild.treasury.toLocaleString()} credits`, inline: true },
      { name: '🏆 Reputation', value: guild.reputation.toString(), inline: true },
      { name: '📊 Experience', value: `${guild.experience.toLocaleString()} XP`, inline: true }
    ])
    .setFooter({ text: `Created ${guild.createdAt.toLocaleDateString()}` });

  return embed;
}

// Helper functions

function getSectorColor(sectorType: string): ColorResolvable {
  const colorMap: Record<string, ColorResolvable> = {
    'EMPTY': EMBED_COLORS.RARITY_COMMON,
    'ASTEROID_FIELD': EMBED_COLORS.WARNING,
    'NEBULA': EMBED_COLORS.RARITY_EPIC,
    'PLANETARY_SYSTEM': EMBED_COLORS.EXPLORATION,
    'SPACE_STATION': EMBED_COLORS.INFO,
    'WORMHOLE': EMBED_COLORS.RARITY_MYTHICAL,
    'ANOMALY': EMBED_COLORS.ERROR
  };

  return colorMap[sectorType] || EMBED_COLORS.PRIMARY;
}

function formatQuestObjectives(objectives: any): string {
  if (typeof objectives === 'string') return objectives;
  if (Array.isArray(objectives)) {
    return objectives.map((obj, i) => `${i + 1}. ${obj}`).join('\n');
  }
  return 'Complete quest objectives';
}

function formatQuestRewards(rewards: any): string {
  if (typeof rewards === 'string') return rewards;
  if (Array.isArray(rewards)) {
    return rewards.join(', ');
  }
  if (typeof rewards === 'object') {
    const parts = [];
    if (rewards.credits) parts.push(formatCredits(rewards.credits));
    if (rewards.experience) parts.push(formatExperience(rewards.experience));
    if (rewards.items) parts.push(`Items: ${rewards.items.join(', ')}`);
    return parts.join('\n');
  }
  return 'Various rewards';
}

function createProgressBar(progress: number, length: number = 10): string {
  const filled = Math.round(progress * length);
  const empty = length - filled;
  return '█'.repeat(filled) + '░'.repeat(empty);
}