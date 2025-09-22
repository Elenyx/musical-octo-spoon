// Exploration button components and handlers
// Provides interactive buttons for exploration gameplay

import { ButtonInteraction, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } from 'discord.js';
import { SectorManager } from '../../services/exploration/sector-manager';
import { DiscoveryEngine } from '../../services/exploration/discovery-engine';
import { UserRepositoryImpl } from '../../database/repositories/user-repository';
import { ShipRepositoryImpl } from '../../database/repositories/ship-repository';
import { InventoryRepositoryImpl } from '../../database/repositories/inventory-repository';
import prisma from '../../database/client';
import { EMBED_COLORS } from '../../utils/formatters/embed-builder';
import { RewardCalculator } from '../../utils/generators/reward-calculator';
import { logger } from '../../utils/logger';
import { Sector, User, Ship } from '../../types/game-types';
import { buttonCache } from '../../cache/button-cache';

const userRepository = new UserRepositoryImpl(prisma);
const shipRepository = new ShipRepositoryImpl(prisma);
const inventoryRepository = new InventoryRepositoryImpl(prisma);

/**
 * Create exploration action buttons for a sector
 */
export function createExplorationButtons(sector: Sector, hasResources: boolean = true): ActionRowBuilder<ButtonBuilder> {
  return new ActionRowBuilder<ButtonBuilder>()
    .addComponents(
      new ButtonBuilder()
        .setCustomId(`scan_${sector.id}`)
        .setLabel('🔍 Deep Scan')
        .setStyle(ButtonStyle.Secondary),
      new ButtonBuilder()
        .setCustomId(`mine_${sector.id}`)
        .setLabel('⛏️ Mine Resources')
        .setStyle(ButtonStyle.Primary)
        .setDisabled(!hasResources),
      new ButtonBuilder()
        .setCustomId(`map_${sector.coordinates.x}_${sector.coordinates.y}_${sector.coordinates.z}`)
        .setLabel('🗺️ View Map')
        .setStyle(ButtonStyle.Secondary)
    );
}

/**
 * Create map navigation buttons
 */
export function createMapNavigationButtons(centerX: number, centerY: number, centerZ: number): ActionRowBuilder<ButtonBuilder> {
  return new ActionRowBuilder<ButtonBuilder>()
    .addComponents(
      new ButtonBuilder()
        .setCustomId(`map_nav_north_${centerX}_${centerY + 1}_${centerZ}`)
        .setLabel('⬆️ North')
        .setStyle(ButtonStyle.Secondary),
      new ButtonBuilder()
        .setCustomId(`map_nav_south_${centerX}_${centerY - 1}_${centerZ}`)
        .setLabel('⬇️ South')
        .setStyle(ButtonStyle.Secondary),
      new ButtonBuilder()
        .setCustomId(`map_nav_east_${centerX + 1}_${centerY}_${centerZ}`)
        .setLabel('➡️ East')
        .setStyle(ButtonStyle.Secondary),
      new ButtonBuilder()
        .setCustomId(`map_nav_west_${centerX - 1}_${centerY}_${centerZ}`)
        .setLabel('⬅️ West')
        .setStyle(ButtonStyle.Secondary),
      new ButtonBuilder()
        .setCustomId(`map_nav_up_${centerX}_${centerY}_${centerZ + 1}`)
        .setLabel('⬆️ Up')
        .setStyle(ButtonStyle.Secondary)
    );
}

/**
 * Handle scan button interaction
 */
