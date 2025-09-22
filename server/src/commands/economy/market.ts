// Market command
// Browse player-to-player market listings

import { SlashCommandBuilder, ChatInputCommandInteraction, EmbedBuilder, ActionRowBuilder, StringSelectMenuBuilder } from 'discord.js';
import { MarketEngine } from '../../services/economy/market-engine';
import { MarketRepositoryImpl } from '../../database/repositories/market-repository';
import prisma from '../../database/client';
import { EMBED_COLORS } from '../../utils/formatters/embed-builder';
import { logger } from '../../utils/logger';
import { EMOJIS } from '../../utils/constants/emojis';

const marketRepository = new MarketRepositoryImpl(prisma);
const marketEngine = new MarketEngine(marketRepository);

export const marketCommand = {
  data: new SlashCommandBuilder()
    .setName('market')
    .setDescription('Browse player market listings')
    .addStringOption(option =>
      option.setName('item')
        .setDescription('Filter by specific item')
        .setRequired(false)
    )
    .addStringOption(option =>
      option.setName('type')
        .setDescription('Filter by listing type')
        .setRequired(false)
        .addChoices(
          { name: 'Buy Orders', value: 'BUY' },
          { name: 'Sell Orders', value: 'SELL' }
        )
    ),

  cooldown: 5, // 5 second cooldown

  async execute(interaction: ChatInputCommandInteraction) {
    try {
  const { safeDeferReply } = await import('../../utils/interaction-helpers');
  await safeDeferReply(interaction as any);

      const itemFilter = interaction.options.getString('item');
      const typeFilter = interaction.options.getString('type');

      // Get market listings
      let listings;
      if (itemFilter) {
        listings = await marketRepository.findByItem(itemFilter);
      } else {
        listings = await marketRepository.findActiveListings();
      }

      // Apply type filter
      if (typeFilter) {
        listings = listings.filter(listing => listing.listingType === typeFilter);
      }

      if (listings.length === 0) {
        const embed = new EmbedBuilder()
          .setTitle(`${EMOJIS.storeProfile} Player Market`)
          .setDescription('No active listings found.')
          .setColor(EMBED_COLORS.INFO)
          .setFooter({ text: 'Use /trade to create a listing' });

        await interaction.editReply({ embeds: [embed] });
        return;
      }

      // Group listings by item
      const itemGroups = new Map<string, typeof listings>();
      for (const listing of listings) {
        if (!itemGroups.has(listing.itemId)) {
          itemGroups.set(listing.itemId, []);
        }
        itemGroups.get(listing.itemId)!.push(listing);
      }

      // Create market overview embed
      const embed = new EmbedBuilder()
        .setTitle('🏪 Player Market')
        .setDescription(`Found ${listings.length} active listings across ${itemGroups.size} items`)
        .setColor(EMBED_COLORS.ECONOMY)
        .setFooter({ text: 'Select an item to view details' });

      // Add top items to embed
      const topItems = Array.from(itemGroups.entries()).slice(0, 6);
      for (const [itemId, itemListings] of topItems) {
        if (!itemListings || itemListings.length === 0 || !itemListings[0]) continue;

        const sellOrders = itemListings.filter(l => l.listingType === 'SELL');
        const buyOrders = itemListings.filter(l => l.listingType === 'BUY');

        const lowestSell = sellOrders.length > 0 ? Math.min(...sellOrders.map(l => l.pricePerUnit)) : null;
        const highestBuy = buyOrders.length > 0 ? Math.max(...buyOrders.map(l => l.pricePerUnit)) : null;

        const itemName = itemListings[0].itemName;
        let value = `${sellOrders.length} sell orders`;
        if (lowestSell) value += ` (lowest: ${lowestSell.toLocaleString()})`;
        if (buyOrders.length > 0) value += `\n${buyOrders.length} buy orders`;
        if (highestBuy) value += ` (highest: ${highestBuy.toLocaleString()})`;

        embed.addFields({
          name: itemName,
          value: value,
          inline: true
        });
      }

      // Create select menu for items
      const itemOptions = Array.from(itemGroups.entries()).slice(0, 25).map(([itemId, itemListings]) => {
        if (!itemListings || itemListings.length === 0 || !itemListings[0]) {
          return null;
        }

        const itemName = itemListings[0].itemName;
        const sellCount = itemListings.filter(l => l.listingType === 'SELL').length;
        const buyCount = itemListings.filter(l => l.listingType === 'BUY').length;

        return {
          label: `${itemName} (${sellCount} sell, ${buyCount} buy)`,
          description: `View listings for ${itemName}`,
          value: `market_item_${itemId}`
        };
      }).filter(option => option !== null);

      const selectMenu = new StringSelectMenuBuilder()
        .setCustomId('market_browse')
        .setPlaceholder('Choose an item to view listings')
        .addOptions(itemOptions);

      const row = new ActionRowBuilder<StringSelectMenuBuilder>()
        .addComponents(selectMenu);

      await interaction.editReply({
        embeds: [embed],
        components: [row]
      });

    } catch (error) {
      logger.error('Market command error:', error);
      await interaction.editReply({
        content: '❌ Failed to load market listings. Please try again.'
      });
    }
  }
};

export default marketCommand;