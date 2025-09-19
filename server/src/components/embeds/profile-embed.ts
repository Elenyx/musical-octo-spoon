// Profile embed components
// Provides rich embeds for user profiles, stats, and achievements

import { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } from 'discord.js';
import { User, Ship, InventoryItem, Achievement } from '@/types/game-types';
import { UserAchievement } from '@/types/database-types';
import { EMBED_COLORS } from '@/utils/formatters/embed-builder';
import { formatCredits, formatExperience, formatLevel } from '@/utils/formatters/number-formatter';
import { formatRelativeTime, formatLastActive } from '@/utils/formatters/time-formatter';
import { logger } from '@/utils/logger';

/**
 * Create a user profile overview embed
 */
export function createUserProfileEmbed(user: User & {
  ships?: Ship[];
  achievements?: UserAchievement[];
  guildName?: string;
  rank?: number;
}): EmbedBuilder {
  const embed = new EmbedBuilder()
    .setTitle(`👤 ${user.username}'s Profile`)
    .setColor(getUserColor(user.level))
    .setDescription(`Level ${user.level} Space Explorer`);

  // Basic stats
  embed.addFields([
    {
      name: '📊 Stats',
      value: [
        `**Level:** ${formatLevel(user.level)}`,
        `**Experience:** ${formatExperience(user.experience)}`,
        `**Credits:** ${formatCredits(user.credits)}`,
        `**Energy:** ${user.energy}/${user.maxEnergy} ⚡`,
        `**Fuel:** ${user.fuel}/${user.maxFuel} ⛽`
      ].join('\n'),
      inline: true
    },
    {
      name: '⏰ Activity',
      value: [
        `**Last Active:** ${formatLastActive(user.lastActive)}`,
        `**Member Since:** ${formatRelativeTime(user.createdAt)}`,
        user.rank ? `**Rank:** #${user.rank}` : ''
      ].filter(Boolean).join('\n'),
      inline: true
    }
  ]);

  // Ship information
  if (user.ships && user.ships.length > 0) {
    const primaryShip = user.ships[0]; // Assume first ship is primary
    if (primaryShip) {
      embed.addFields({
        name: '🚀 Primary Ship',
        value: [
          `**Name:** ${primaryShip.name}`,
          `**Type:** ${primaryShip.type}`,
          `**Level:** ${primaryShip.level}`,
          `**Health:** ${primaryShip.health}/${primaryShip.maxHealth} ❤️`,
          `**Cargo:** ${primaryShip.currentCargo}/${primaryShip.cargoCapacity} 📦`
        ].join('\n'),
        inline: false
      });
    }
  }

  // Guild information
  if (user.guildName) {
    embed.addFields({
      name: '🏰 Guild',
      value: `**${user.guildName}**`,
      inline: true
    });
  }

  // Achievement summary
  if (user.achievements && user.achievements.length > 0) {
    const completedCount = user.achievements.filter(a => a.unlockedAt).length;
    embed.addFields({
      name: '🏆 Achievements',
      value: `**${completedCount}/${user.achievements.length}** completed`,
      inline: true
    });
  }

  embed.setFooter({
    text: 'Use profile commands to view detailed information',
    iconURL: 'https://cdn.discordapp.com/emojis/profile.webp'
  });

  return embed;
}

/**
 * Create a detailed user stats embed
 */
export function createUserStatsEmbed(user: User & {
  totalSectorsExplored?: number;
  totalResourcesMined?: number;
  totalCreditsEarned?: number;
  totalEnemiesDefeated?: number;
  favoriteShipType?: string;
  playtimeHours?: number;
}): EmbedBuilder {
  const embed = new EmbedBuilder()
    .setTitle(`📈 ${user.username}'s Statistics`)
    .setColor(EMBED_COLORS.INFO)
    .setDescription(`Detailed gameplay statistics`);

  embed.addFields([
    {
      name: '🌌 Exploration',
      value: [
        `**Sectors Explored:** ${(user.totalSectorsExplored || 0).toLocaleString()}`,
        `**Resources Mined:** ${(user.totalResourcesMined || 0).toLocaleString()}`,
        `**Favorite Ship:** ${user.favoriteShipType || 'None'}`,
        `**Playtime:** ${(user.playtimeHours || 0).toLocaleString()} hours`
      ].join('\n'),
      inline: true
    },
    {
      name: '⚔️ Combat',
      value: [
        `**Enemies Defeated:** ${(user.totalEnemiesDefeated || 0).toLocaleString()}`,
        `**Ships Destroyed:** 0`, // Placeholder
        `**Damage Dealt:** 0`, // Placeholder
        `**Survival Rate:** 0%` // Placeholder
      ].join('\n'),
      inline: true
    },
    {
      name: '💰 Economy',
      value: [
        `**Total Credits Earned:** ${formatCredits(user.totalCreditsEarned || 0)}`,
        `**Trading Volume:** ${formatCredits(0)}`, // Placeholder
        `**Items Crafted:** 0`, // Placeholder
        `**Market Transactions:** 0` // Placeholder
      ].join('\n'),
      inline: true
    }
  ]);

  return embed;
}

