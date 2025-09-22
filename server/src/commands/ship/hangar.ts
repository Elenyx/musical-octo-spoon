// Ship hangar command
// Allows players to view and manage their ship collection

import {
  SlashCommandBuilder,
  ChatInputCommandInteraction,
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  AttachmentBuilder
} from 'discord.js';
import { ShipRepositoryImpl } from '../../database/repositories/ship-repository';
import { UserRepositoryImpl } from '../../database/repositories/user-repository';
import { CollectionTracker } from '../../services/ship/collection-tracker';
import { CustomizationEngine } from '../../services/ship/customization-engine';
import { logger } from '../../utils/logger';
import * as fs from 'fs';
import * as path from 'path';

export const hangarCommand = {
  data: new SlashCommandBuilder()
    .setName('hangar')
    .setDescription('View and manage your ship collection')
    .addIntegerOption(option =>
      option.setName('page')
        .setDescription('Page number to view')
        .setRequired(false)
        .setMinValue(1))
    .addStringOption(option =>
      option.setName('sort')
        .setDescription('Sort ships by')
        .setRequired(false)
        .addChoices(
          { name: 'Name', value: 'name' },
          { name: 'Type', value: 'type' },
          { name: 'Level', value: 'level' },
          { name: 'Newest First', value: 'createdAt' }
        ))
    .addStringOption(option =>
      option.setName('filter')
        .setDescription('Filter by ship type')
        .setRequired(false)
        .addChoices(
          { name: 'Scout', value: 'scout' },
          { name: 'Fighter', value: 'fighter' },
          { name: 'Freighter', value: 'freighter' },
          { name: 'Explorer', value: 'explorer' },
          { name: 'Battlecruiser', value: 'battlecruiser' },
          { name: 'Flagship', value: 'flagship' }
        )),

  async execute(interaction: ChatInputCommandInteraction): Promise<any> {
    try {
      const userId = interaction.user.id;
      const page = interaction.options.getInteger('page') || 1;
      const sortBy = (interaction.options.getString('sort') as 'name' | 'type' | 'level' | 'createdAt') || 'createdAt';
      const filterType = interaction.options.getString('filter');

      // Get repositories and services
      const shipRepository = new ShipRepositoryImpl(await import('../../database/client').then(m => m.prisma));
      const userRepository = new UserRepositoryImpl(await import('../../database/client').then(m => m.prisma));
      const collectionTracker = new CollectionTracker(shipRepository, userRepository);
      const customizationEngine = new CustomizationEngine();

      const user = await userRepository.findByDiscordId(userId);
      if (!user) {
        return await interaction.reply({
          content: '❌ User data not found.',
          ephemeral: true
        });
      }

      await interaction.deferReply();

      let collectionDisplay;

      if (filterType) {
        // Show ships of specific type
        const ships = await collectionTracker.getShipsByType(userId, filterType);
        const stats = await collectionTracker.getCollectionStats(userId);

        // Create paginated display for filtered results
        const itemsPerPage = 5;
        const totalPages = Math.ceil(ships.length / itemsPerPage);
        const startIndex = (page - 1) * itemsPerPage;
        const endIndex = startIndex + itemsPerPage;
        const paginatedShips = ships.slice(startIndex, endIndex);

        collectionDisplay = {
          ships: paginatedShips,
          stats,
          pagination: {
            currentPage: page,
            totalPages,
            hasNext: page < totalPages,
            hasPrev: page > 1
          }
        };
      } else {
        // Show full collection
        collectionDisplay = await collectionTracker.getUserCollection(userId, page, 5, sortBy);
      }

      if (collectionDisplay.ships.length === 0) {
        const embed = new EmbedBuilder()
          .setTitle('🏗️ Ship Hangar - Empty')
          .setDescription('You don\'t have any ships yet. Start your spacefaring journey!')
          .setColor(0x666666);

        return await interaction.editReply({ embeds: [embed] });
      }

      // Create main embed
      const embed = new EmbedBuilder()
        .setTitle(`🏗️ ${user.username}'s Ship Hangar`)
        .setColor(0x3498db);

      // Add collection stats
      embed.addFields(
        { name: '🚢 Total Ships', value: collectionDisplay.stats.totalShips.toString(), inline: true },
        { name: '🏷️ Unique Types', value: collectionDisplay.stats.uniqueTypes.toString(), inline: true },
        { name: '💰 Total Value', value: `${collectionDisplay.stats.totalValue.toLocaleString()} credits`, inline: true }
      );

      if (collectionDisplay.stats.rarestShip) {
        embed.addFields({
          name: '⭐ Rarest Ship',
          value: `${collectionDisplay.stats.rarestShip.name} (${collectionDisplay.stats.rarestShip.type})`,
          inline: true
        });
      }

      // Add ship list
      let shipList = '';
      for (let i = 0; i < collectionDisplay.ships.length; i++) {
        const ship = collectionDisplay.ships[i];
        if (!ship) continue;

        const shipIndex = (page - 1) * 5 + i + 1;
        const upgrades = ship.upgrades || [];
        const upgradeCount = upgrades.length;

        shipList += `**${shipIndex}. ${ship.name}** (${ship.type})\n`;
        shipList += `Level ${ship.level} • ${ship.health}/${ship.maxHealth} HP • ${upgradeCount} upgrades\n`;
        shipList += `Fuel: ${ship.fuel}/${ship.maxFuel} • Cargo: ${ship.currentCargo}/${ship.cargoCapacity}\n\n`;
      }

      embed.setDescription(shipList);

      // Create pagination buttons
      const buttons = new ActionRowBuilder<ButtonBuilder>();

      if (collectionDisplay.pagination.hasPrev) {
        buttons.addComponents(
          new ButtonBuilder()
            .setCustomId(`hangar_prev_${page - 1}_${sortBy}_${filterType || 'all'}`)
            .setLabel('Previous')
            .setStyle(ButtonStyle.Secondary)
            .setEmoji('⬅️')
        );
      }

      buttons.addComponents(
        new ButtonBuilder()
          .setCustomId(`hangar_view_${page}_${sortBy}_${filterType || 'all'}`)
          .setLabel(`${collectionDisplay.pagination.currentPage}/${collectionDisplay.pagination.totalPages}`)
          .setStyle(ButtonStyle.Secondary)
          .setDisabled(true)
      );

      if (collectionDisplay.pagination.hasNext) {
        buttons.addComponents(
          new ButtonBuilder()
            .setCustomId(`hangar_next_${page + 1}_${sortBy}_${filterType || 'all'}`)
            .setLabel('Next')
            .setStyle(ButtonStyle.Secondary)
            .setEmoji('➡️')
        );
      }

      // Try to generate a hangar overview image
      try {
        const hangarImage = await generateHangarImage(collectionDisplay.ships, customizationEngine);
        if (hangarImage) {
          const attachment = new AttachmentBuilder(hangarImage, { name: 'hangar_overview.png' });
          embed.setImage('attachment://hangar_overview.png');

          return await interaction.editReply({
            embeds: [embed],
            components: buttons.components.length > 0 ? [buttons] : [],
            files: [attachment]
          });
        }
      } catch (error) {
        logger.warn('Failed to generate hangar image', { error });
      }

      return await interaction.editReply({
        embeds: [embed],
        components: buttons.components.length > 0 ? [buttons] : []
      });

    } catch (error) {
      logger.error('Error in hangar command', { error, userId: interaction.user.id });
      await interaction.reply({
        content: '❌ An error occurred while loading your ship hangar.',
        ephemeral: true
      });
    }
  }
};

async function generateHangarImage(ships: any[], customizationEngine: CustomizationEngine): Promise<Buffer | null> {
  try {
    // Generate a simple hangar overview
    // This is a placeholder - in a real implementation, you'd create a composite image
    if (ships.length === 0) return null;

    // Use the first ship's image as a placeholder
    const firstShip = ships[0];
    const result = await customizationEngine.generateShipImage(firstShip, {});

    if (result.success && result.imageUrl) {
      const imagePath = path.join(__dirname, '../../../assets/ships', path.basename(result.imageUrl));
      if (fs.existsSync(imagePath)) {
        return fs.readFileSync(imagePath);
      }
    }

    return null;
  } catch (error) {
    logger.error('Error generating hangar image', { error });
    return null;
  }
}