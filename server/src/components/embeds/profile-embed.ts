import { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } from 'discord.js';
import { User, Ship, InventoryItem, Achievement } from '@/types/game-types';
import { UserAchievement, UserWithRelations } from '@/types/database-types';
import { EMBED_COLORS } from '@/utils/formatters/embed-builder';
import { formatCredits, formatExperience, formatLevel } from '@/utils/formatters/number-formatter';
import { formatRelativeTime, formatLastActive } from '@/utils/formatters/time-formatter';
import { logger } from '@/utils/logger';
import { UpgradeCalculator } from '@/services/ship/upgrade-calculator';
import { ShipRepositoryImpl } from '@/database/repositories/ship-repository';
import prisma from '@/database/client';

/**
 * Extended user type with computed properties for profile display
 */
type UserProfileData = UserWithRelations & {
  // Computed properties
  avatarUrl?: string;
  uniqueItems?: number;
  totalItems?: number;
  itemsWorth?: number;
  commandsCount?: number;
  favoriteCommand?: string | null;
  pet?: any;
  showcase?: any;
  adventures?: any[];
  experienceToNext?: number;
  nextLevelReward?: { amount: number };
  prestige?: number;
  bundlesCompleted?: number;
  badgesUnlocked?: number;
  itemsCollected?: number;
  wallet?: number;
  bank?: number;
  net?: number;
};

/**
 * Create a user profile overview embed
 */
export function createUserProfileEmbed(user: UserProfileData): EmbedBuilder {
  // Optional extended properties (kept optional for compatibility)
  const wallet = user.wallet ?? undefined;
  const bank = user.bank ?? undefined;
  const net = user.net ?? undefined;
  const uniqueItems = user.uniqueItems ?? (user.inventory ? new Set(user.inventory.map(i => i.itemId ?? i.name)).size : 0);
  const totalItems = user.totalItems ?? (user.inventory?.length ?? 0);
  const itemsWorth = user.itemsWorth ?? (user.inventory?.reduce((sum, item) => {
    const worth = (item as any).worth || ((item.metadata as any)?.worth) || 0;
    return sum + Number(worth);
  }, 0) ?? 0);
  const commandsCount = user.commandsCount ?? undefined;
  const favoriteCommand = user.favoriteCommand ?? undefined;
  const showcase = user.showcase ?? 'No showcase';
  const avatarUrl = user.avatarUrl ?? undefined;

  const authorOptions: { name: string; iconURL?: string } = { name: user.username };
  if (avatarUrl) {
    authorOptions.iconURL = avatarUrl;
  }

  const embed = new EmbedBuilder()
    .setAuthor(authorOptions)
    .setColor(getUserColor(user.level))
    .setDescription(`**Level ${formatLevel(user.level)} • ${formatExperience(user.experience)} XP**`)
    .setTimestamp();

  if (avatarUrl) {
    try { embed.setThumbnail(avatarUrl); } catch (e) { logger.debug('Invalid avatar URL'); }
  }

  // Top row: Level | Coins | Items (three columns)
  embed.addFields([
    {
      name: 'Level',
      value:
        `Level: **${formatLevel(user.level)}**\nExperience: \`${user.experience}/${user.experienceToNext || 100}\`\n${renderProgressBar(user.experience, user.experienceToNext || 100, 5)}`,
      inline: true
    },
    {
      name: 'Coins',
      value: [
        wallet !== undefined ? `Wallet: **${formatCredits(wallet)}**` : `Credits: **${formatCredits(user.credits)}**`,
        bank !== undefined ? `Bank: \`${formatCredits(bank)}\`` : undefined,
        net !== undefined ? `Net: \`${formatCredits(net)}\`` : undefined
      ].filter(Boolean).join('\n'),
      inline: true
    },
    {
      name: 'Items',
      value: [
        `Unique: **${uniqueItems}**`,
        `Total: \`${totalItems}\``,
        `Worth: \`${formatCredits(itemsWorth)}\``
      ].filter(Boolean).join('\n') || 'No items',
      inline: true
    }
  ]);

  // Second row: Commands | Showcase
  embed.addFields([
    {
      name: 'Commands',
      value: [
        `Total: **${commandsCount ?? 0}**`,
        favoriteCommand ? `Favorite: \`${favoriteCommand}\`` : undefined
      ].filter(Boolean).join('\n') || 'No commands used',
      inline: true
    },
    {
      name: 'Showcase',
      value: showcase || 'No showcase',
      inline: true
    }
  ]);

  embed.setFooter({ text: `Nexium • Profile • ${user.username}` });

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
  const shipRepository = new ShipRepositoryImpl(prisma);
  const upgradeCalculator = new UpgradeCalculator(shipRepository);
  
  const tierInfo = upgradeCalculator.getShipTierInfo(ship.type, ship.level || 1);
  
  const embed = new EmbedBuilder()
    .setTitle(`🚀 ${ship.name}`)
    .setColor(getShipColor(ship.type))
    .setDescription(`${ship.type} - Level ${ship.level}`);

  if (tierInfo?.imageUrl) {
    embed.setImage(tierInfo.imageUrl);
  }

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

// Render a simple text progress bar using block characters
function renderProgressBar(current: number, max: number, length: number = 10): string {
  const safeMax = Math.max(1, max || 1);
  const ratio = Math.max(0, Math.min(1, current / safeMax));
  const filled = Math.round(ratio * length);
  const empty = length - filled;
  const bar = '▰'.repeat(filled) + '▱'.repeat(Math.max(0, empty));
  const percent = Math.round(ratio * 100);
  return `${bar} ${percent}%`;
}

// Render adventure summary compactly
function renderAdventureSummary(adventures: Array<any>): string {
  if (!Array.isArray(adventures) || adventures.length === 0) return 'No adventure progress';

  // Show up to 9 adventures in compact 3-column style using newline groups
  const items = adventures.slice(0, 9).map(a => {
    const name = a.name || a.title || 'Unknown';
    const stats = [] as string[];
    if (typeof a.won === 'number') stats.push(`Won: ${a.won}`);
    if (typeof a.lost === 'number') stats.push(`Lost: ${a.lost}`);
    if (typeof a.deaths === 'number') stats.push(`Deaths: ${a.deaths}`);
    if (typeof a.coins === 'number') stats.push(`Coins: ${formatCredits(a.coins)}`);
    return `**${name}**\n${stats.join(' • ') || 'No data'}`;
  });

  return items.join('\n\n');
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