/**
 * Create a ship details embed
 */
export function createShipDetailsEmbed(ship: Ship & {
  upgrades?: Array<{ name: string; level: number; effect: string }>;
  missionsCompleted?: number;
  totalDistance?: number;
}): EmbedBuilder {
  const embed = new EmbedBuilder()
    .setTitle(`🚀 ${ship.name}`)
    .setColor(getShipColor(ship.type))
    .setDescription(`${ship.type} - Level ${ship.level}`);

  embed.addFields([
    {
      name: '📊 Ship Stats',
      value: [
        `**Health:** ${ship.health}/${ship.maxHealth} ❤️`,
        `**Fuel:** ${ship.fuel}/${ship.maxFuel} ⛽`,
        `**Cargo:** ${ship.currentCargo}/${ship.cargoCapacity} 📦`,
        `**Experience:** ${formatExperience(ship.experience)}`
      ].join('\n'),
      inline: true
    },
    {
      name: '⚙️ Performance',
      value: [
        `**Missions Completed:** ${(ship.missionsCompleted || 0).toLocaleString()}`,
        `**Total Distance:** ${(ship.totalDistance || 0).toLocaleString()} units`,
        `**Efficiency:** 0%`, // Placeholder
        `**Upgrade Slots:** ${ship.upgrades?.length || 0}/10`
      ].join('\n'),
      inline: true
    }
  ]);

  // Upgrades section
  if (ship.upgrades && ship.upgrades.length > 0) {
    const upgradesText = ship.upgrades
      .slice(0, 5) // Limit for embed size
      .map(upgrade =>
        `**${upgrade.type.toUpperCase()}** (Lv.${upgrade.level})\n+${upgrade.bonus}% bonus`
      )
      .join('\n\n');

    embed.addFields({
      name: '🔧 Upgrades',
      value: upgradesText,
      inline: false
    });
  }

  embed.setFooter({
    text: 'Use ship commands to manage upgrades and repairs',
    iconURL: 'https://cdn.discordapp.com/emojis/ship.webp'
  });

  return embed;
}

/**
 * Create an inventory embed
 */
export function createInventoryEmbed(
  items: InventoryItem[],
  category: string = 'all',
  page: number = 1,
  totalPages: number = 1
): EmbedBuilder {
  const embed = new EmbedBuilder()
    .setTitle(`🎒 Inventory ${category !== 'all' ? `- ${category}` : ''}`)
    .setColor(EMBED_COLORS.PRIMARY)
    .setDescription(`Your collected items and resources`);

  if (items.length === 0) {
    embed.addFields({
      name: '📦 Empty',
      value: `No ${category} items in your inventory.`,
      inline: false
    });
  } else {
    // Group items by type for better organization
    const groupedItems = items.reduce((groups, item) => {
      const type = item.type;
      if (!groups[type]) {
        groups[type] = [];
      }
      groups[type]!.push(item);
      return groups;
    }, {} as Record<string, InventoryItem[]>);

    Object.entries(groupedItems).forEach(([type, typeItems]) => {
      const itemsText = typeItems
        .slice(0, 3) // Limit items per type
        .map(item => formatInventoryItem(item))
        .join('\n');

      embed.addFields({
        name: `${getItemTypeEmoji(type)} ${type.charAt(0).toUpperCase() + type.slice(1)}`,
        value: itemsText,
        inline: true
      });
    });
  }

  embed.setFooter({
    text: `Page ${page}/${totalPages} • Total items: ${items.length}`,
    iconURL: 'https://cdn.discordapp.com/emojis/inventory.webp'
  });

  return embed;
}

/**
 * Create an achievements embed
 */
export function createAchievementsEmbed(
  achievements: (Achievement & { completedAt?: Date; progress?: number })[],
  category: string = 'all',
  page: number = 1,
  totalPages: number = 1
): EmbedBuilder {
  const embed = new EmbedBuilder()
    .setTitle(`🏆 Achievements ${category !== 'all' ? `- ${category}` : ''}`)
    .setColor(EMBED_COLORS.QUEST)
    .setDescription(`Your accomplishments and milestones`);

  if (achievements.length === 0) {
    embed.addFields({
      name: '📜 No Achievements',
      value: `No ${category} achievements available.`,
      inline: false
    });
  } else {
    const completed = achievements.filter(a => a.completedAt);
    const inProgress = achievements.filter(a => !a.completedAt && a.progress);

    if (completed.length > 0) {
      const completedText = completed
        .slice(0, 3)
        .map(achievement =>
          `${getAchievementEmoji(achievement.category)} **${achievement.name}**\n` +
          `✅ Completed ${formatRelativeTime(achievement.completedAt!)}`
        )
        .join('\n\n');

      embed.addFields({
        name: '✅ Completed',
        value: completedText,
        inline: false
      });
    }

    if (inProgress.length > 0) {
      const progressText = inProgress
        .slice(0, 3)
        .map(achievement =>
          `${getAchievementEmoji(achievement.category)} **${achievement.name}**\n` +
          `📊 Progress: ${achievement.progress || 0}%`
        )
        .join('\n\n');

      embed.addFields({
        name: '📈 In Progress',
        value: progressText,
        inline: false
      });
    }

    // Summary
    embed.addFields({
      name: '📊 Summary',
      value: [
        `**Completed:** ${completed.length}/${achievements.length}`,
        `**Completion Rate:** ${Math.round((completed.length / achievements.length) * 100)}%`
      ].join('\n'),
      inline: true
    });
  }

  embed.setFooter({
    text: `Page ${page}/${totalPages} • Keep exploring to unlock more achievements!`,
    iconURL: 'https://cdn.discordapp.com/emojis/achievement.webp'
  });

  return embed;
}

