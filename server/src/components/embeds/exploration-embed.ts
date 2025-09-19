// Exploration embed components
// Provides rich embeds for exploration gameplay and sector information

import { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } from 'discord.js';
import { Sector, Resource, Creature, SectorType } from '@/types/game-types';
import { EMBED_COLORS } from '@/utils/formatters/embed-builder';
import { formatCredits } from '@/utils/formatters/number-formatter';
import { formatRelativeTime } from '@/utils/formatters/time-formatter';
import { logger } from '@/utils/logger';

/**
 * Create a sector exploration embed
 */
export function createSectorEmbed(sector: Sector, userFuel: number, userCargo: number): EmbedBuilder {
  const embed = new EmbedBuilder()
    .setTitle(`🌌 ${sector.name}`)
    .setColor(getSectorColor(sector.type))
    .setDescription(`**${getSectorDisplayName(sector.type)}** sector at coordinates (${sector.coordinates.x}, ${sector.coordinates.y}, ${sector.coordinates.z})`);

  // Add sector stats
  embed.addFields([
    {
      name: '📊 Sector Info',
      value: [
        `**Danger Level:** ${getDangerEmoji(sector.dangerLevel)} ${sector.dangerLevel}/10`,
        `**Visit Count:** ${sector.visitCount}`,
        sector.lastVisited ? `**Last Visited:** ${formatRelativeTime(sector.lastVisited)}` : '**Status:** Undiscovered'
      ].join('\n'),
      inline: true
    },
    {
      name: '🚀 Ship Status',
      value: [
        `**Fuel:** ${userFuel}/100`,
        `**Cargo:** ${userCargo}/100`
      ].join('\n'),
      inline: true
    }
  ]);

  // Add resources if any
  if (sector.resources.length > 0) {
    const resourceList = sector.resources
      .slice(0, 5) // Limit to 5 resources for embed size
      .map(resource => `${getResourceEmoji(resource.type)} ${resource.type} (${resource.amount})`)
      .join('\n');

    embed.addFields({
      name: '💎 Resources',
      value: resourceList.length > 0 ? resourceList : 'No resources detected',
      inline: false
    });
  }

  // Add creatures if any
  if (sector.creatures.length > 0) {
    const creatureList = sector.creatures
      .slice(0, 3) // Limit to 3 creatures
      .map(creature => `${getCreatureEmoji(creature.type)} ${creature.name} (Level ${creature.level})`)
      .join('\n');

    embed.addFields({
      name: '👾 Creatures',
      value: creatureList,
      inline: false
    });
  }

  embed.setFooter({
    text: 'Choose your next action carefully...',
    iconURL: 'https://cdn.discordapp.com/emojis/123456789012345678.webp' // Replace with actual emoji
  });

  return embed;
}

/**
 * Create a resource mining embed
 */
export function createMiningEmbed(sector: Sector, resource: Resource, miningTime: number, yieldAmount: number): EmbedBuilder {
  const embed = new EmbedBuilder()
    .setTitle(`⛏️ Mining ${resource.type.toUpperCase()}`)
    .setColor(EMBED_COLORS.EXPLORATION)
    .setDescription(`Extracting resources from ${sector.name}`);

  embed.addFields([
    {
      name: '📊 Mining Details',
      value: [
        `**Resource:** ${getResourceEmoji(resource.type)} ${resource.type}`,
        `**Quality:** ${resource.quality}`,
        `**Difficulty:** ${resource.extractionDifficulty}/10`,
        `**Estimated Yield:** ${yieldAmount} units`,
        `**Mining Time:** ${miningTime} seconds`
      ].join('\n'),
      inline: true
    },
    {
      name: '💡 Tips',
      value: [
        '• Higher quality resources yield more credits',
        '• Lower difficulty means faster extraction',
        '• Check your cargo capacity before mining'
      ].join('\n'),
      inline: true
    }
  ]);

  return embed;
}

/**
 * Create a sector scanning embed
 */
export function createScanEmbed(sector: Sector, scanResults: {
  resources: Resource[];
  creatures: Creature[];
  anomalies: string[];
}): EmbedBuilder {
  const embed = new EmbedBuilder()
    .setTitle(`🔍 Deep Scan Results`)
    .setColor(EMBED_COLORS.INFO)
    .setDescription(`Detailed analysis of ${sector.name}`);

  // Resources section
  if (scanResults.resources.length > 0) {
    const resourceDetails = scanResults.resources
      .map(resource =>
        `${getResourceEmoji(resource.type)} **${resource.type}**\n` +
        `Quality: ${resource.quality} | Amount: ${resource.amount} | Difficulty: ${resource.extractionDifficulty}/10`
      )
      .join('\n\n');

    embed.addFields({
      name: '💎 Detected Resources',
      value: resourceDetails,
      inline: false
    });
  }

  // Creatures section
  if (scanResults.creatures.length > 0) {
    const creatureDetails = scanResults.creatures
      .map(creature =>
        `${getCreatureEmoji(creature.type)} **${creature.name}**\n` +
        `Level: ${creature.level} | Health: ${creature.health}`
      )
      .join('\n\n');

    embed.addFields({
      name: '👾 Detected Creatures',
      value: creatureDetails,
      inline: false
    });
  }

  // Anomalies section
  if (scanResults.anomalies.length > 0) {
    embed.addFields({
      name: '⚠️ Anomalies',
      value: scanResults.anomalies.join('\n'),
      inline: false
    });
  }

  if (scanResults.resources.length === 0 && scanResults.creatures.length === 0 && scanResults.anomalies.length === 0) {
    embed.addFields({
      name: '📊 Scan Results',
      value: 'No significant findings in this sector.',
      inline: false
    });
  }

  return embed;
}