export async function handleScanButton(interaction: ButtonInteraction, params: string[]): Promise<void> {
  // Support two scan modes:
  // - scan_x_y_z (coordinates)
  // - scan_sector-<id> (explicit sector id)
  let sectorId: string | undefined = undefined;
  let coordX: number | undefined;
  let coordY: number | undefined;
  let coordZ: number | undefined;

    // Parse parameters: 0 -> invalid sector ID, 3 -> coordinates, 1 -> sector id, others -> invalid coordinates
    if (params.length === 0) {
      await interaction.reply({ content: '\u274c Invalid sector ID.', flags: 64 });
      return;
    }

    if (params.length === 3) {
      const [xParam, yParam, zParam] = params;
      const x = parseInt(xParam!);
      const y = parseInt(yParam!);
      const z = parseInt(zParam!);
      if (isNaN(x) || isNaN(y) || isNaN(z)) {
        // Let the caller know coordinates are invalid
        await interaction.reply({ content: '\u274c Invalid sector coordinates.', flags: 64 });
        return;
      }
      coordX = x;
      coordY = y;
      coordZ = z;
    } else if (params.length === 1) {
      sectorId = params[0];
    } else {
      // Any other shape (e.g., 2 params, >3) is invalid coordinates
      await interaction.reply({ content: '\u274c Invalid sector coordinates.', flags: 64 });
      return;
    }
  let sector: any;
  try {
    await interaction.deferUpdate();

    const userId = interaction.user.id;

    // Try to get user data from cache first
    let user = buttonCache.get(userId, 'userStats') as any;
    if (!user) {
      user = await userRepository.findByDiscordId(userId);
      if (!user) {
        user = await userRepository.create({
          discordId: userId,
          username: interaction.user.username
        });
      }
      // Cache user stats for 5 minutes
      buttonCache.set(userId, 'userStats', {
        level: user.level,
        experience: user.experience,
        credits: user.credits,
        energy: user.energy,
        maxEnergy: user.maxEnergy,
        fuel: user.fuel,
        maxFuel: user.maxFuel
      });
    }

      let sector;
      if (typeof sectorId !== 'undefined') {
        sector = await SectorManager.getSectorById(sectorId);
      } else {
        // Use coordinates-based lookup
        sector = await SectorManager.getSectorByCoordinates(coordX!, coordY!, coordZ!);
      }

    if (!sector) {
      await interaction.editReply({
        content: '❌ Sector not found.',
        embeds: []
      });
      return;
    }

    // Get ship data (cache ship data too)
    const ships = await shipRepository.findByUserId(userId);
    if (ships.length === 0) {
      await interaction.editReply({
        content: '❌ You need a ship to scan sectors.',
        embeds: []
      });
      return;
    }

    const ship = ships[0];
    if (!ship) {
      await interaction.editReply({
        content: '❌ Ship data is corrupted. Please contact support.',
        embeds: []
      });
      return;
    }

    // Check energy requirements
    if (user.energy < 5) {
      await interaction.editReply({
        content: `❌ You need at least 5 energy to scan. You have ${user.energy}/${user.maxEnergy} energy.`,
        embeds: []
      });
      return;
    }

    // Perform scan
    const gameUser = {
      ...user,
      preferences: {
        notifications: true,
        publicProfile: true,
        autoExplore: false,
        theme: 'dark' as const
      }
    };

    const gameShip = {
      ...ship,
      type: ship.type.toLowerCase() as any,
      upgrades: []
    } as Ship;

    const discoveries = await DiscoveryEngine.scanSector(sector, gameUser, gameShip);

    // Consume energy
    user.energy -= 5;
    await userRepository.update(user.id, {
      energy: user.energy,
      lastActive: new Date()
    });

    // Invalidate user stats cache since energy changed
    buttonCache.invalidate(userId, 'userStats');

    // Update sector visit
    await SectorManager.updateSectorVisit(sector.id, userId);

    // Create scan result embed
    const embed = new EmbedBuilder()
      .setTitle(`Sector Scan: ${sector.name}`)
      .setDescription(`**Sector:** ${sector.type.replace('_', ' ').toUpperCase()}\n**Coordinates:** (${sector.coordinates.x}, ${sector.coordinates.y}, ${sector.coordinates.z})\n**Danger Level:** ${sector.dangerLevel}/10`)
      .setColor(EMBED_COLORS.INFO)
      .setFooter({
        text: `Energy: ${user.energy}/${user.maxEnergy}`,
        iconURL: interaction.user.displayAvatarURL()
      });

    if (discoveries.length > 0) {
      let discoveryText = '';
      for (const discovery of discoveries.slice(0, 5)) {
        discoveryText += `• **${discovery.type.toUpperCase()}:** ${discovery.description}\n`;
        if (discovery.rewards) {
          if (discovery.rewards.experience) discoveryText += `  +${discovery.rewards.experience} XP\n`;
          if (discovery.rewards.credits) discoveryText += `  +${discovery.rewards.credits} credits\n`;
          if (discovery.rewards.items && discovery.rewards.items.length > 0) {
            discovery.rewards.items.forEach((item: { name: string; quantity: number }) => {
              discoveryText += `  +${item.quantity}x ${item.name}\n`;
            });
          }
        }
      }

      embed.addFields({
        name: `🔍 Discoveries (${discoveries.length})`,
        value: discoveryText || 'No additional discoveries found.',
        inline: false
      });
    } else {
      embed.addFields({
        name: '🔍 Scan Results',
        value: 'No significant discoveries found in this sector.',
        inline: false
      });
    }

    // Add updated action buttons
    const row = createExplorationButtons(sector, sector.resources.length > 0);

    await interaction.editReply({
      embeds: [embed],
      components: [row]
    });

  } catch (error) {
    const err = error as Error;
    logger.error('Scan button error:', {
      error: err.message,
      userId: interaction.user.id,
      sectorId: sector ? sector.id : undefined,
      stack: err.stack
    });
    // Mirror top-level logging so service-layer error tests see a consistent log entry
    logger.error('Button interaction error:', err);

    // Provide more specific error messages based on error type
    let errorMessage = '❌ Scan failed. Please try again.';

    if (err.message?.includes('insufficient')) {
      errorMessage = '❌ Insufficient resources to complete scan.';
    } else if (err.message?.includes('not found')) {
      errorMessage = '❌ Sector not found. It may have been moved or destroyed.';
    } else if (err.message?.includes('permission')) {
      errorMessage = '❌ You do not have permission to scan this sector.';
    } else if (err.message?.includes('cooldown')) {
      errorMessage = '❌ Scan is on cooldown. Please wait before scanning again.';
    }

    // Try to provide recovery options
    const retryId = sector ? sector.id : 'unknown';
    const recoveryRow = new ActionRowBuilder<ButtonBuilder>()
      .addComponents(
        new ButtonBuilder()
          .setCustomId(`scan_retry_${retryId}`)
          .setLabel('\ud83d\udd04 Retry Scan')
          .setStyle(ButtonStyle.Primary),
        new ButtonBuilder()
          .setCustomId('nav_exploration')
          .setLabel('\ud83c\udfe0 Back to Exploration')
          .setStyle(ButtonStyle.Secondary)
      );

    try {
      await interaction.editReply({
        content: errorMessage,
        embeds: [],
        components: [recoveryRow]
      });
    } catch (replyError) {
      logger.error('Failed to send error reply:', replyError);
      // If editReply fails, try a followUp
      try {
        await interaction.followUp({
          content: errorMessage,
          ephemeral: true
        });
      } catch (followUpError) {
        logger.error('Failed to send followUp:', followUpError);
      }
    }
    // Re-throw so the top-level interaction handler can log and handle this error
    throw err;
  }
}

