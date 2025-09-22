// Ship customize command
// Allows players to view different ship types

import {
  SlashCommandBuilder,
  ChatInputCommandInteraction,
  EmbedBuilder,
  ActionRowBuilder,
  StringSelectMenuBuilder,
  ButtonBuilder,
  ButtonStyle
} from 'discord.js';
import { ShipRepositoryImpl } from '../../database/repositories/ship-repository';
import { CustomizationEngine } from '../../services/ship/customization-engine';
import { logger } from '../../utils/logger';

export const customizeCommand = {
  data: new SlashCommandBuilder()
    .setName('customize')
    .setDescription('View different ship types and their appearances')
    .addStringOption(option =>
      option.setName('ship_type')
        .setDescription('Ship type to preview')
        .setRequired(false)
        .addChoices(
          { name: 'Scout', value: 'scout' },
          { name: 'Fighter', value: 'fighter' },
          { name: 'Freighter', value: 'freighter' },
          { name: 'Explorer', value: 'explorer' },
          { name: 'Battlecruiser', value: 'battlecruiser' },
          { name: 'Flagship', value: 'flagship' }
        )),

  async execute(interaction: ChatInputCommandInteraction) {
    try {
      const userId = interaction.user.id;
      const requestedShipType = interaction.options.getString('ship_type');

      // Get user's active ship for context
      const shipRepository = new ShipRepositoryImpl(await import('../../database/client').then(m => m.prisma));
      const userShip = await shipRepository.getUserActiveShip(userId);

      const customizationEngine = new CustomizationEngine();

      if (requestedShipType) {
        // Show specific ship type
        return await showShipPreview(interaction, requestedShipType, customizationEngine, userShip);
      } else {
        // Show ship selection menu
        return await showShipSelectionMenu(interaction, customizationEngine, userShip);
      }

    } catch (error) {
      logger.error('Error in customize command', { error, userId: interaction.user.id });
      return await interaction.reply({
        content: '❌ An error occurred while loading ship previews.',
        ephemeral: true
      });
    }
  }
};

async function showShipPreview(
  interaction: ChatInputCommandInteraction,
  shipType: string,
  engine: CustomizationEngine,
  userShip?: any
) {
  const mockShip = {
    id: 'preview',
    userId: interaction.user.id,
    type: shipType.toUpperCase() as any,
    name: `${shipType.charAt(0).toUpperCase() + shipType.slice(1)} Preview`,
    level: 1,
    experience: 0,
    health: 100,
    maxHealth: 100,
    fuel: 100,
    maxFuel: 100,
    cargoCapacity: 50,
    currentCargo: 0,
    speed: 50,
    weapons: 1,
    sensors: 50,
    createdAt: new Date(),
    updatedAt: new Date()
  };

  const result = await engine.generateShipImage(mockShip, { shipType });

  if (!result.success || !result.imageUrl) {
    return await interaction.reply({
      content: `❌ Failed to load ${shipType} preview: ${result.error}`,
      ephemeral: true
    });
  }

  const embed = new EmbedBuilder()
    .setTitle(`🚀 ${shipType.charAt(0).toUpperCase() + shipType.slice(1)} Class Ship`)
    .setDescription(getShipDescription(shipType))
    .setImage(result.imageUrl)
    .setColor(getShipColor(shipType));

  if (userShip) {
    embed.addFields({
      name: 'Your Current Ship',
      value: `${userShip.name} (${userShip.type})`,
      inline: true
    });
  }

  const row = new ActionRowBuilder<ButtonBuilder>()
    .addComponents(
      new ButtonBuilder()
        .setCustomId(`ship_preview_back`)
        .setLabel('← Back to Selection')
        .setStyle(ButtonStyle.Secondary),
      new ButtonBuilder()
        .setCustomId(`ship_info_${shipType}`)
        .setLabel('ℹ️ Ship Info')
        .setStyle(ButtonStyle.Primary)
    );

  return await interaction.reply({
    embeds: [embed],
    components: [row]
  });
}

async function showShipSelectionMenu(
  interaction: ChatInputCommandInteraction,
  engine: CustomizationEngine,
  userShip?: any
) {
  const embed = new EmbedBuilder()
    .setTitle('🚀 Ship Type Preview')
    .setDescription('Select a ship type to see how it looks!')
    .setColor(0x0099ff);

  if (userShip) {
    embed.addFields({
      name: 'Your Current Ship',
      value: `${userShip.name} (${userShip.type})`,
      inline: true
    });
  }

  const shipTypes = engine.getAvailableShipTypes();
  const options = shipTypes.map(type => ({
    label: type.charAt(0).toUpperCase() + type.slice(1),
    value: type,
    description: getShipShortDescription(type)
  }));

  const selectMenu = new StringSelectMenuBuilder()
    .setCustomId('ship_type_select')
    .setPlaceholder('Choose a ship type to preview...')
    .addOptions(options);

  const row = new ActionRowBuilder<StringSelectMenuBuilder>()
    .addComponents(selectMenu);

  return await interaction.reply({
    embeds: [embed],
    components: [row]
  });
}

function getShipDescription(shipType: string): string {
  const descriptions: Record<string, string> = {
    scout: 'Fast and agile reconnaissance vessel. Perfect for exploration and quick missions.',
    fighter: 'Maneuverable combat ship designed for dogfights and tactical strikes.',
    freighter: 'Heavy cargo vessel with massive storage capacity for trade operations.',
    explorer: 'Advanced science vessel equipped with sensors and research facilities.',
    battlecruiser: 'Powerful warship with heavy armament and defensive capabilities.',
    flagship: 'Massive command vessel serving as the centerpiece of any fleet.'
  };
  return descriptions[shipType] || 'A versatile spacecraft for various missions.';
}

function getShipShortDescription(shipType: string): string {
  const descriptions: Record<string, string> = {
    scout: 'Fast reconnaissance',
    fighter: 'Combat focused',
    freighter: 'Cargo capacity',
    explorer: 'Science & sensors',
    battlecruiser: 'Heavy combat',
    flagship: 'Fleet command'
  };
  return descriptions[shipType] || 'Versatile spacecraft';
}

function getShipColor(shipType: string): number {
  const colors: Record<string, number> = {
    scout: 0x4169e1,      // Royal Blue
    fighter: 0xff4500,    // Red Orange
    freighter: 0x8b4513,  // Saddle Brown
    explorer: 0x32cd32,   // Lime Green
    battlecruiser: 0x800080, // Purple
    flagship: 0xffd700    // Gold
  };
  return colors[shipType] || 0x0099ff;
}