/**
 * Create a navigation map embed
 */
export function createMapEmbed(centerX: number, centerY: number, centerZ: number, nearbySectors: Sector[]): EmbedBuilder {
  const embed = new EmbedBuilder()
    .setTitle(`🗺️ Galactic Map`)
    .setColor(EMBED_COLORS.EXPLORATION)
    .setDescription(`Navigation view centered at (${centerX}, ${centerY}, ${centerZ})`);

  if (nearbySectors.length > 0) {
    const sectorList = nearbySectors
      .slice(0, 8) // Limit for embed size
      .map(sector => {
        const distance = Math.sqrt(
          Math.pow(sector.coordinates.x - centerX, 2) +
          Math.pow(sector.coordinates.y - centerY, 2) +
          Math.pow(sector.coordinates.z - centerZ, 2)
        ).toFixed(1);

        return `${getSectorEmoji(sector.type)} **${sector.name}**\n` +
               `Coords: (${sector.coordinates.x}, ${sector.coordinates.y}, ${sector.coordinates.z})\n` +
               `Distance: ${distance} units | Danger: ${getDangerEmoji(sector.dangerLevel)} ${sector.dangerLevel}/10`;
      })
      .join('\n\n');

    embed.addFields({
      name: '📍 Nearby Sectors',
      value: sectorList,
      inline: false
    });
  } else {
    embed.addFields({
      name: '📍 Nearby Sectors',
      value: 'No sectors detected in this region.',
      inline: false
    });
  }

  embed.setFooter({
    text: 'Use navigation buttons to explore different regions',
    iconURL: 'https://cdn.discordapp.com/emojis/navigation.webp'
  });

  return embed;
}

/**
 * Create exploration result embed
 */
export function createExplorationResultEmbed(
  sector: Sector,
  rewards: { credits: number; experience: number; items: string[] },
  success: boolean
): EmbedBuilder {
  const embed = new EmbedBuilder()
    .setTitle(success ? `✅ Exploration Successful` : `❌ Exploration Failed`)
    .setColor(success ? EMBED_COLORS.SUCCESS : EMBED_COLORS.ERROR)
    .setDescription(`${success ? 'Successfully explored' : 'Failed to explore'} ${sector.name}`);

  if (success && rewards) {
    embed.addFields([
      {
        name: '💰 Rewards',
        value: [
          `**Credits:** ${formatCredits(rewards.credits)}`,
          `**Experience:** ${rewards.experience.toLocaleString()} XP`,
          rewards.items.length > 0 ? `**Items:** ${rewards.items.join(', ')}` : ''
        ].filter(Boolean).join('\n'),
        inline: true
      }
    ]);
  }

  return embed;
}

// Helper functions for emojis and colors

function getSectorColor(type: SectorType): number {
  const colors: Record<SectorType, number> = {
    empty: EMBED_COLORS.INFO,
    asteroid_field: EMBED_COLORS.RARITY_COMMON,
    nebula: EMBED_COLORS.RARITY_RARE,
    planetary_system: EMBED_COLORS.RARITY_EPIC,
    space_station: EMBED_COLORS.ECONOMY,
    wormhole: EMBED_COLORS.RARITY_MYTHICAL,
    anomaly: EMBED_COLORS.WARNING
  };
  return colors[type] || EMBED_COLORS.PRIMARY;
}

function getSectorDisplayName(type: SectorType): string {
  const names: Record<SectorType, string> = {
    empty: 'Empty Space',
    asteroid_field: 'Asteroid Field',
    nebula: 'Nebula',
    planetary_system: 'Planetary System',
    space_station: 'Space Station',
    wormhole: 'Wormhole',
    anomaly: 'Anomaly'
  };
  return names[type] || type;
}

function getSectorEmoji(type: SectorType): string {
  const emojis: Record<SectorType, string> = {
    empty: '🌌',
    asteroid_field: '☄️',
    nebula: '🌠',
    planetary_system: '🪐',
    space_station: '🚀',
    wormhole: '🌀',
    anomaly: '⚠️'
  };
  return emojis[type] || '🌌';
}

function getResourceEmoji(type: string): string {
  const emojis: Record<string, string> = {
    nexium: '💎',
    iron: '⚙️',
    carbon: '⚫',
    hydrogen: '💧',
    oxygen: '🫧',
    titanium: '🔧',
    gold: '🪙',
    platinum: '🏆'
  };
  return emojis[type] || '📦';
}

function getCreatureEmoji(type: string): string {
  const emojis: Record<string, string> = {
    alien: '👽',
    robot: '🤖',
    beast: '🐺',
    insect: '🐛',
    aquatic: '🐟',
    avian: '🦅',
    mechanical: '⚙️'
  };
  return emojis[type] || '👾';
}

function getDangerEmoji(level: number): string {
  if (level <= 2) return '🟢';
  if (level <= 4) return '🟡';
  if (level <= 6) return '🟠';
  if (level <= 8) return '🔴';
  return '💀';
}