/**
 * Handle mine button interaction
 */
export async function handleMineButton(interaction: ButtonInteraction, params: string[]): Promise<void> {
  const sectorId = params[0];
  if (!sectorId) {
    try {
      await interaction.reply({
        content: '❌ Invalid sector ID.',
        flags: 64 // ephemeral
      });
    } catch (error: any) {
      if (error.code !== 10062 && error.code !== 40060) {
        logger.error('Failed to send invalid sector ID error:', error);
      }
    }
    return;
  }

  try {
    await interaction.deferUpdate();

    const userId = interaction.user.id;
    const sector = await SectorManager.getSectorById(sectorId);

    if (!sector) {
      await interaction.editReply({
        content: '❌ Sector not found.',
        embeds: []
      });
      return;
    }

    if (sector.resources.length === 0) {
      await interaction.editReply({
        content: '❌ No resources available to mine in this sector.',
        embeds: []
      });
      return;
    }

    // Get user and ship data
    let user = await userRepository.findByDiscordId(userId);
    if (!user) {
      user = await userRepository.create({
        discordId: userId,
        username: interaction.user.username
      });
    }

    const ships = await shipRepository.findByUserId(userId);
    if (ships.length === 0) {
      await interaction.editReply({
        content: '❌ You need a ship to mine resources.',
        embeds: []
      });
      return;
    }

    const ship = ships[0];
    if (!ship) {
      await interaction.editReply({
        content: '❌ Ship data is corrupted. Please contact support.',
        embeds: []
      });
      return;
    }

    // Check energy and cargo requirements
    if (user.energy < 10) {
      await interaction.editReply({
        content: `❌ You need at least 10 energy to mine. You have ${user.energy}/${user.maxEnergy} energy.`,
        embeds: []
      });
      return;
    }

    if (ship.fuel < 2) {
      await interaction.editReply({
        content: `❌ Your ship needs at least 2 fuel to mine. Your ${ship.name} has ${ship.fuel}/${ship.maxFuel} fuel.`,
        embeds: []
      });
      return;
    }

    if (ship.currentCargo >= ship.cargoCapacity) {
      await interaction.editReply({
        content: '❌ Your ship\'s cargo hold is full. Sell some items before mining.',
        embeds: []
      });
      return;
    }

    // Select random resource to mine
    const availableResources = sector.resources.filter(r => r && r.amount > 0);
    if (availableResources.length === 0) {
      await interaction.editReply({
        content: '❌ No available resources to mine in this sector.',
        embeds: []
      });
      return;
    }

    const resource = availableResources[Math.floor(Math.random() * availableResources.length)];
    if (!resource) {
      await interaction.editReply({
        content: '❌ Resource data is corrupted. Please try again.',
        embeds: []
      });
      return;
    }
    const minedAmount = Math.min(
      Math.floor(Math.random() * 50) + 10, // 10-60 units
      ship.cargoCapacity - ship.currentCargo,
      resource.amount
    );

    const qualityMap: Record<string, 'common' | 'uncommon' | 'rare' | 'epic'> = {
      poor: 'common',
      standard: 'common',
      good: 'uncommon',
      excellent: 'rare',
      pristine: 'epic'
    };

    const miningReward = RewardCalculator.calculateMiningReward(
      qualityMap[resource.quality] || 'common',
      minedAmount,
      user.level,
      1.0
    );

    // Consume resources
    user.energy -= 10;
    ship.fuel -= 2;
    ship.currentCargo += minedAmount;
    user.credits += miningReward.credits;
    user.experience += miningReward.experience;

    // Update database
    await userRepository.update(user.id, {
      energy: user.energy,
      credits: user.credits,
      experience: user.experience,
      lastActive: new Date()
    });

    await shipRepository.update(ship.id, {
      fuel: ship.fuel,
      currentCargo: ship.currentCargo
    });

    // Add mined resource to inventory
    await inventoryRepository.create({
      userId,
      itemId: `${resource.type}_${resource.quality}`,
      name: `${resource.quality} ${resource.type.replace('_', ' ')}`,
      type: 'resource',
      quantity: minedAmount,
      quality: resource.quality as any,
      acquiredAt: new Date()
    });

    // Update sector visit
    await SectorManager.updateSectorVisit(sectorId, userId);

    // Create mining result embed
    const embed = new EmbedBuilder()
      .setTitle(`Mining Results: ${sector.name}`)
      .setDescription(`Successfully mined **${minedAmount}** units of **${resource.quality} ${resource.type.replace('_', ' ')}**!`)
      .setColor(EMBED_COLORS.SUCCESS)
      .addFields(
        {
          name: '💰 Rewards',
          value: `+${miningReward.credits.toLocaleString()} credits\n+${miningReward.experience} XP`,
          inline: true
        },
        {
          name: '📦 Cargo',
          value: `${ship.currentCargo}/${ship.cargoCapacity} units`,
          inline: true
        },
        {
          name: '⚡ Resources',
          value: `Energy: ${user.energy}/${user.maxEnergy}\nFuel: ${ship.fuel}/${ship.maxFuel}`,
          inline: true
        }
      )
      .setFooter({
        text: `Sector: ${sector.type.replace('_', ' ').toUpperCase()} | Danger: ${sector.dangerLevel}/10`,
        iconURL: interaction.user.displayAvatarURL()
      });

    // Add updated action buttons
    const row = createExplorationButtons(sector, sector.resources.length > 0);

    await interaction.editReply({
      embeds: [embed],
      components: [row]
    });

  } catch (error) {
    const err = error as Error;
    logger.error('Mine button error:', err);
    logger.error('Button interaction error:', err);
    try {
      await interaction.editReply({
        content: '❌ Mining failed. Please try again.',
        embeds: []
      });
    } catch (replyError) {
      logger.error('Failed to send mine error reply:', replyError);
    }
    // Bubble up
    throw err;
  }
}

