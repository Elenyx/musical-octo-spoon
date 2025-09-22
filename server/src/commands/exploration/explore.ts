// Explore command
// Primary gameplay command for sector exploration

import { SlashCommandBuilder, ChatInputCommandInteraction, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } from 'discord.js';
import { SectorManager } from '../../services/exploration/sector-manager';
import { DiscoveryEngine } from '../../services/exploration/discovery-engine';
import { UserRepositoryImpl } from '../../database/repositories/user-repository';
import { ShipRepositoryImpl } from '../../database/repositories/ship-repository';
import prisma from '../../database/client';
import { EMBED_COLORS } from '../../utils/formatters/embed-builder';
import { formatTimeUntilEnergyRegen, formatEnergyTimerMarkdown } from '../../utils/formatters/time-formatter';
import { GAME_CONSTANTS } from '../../utils/constants';
import { logger } from '../../utils/logger';

const userRepository = new UserRepositoryImpl(prisma);
const shipRepository = new ShipRepositoryImpl(prisma);

export const exploreCommand = {
  data: new SlashCommandBuilder()
    .setName('explore')
    .setDescription('Explore a sector in the galaxy')
    .addIntegerOption(option =>
      option.setName('x')
        .setDescription('X coordinate (optional, random if not specified)')
        .setRequired(false)
    )
    .addIntegerOption(option =>
      option.setName('y')
        .setDescription('Y coordinate (optional, random if not specified)')
        .setRequired(false)
    )
    .addIntegerOption(option =>
      option.setName('z')
        .setDescription('Z coordinate (optional, random if not specified)')
        .setRequired(false)
    ),

  cooldown: 30, // 30 second cooldown

  async execute(interaction: ChatInputCommandInteraction) {
    try {
  const { safeDeferReply } = await import('../../utils/interaction-helpers');
  await safeDeferReply(interaction as any);

      const userId = interaction.user.id;
      const x = interaction.options.getInteger('x');
      const y = interaction.options.getInteger('y');
      const z = interaction.options.getInteger('z');

      // Get or create user
      let user = await userRepository.findByDiscordId(userId);
      if (!user) {
        user = await userRepository.create({
          discordId: userId,
          username: interaction.user.username
        });
      }

      // Check if user has enough energy
      if (user.energy < 10) {
        await interaction.editReply({
          content: `❌ You need at least 10 energy to explore. You currently have ${user.energy}/${user.maxEnergy} energy.`
        });
        return;
      }

      // Get user's ship
      const ships = await shipRepository.findByUserId(userId);
      if (ships.length === 0) {
        await interaction.editReply({
          content: '❌ You need a ship to explore! Visit the shipyard to purchase one.'
        });
        return;
      }

      const ship = ships[0]; // Use first ship for now

      // Check if ship has enough fuel
      if (!ship || ship.fuel < 5) {
        await interaction.editReply({
          content: `❌ Your ship needs at least 5 fuel to explore. Your ${ship?.name || 'ship'} has ${ship?.fuel || 0}/${ship?.maxFuel || 0} fuel.`
        });
        return;
      }

      // Determine coordinates
      const coordinates = {
        x: x ?? Math.floor(Math.random() * 200) - 100,
        y: y ?? Math.floor(Math.random() * 200) - 100,
        z: z ?? Math.floor(Math.random() * 200) - 100
      };

      // Get sector
      const sector = await SectorManager.getSectorByCoordinates(coordinates.x, coordinates.y, coordinates.z);
      if (!sector) {
        await interaction.editReply({
          content: '❌ Failed to generate sector. Please try again.'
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

      // Generate discoveries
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
      };
      const discoveries = await DiscoveryEngine.scanSector(sector, gameUser, gameShip);

      // Warn about emoji placeholders
      const { EMOJIS } = await import('../../utils/constants/emojis');
      if (EMOJIS.BAR_FILLED?.includes('REPLACE_WITH_ID') || EMOJIS.BAR_EMPTY?.includes('REPLACE_WITH_ID')) {
        logger.warn('Progress bar emoji placeholders still set in EMOJIS. Replace with real emoji IDs for custom bars.');
      }

      // Create exploration result embed
      const embed = new EmbedBuilder()
        .setTitle(`🛸 Exploring Sector ${sector.name}`)
        .setColor(this.getSectorColor(sector.type))
        .setFooter({
          text: `Fuel: ${ship.fuel}/${ship.maxFuel}`,
          iconURL: interaction.user.displayAvatarURL()
        });

      // Base description
      const baseDesc = `**Coordinates:** (${coordinates.x}, ${coordinates.y}, ${coordinates.z})\n**Type:** ${sector.type.replace('_', ' ').toUpperCase()}\n**Danger Level:** ${sector.dangerLevel}/10`;
      // Append energy timer markdown to description
      embed.setDescription(`${baseDesc}\n${formatEnergyTimerMarkdown(user.energy, user.maxEnergy, user.lastEnergyRegen, GAME_CONSTANTS.ENERGY_REGEN_RATE)}`);

      // Add sector description
      embed.addFields({
        name: '📍 Sector Info',
        value: this.getSectorDescription(sector),
        inline: false
      });

      // Add discoveries if any
      if (discoveries.length > 0) {
        let discoveryText = '';
        for (const discovery of discoveries.slice(0, 3)) {
          discoveryText += `• **${discovery.type.toUpperCase()}:** ${discovery.description}\n`;
          if (discovery.rewards) {
            if (discovery.rewards.experience) discoveryText += `  +${discovery.rewards.experience} XP\n`;
            if (discovery.rewards.credits) discoveryText += `  +${discovery.rewards.credits} credits\n`;
            if (discovery.rewards.items) {
              discovery.rewards.items.forEach(item => {
                discoveryText += `  +${item.quantity}x ${item.name}\n`;
              });
            }
          }
        }

        embed.addFields({
          name: `🔍 Discoveries (${discoveries.length})`,
          value: discoveryText || 'No discoveries found.',
          inline: false
        });
      }

      // Add action buttons
      const row = new ActionRowBuilder<ButtonBuilder>()
        .addComponents(
          new ButtonBuilder()
            .setCustomId(`scan_${sector.id}`)
            .setLabel('🔍 Deep Scan')
            .setStyle(ButtonStyle.Secondary),
          new ButtonBuilder()
            .setCustomId(`mine_${sector.id}`)
            .setLabel('⛏️ Mine Resources')
            .setStyle(ButtonStyle.Primary)
            .setDisabled(sector.resources.length === 0),
          new ButtonBuilder()
            .setCustomId(`map_${coordinates.x}_${coordinates.y}_${coordinates.z}`)
            .setLabel('🗺️ View Map')
            .setStyle(ButtonStyle.Secondary)
        );

      await interaction.editReply({
        embeds: [embed],
        components: [row]
      });

    } catch (error) {
      logger.error('Explore command error:', error);
      await interaction.editReply({
        content: '❌ Exploration failed. Please try again.'
      });
    }
  },

  getSectorColor(sectorType: string): number {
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
  },

  getSectorDescription(sector: any): string {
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
};

export default exploreCommand;