/**
 * Create a leaderboard embed
 */
export function createLeaderboardEmbed(
  leaderboard: Array<{
    rank: number;
    username: string;
    level: number;
    credits: number;
    achievementCount?: number;
  }>,
  type: 'level' | 'credits' | 'achievements' = 'level',
  userRank?: number
): EmbedBuilder {
  const embed = new EmbedBuilder()
    .setTitle(`🏅 Leaderboard - ${type.charAt(0).toUpperCase() + type.slice(1)}`)
    .setColor(EMBED_COLORS.GUILD)
    .setDescription(`Top players ranked by ${type}`);

  if (leaderboard.length === 0) {
    embed.addFields({
      name: '📊 No Data',
      value: 'No leaderboard data available.',
      inline: false
    });
  } else {
    const leaderboardText = leaderboard
      .slice(0, 10)
      .map(entry => {
        const medal = entry.rank <= 3 ? getMedalEmoji(entry.rank) : `**${entry.rank}.**`;
        const stats = type === 'level' ? `Level ${entry.level}` :
                     type === 'credits' ? formatCredits(entry.credits) :
                     `${entry.achievementCount || 0} achievements`;

        return `${medal} **${entry.username}** - ${stats}`;
      })
      .join('\n');

    embed.addFields({
      name: '🥇 Rankings',
      value: leaderboardText,
      inline: false
    });

    if (userRank) {
      embed.addFields({
        name: '📍 Your Rank',
        value: `You are ranked **#${userRank}** ${type === 'level' ? 'by level' : type === 'credits' ? 'by credits' : 'by achievements'}`,
        inline: false
      });
    }
  }

  return embed;
}

// Helper functions

function getUserColor(level: number): number {
  if (level >= 50) return EMBED_COLORS.RARITY_MYTHICAL;
  if (level >= 40) return EMBED_COLORS.RARITY_LEGENDARY;
  if (level >= 30) return EMBED_COLORS.RARITY_EPIC;
  if (level >= 20) return EMBED_COLORS.RARITY_RARE;
  if (level >= 10) return EMBED_COLORS.RARITY_UNCOMMON;
  return EMBED_COLORS.RARITY_COMMON;
}

function getShipColor(type: string): number {
  const colors: Record<string, number> = {
    scout: EMBED_COLORS.EXPLORATION,
    fighter: EMBED_COLORS.COMBAT,
    freighter: EMBED_COLORS.ECONOMY,
    explorer: EMBED_COLORS.RARITY_RARE
  };
  return colors[type] || EMBED_COLORS.PRIMARY;
}

function getItemTypeEmoji(type: string): string {
  const emojis: Record<string, string> = {
    resource: '💎',
    weapon: '⚔️',
    armor: '🛡️',
    tool: '🔧',
    consumable: '🧪',
    ship_part: '🚀',
    artifact: '🏺',
    cosmetic: '✨'
  };
  return emojis[type] || '📦';
}

function getAchievementEmoji(category: string): string {
  const emojis: Record<string, string> = {
    exploration: '🌌',
    combat: '⚔️',
    economy: '💰',
    crafting: '🔨',
    social: '👥',
    collection: '📚',
    special: '⭐'
  };
  return emojis[category] || '🏆';
}

function getMedalEmoji(rank: number): string {
  switch (rank) {
    case 1: return '🥇';
    case 2: return '🥈';
    case 3: return '🥉';
    default: return `**${rank}.**`;
  }
}

function formatInventoryItem(item: InventoryItem): string {
  const qualityEmoji = getQualityEmoji(item.quality);
  const durability = item.durability && item.maxDurability
    ? ` (${item.durability}/${item.maxDurability})`
    : '';

  return `${qualityEmoji} **${item.name}** x${item.quantity}${durability}`;
}

function getQualityEmoji(quality: string): string {
  const emojis: Record<string, string> = {
    common: '⚪',
    uncommon: '🟢',
    rare: '🔵',
    epic: '🟣',
    legendary: '🟡',
    mythical: '🔴'
  };
  return emojis[quality] || '⚪';
}