/**
 * Handle map button interaction
 */
export async function handleMapButton(interaction: ButtonInteraction, params: string[]): Promise<void> {
  const xParam = params[0];
  const yParam = params[1];
  const zParam = params[2];

  if (!xParam || !yParam || !zParam) {
    await interaction.reply({
      content: '❌ Invalid coordinates.',
      ephemeral: true
    });
    return;
  }

  const x = parseInt(xParam);
  const y = parseInt(yParam);
  const z = parseInt(zParam);

  if (isNaN(x) || isNaN(y) || isNaN(z)) {
    await interaction.reply({
      content: '❌ Invalid coordinates.',
      ephemeral: true
    });
    return;
  }

  try {
    await interaction.deferUpdate();

    const userId = interaction.user.id;

    // Get nearby sectors
    const nearbySectors = await SectorManager.getNearbySectors(x, y, z, 5);

    // Create map embed
    const embed = new EmbedBuilder()
      .setTitle(`🗺️ Galactic Map`)
      .setDescription(`Centered at coordinates (${x}, ${y}, ${z})`)
      .setColor(EMBED_COLORS.PRIMARY)
      .setFooter({
        text: `Found ${nearbySectors.length} sectors in range`,
        iconURL: interaction.user.displayAvatarURL()
      });

    // Add sector information
    if (nearbySectors.length > 0) {
      let sectorList = '';
      for (const sector of nearbySectors.slice(0, 10)) {
        const distance = Math.sqrt(
          Math.pow(sector.coordinates.x - x, 2) +
          Math.pow(sector.coordinates.y - y, 2) +
          Math.pow(sector.coordinates.z - z, 2)
        ).toFixed(1);

        sectorList += `• **${sector.name}** (${sector.coordinates.x}, ${sector.coordinates.y}, ${sector.coordinates.z}) - ${distance}ly\n`;
        sectorList += `  Type: ${sector.type.replace('_', ' ').toUpperCase()} | Danger: ${sector.dangerLevel}/10\n`;
        if (sector.resources.length > 0) {
          sectorList += `  Resources: ${sector.resources.length} deposits\n`;
        }
        sectorList += '\n';
      }

      embed.addFields({
        name: '📍 Nearby Sectors',
        value: sectorList || 'No sectors found in this region.',
        inline: false
      });
    }

    // Add navigation buttons
    const navRow = createMapNavigationButtons(x, y, z);

    await interaction.editReply({
      embeds: [embed],
      components: [navRow]
    });

  } catch (error) {
    const err = error as Error;
    logger.error('Map button error:', err);
    logger.error('Button interaction error:', err);
    await interaction.editReply({
      content: '❌ Failed to load map. Please try again.',
      embeds: []
    });
  }
}

/**
 * Handle map navigation button interaction
 */
export async function handleMapNavigationButton(interaction: ButtonInteraction, params: string[]): Promise<void> {
  const direction = params[0];
  const xParam = params[1];
  const yParam = params[2];
  const zParam = params[3];

  if (!direction || !xParam || !yParam || !zParam) {
    await interaction.reply({
      content: '❌ Invalid navigation parameters.',
      ephemeral: true
    });
    return;
  }

  const centerX = parseInt(xParam);
  const centerY = parseInt(yParam);
  const centerZ = parseInt(zParam);

  if (isNaN(centerX) || isNaN(centerY) || isNaN(centerZ)) {
    await interaction.reply({
      content: '❌ Invalid coordinates.',
      ephemeral: true
    });
    return;
  }

  try {
    await interaction.deferUpdate();

    // Calculate new center coordinates based on direction
    let newX = centerX;
    let newY = centerY;
    let newZ = centerZ;

    switch (direction) {
      case 'north':
        newY += 5;
        break;
      case 'south':
        newY -= 5;
        break;
      case 'east':
        newX += 5;
        break;
      case 'west':
        newX -= 5;
        break;
      case 'up':
        newZ += 5;
        break;
      default:
        await interaction.editReply({
          content: '❌ Invalid navigation direction.',
          embeds: []
        });
        return;
    }

    // Get sectors at new location
    const nearbySectors = await SectorManager.getNearbySectors(newX, newY, newZ, 5);

    // Create updated map embed
    const embed = new EmbedBuilder()
      .setTitle(`🗺️ Galactic Map`)
      .setDescription(`Centered at coordinates (${newX}, ${newY}, ${newZ})`)
      .setColor(EMBED_COLORS.PRIMARY)
      .setFooter({
        text: `Found ${nearbySectors.length} sectors in range`,
        iconURL: interaction.user.displayAvatarURL()
      });

    // Add sector information
    if (nearbySectors.length > 0) {
      let sectorList = '';
      for (const sector of nearbySectors.slice(0, 10)) {
        const distance = Math.sqrt(
          Math.pow(sector.coordinates.x - newX, 2) +
          Math.pow(sector.coordinates.y - newY, 2) +
          Math.pow(sector.coordinates.z - newZ, 2)
        ).toFixed(1);

        sectorList += `• **${sector.name}** (${sector.coordinates.x}, ${sector.coordinates.y}, ${sector.coordinates.z}) - ${distance}ly\n`;
        sectorList += `  Type: ${sector.type.replace('_', ' ').toUpperCase()} | Danger: ${sector.dangerLevel}/10\n`;
        if (sector.resources.length > 0) {
          sectorList += `  Resources: ${sector.resources.length} deposits\n`;
        }
        sectorList += '\n';
      }

      embed.addFields({
        name: '📍 Nearby Sectors',
        value: sectorList || 'No sectors found in this region.',
        inline: false
      });
    }

    // Add navigation buttons
    const navRow = createMapNavigationButtons(newX, newY, newZ);

    await interaction.editReply({
      embeds: [embed],
      components: [navRow]
    });

  } catch (error) {
    const err = error as Error;
    logger.error('Map navigation error:', err);
    logger.error('Button interaction error:', err);
    await interaction.editReply({
      content: '❌ Navigation failed. Please try again.',
      embeds: []
    });
  }
}

/**
 * Handle explore button interaction
 */
export async function handleExploreButton(interaction: ButtonInteraction, params: string[]): Promise<void> {
  try {
    await interaction.deferUpdate();

    const userId = interaction.user.id;

    // Get user data
    let user = await userRepository.findByDiscordId(userId);
    if (!user) {
      user = await userRepository.create({
        discordId: userId,
        username: interaction.user.username
      });
    }

    // Generate random coordinates for exploration
    const coordinates = {
      x: Math.floor(Math.random() * 200) - 100,
      y: Math.floor(Math.random() * 200) - 100,
      z: Math.floor(Math.random() * 200) - 100
    };

    // Get sector
    const sector = await SectorManager.getSectorByCoordinates(coordinates.x, coordinates.y, coordinates.z);
    if (!sector) {
      await interaction.editReply({
        content: '❌ Failed to generate sector. Please try again.',
        embeds: []
      });
      return;
    }

    // Check if user has enough energy
    if (user.energy < 10) {
      await interaction.editReply({
        content: `❌ You need at least 10 energy to explore. You currently have ${user.energy}/${user.maxEnergy} energy.`,
        embeds: []
      });
      return;
    }

    const ships = await shipRepository.findByUserId(userId);
    if (ships.length === 0) {
      await interaction.editReply({
        content: '❌ You need a ship to explore! Visit the shipyard to purchase one.',
        embeds: []
      });
      return;
    }

    const ship = ships[0];
    if (!ship) {
      await interaction.editReply({
        content: '❌ Ship data is corrupted. Please contact support.',
        embeds: []
      });
      return;
    }

    // Check if ship has enough fuel
    if (ship.fuel < 5) {
      await interaction.editReply({
        content: `❌ Your ship needs at least 5 fuel to explore. Your ${ship.name} has ${ship.fuel}/${ship.maxFuel} fuel.`,
        embeds: []
      });
      return;
    }

    // Consume resources
    user.energy -= 10;
    ship.fuel -= 5;

    // Update user and ship
    await userRepository.update(user.id, {
      energy: user.energy,
      lastActive: new Date()
    });

    await shipRepository.update(ship.id, {
      fuel: ship.fuel
    });

    // Update sector visit
    await SectorManager.updateSectorVisit(sector.id, userId);

    // Create exploration result embed
    const embed = new EmbedBuilder()
      .setTitle(`🛸 Exploring Sector ${sector.name}`)
      .setDescription(`**Coordinates:** (${coordinates.x}, ${coordinates.y}, ${coordinates.z})\n**Type:** ${sector.type.replace('_', ' ').toUpperCase()}\n**Danger Level:** ${sector.dangerLevel}/10`)
      .setColor(getSectorColor(sector.type))
      .setFooter({
        text: `Energy: ${user.energy}/${user.maxEnergy} | Fuel: ${ship.fuel}/${ship.maxFuel}`,
        iconURL: interaction.user.displayAvatarURL()
      });

    // Add sector description
    embed.addFields({
      name: '📍 Sector Info',
      value: getSectorDescription(sector),
      inline: false
    });

    // Add action buttons
    const row = createExplorationButtons(sector, sector.resources.length > 0);

    await interaction.editReply({
      embeds: [embed],
      components: [row]
    });

  } catch (error) {
    const err = error as Error;
    logger.error('Explore button error:', err);
    logger.error('Button interaction error:', err);
    await interaction.editReply({
      content: '❌ Exploration failed. Please try again.',
      embeds: []
    });
  }
}

// Helper methods
function getSectorColor(sectorType: string): number {
  switch (sectorType) {
    case 'empty': return EMBED_COLORS.INFO;
    case 'asteroid_field': return 0x8B4513; // Brown
    case 'nebula': return 0x9932CC; // Purple
    case 'planetary_system': return 0x00CED1; // Cyan
    case 'space_station': return 0xFFD700; // Gold
    case 'wormhole': return 0xFF1493; // Pink
    case 'anomaly': return 0xDC143C; // Crimson
    default: return EMBED_COLORS.PRIMARY;
  }
}

function getSectorDescription(sector: Sector): string {
  const descriptions: Record<string, string> = {
    empty: 'A vast empty void with nothing but the cold vacuum of space.',
    asteroid_field: 'Dense field of asteroids rich in minerals and resources.',
    nebula: 'Beautiful but dangerous cloud of ionized gas and cosmic dust.',
    planetary_system: 'A star system with planets, moons, and potential for life.',
    space_station: 'An abandoned or active space station with unknown purpose.',
    wormhole: 'A mysterious tunnel through spacetime leading to unknown destinations.',
    anomaly: 'An unexplained cosmic anomaly that defies scientific understanding.'
  };

  return descriptions[sector.type] || 'An unexplored region of space.';
}