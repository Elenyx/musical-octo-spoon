// Trade command
// Create market listings for player-to-player trading

import { SlashCommandBuilder, ChatInputCommandInteraction, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } from 'discord.js';
import { TradeValidator } from '../../services/economy/trade-validator';
import { MarketRepositoryImpl } from '../../database/repositories/market-repository';
import { UserRepositoryImpl } from '../../database/repositories/user-repository';
import prisma from '../../database/client';
import { EMBED_COLORS } from '../../utils/formatters/embed-builder';
import { logger } from '../../utils/logger';

const tradeValidator = new TradeValidator();
const marketRepository = new MarketRepositoryImpl(prisma);
const userRepository = new UserRepositoryImpl(prisma);

export const tradeCommand = {
  data: new SlashCommandBuilder()
    .setName('trade')
    .setDescription('Create a market listing for trading')
    .addStringOption(option =>
      option.setName('action')
        .setDescription('What do you want to do?')
        .setRequired(true)
        .addChoices(
          { name: 'Create Sell Listing', value: 'sell' },
          { name: 'Create Buy Listing', value: 'buy' },
          { name: 'View My Listings', value: 'listings' }
        )
    )
    .addStringOption(option =>
      option.setName('item')
        .setDescription('Item name or ID')
        .setRequired(false)
    )
    .addIntegerOption(option =>
      option.setName('quantity')
        .setDescription('How many items?')
        .setRequired(false)
        .setMinValue(1)
    )
    .addIntegerOption(option =>
      option.setName('price')
        .setDescription('Price per unit (in credits)')
        .setRequired(false)
        .setMinValue(1)
    ),

  cooldown: 10, // 10 second cooldown

  async execute(interaction: ChatInputCommandInteraction) {
    try {
  const { safeDeferReply } = await import('../../utils/interaction-helpers');
  await safeDeferReply(interaction as any);

      const userId = interaction.user.id;
      const action = interaction.options.getString('action', true);

      // Get user data
      let user = await userRepository.findByDiscordId(userId);
      if (!user) {
        user = await userRepository.create({
          discordId: userId,
          username: interaction.user.username
        });
      }

      switch (action) {
        case 'sell':
        case 'buy':
          await handleCreateListing(interaction, userId, action);
          break;

        case 'listings':
          await handleViewListings(interaction, userId);
          break;

        default:
          await interaction.editReply({
            content: '❌ Invalid action specified.'
          });
      }

    } catch (error) {
      logger.error('Trade command error:', error);
      await interaction.editReply({
        content: '❌ Failed to process trade request. Please try again.'
      });
    }
  }
};

async function handleCreateListing(
  interaction: ChatInputCommandInteraction,
  userId: string,
  action: 'sell' | 'buy'
) {
  const item = interaction.options.getString('item');
  const quantity = interaction.options.getInteger('quantity');
  const price = interaction.options.getInteger('price');

  if (!item || !quantity || !price) {
    const embed = new EmbedBuilder()
      .setTitle(`📝 Create ${action === 'sell' ? 'Sell' : 'Buy'} Listing`)
      .setDescription('Please provide all required information:')
      .addFields([
        { name: 'Item', value: item || 'Not specified', inline: true },
        { name: 'Quantity', value: quantity?.toString() || 'Not specified', inline: true },
        { name: 'Price per Unit', value: price ? `${price.toLocaleString()} credits` : 'Not specified', inline: true }
      ])
      .setColor(EMBED_COLORS.WARNING)
      .setFooter({ text: 'Use the command again with all parameters' });

    await interaction.editReply({ embeds: [embed] });
    return;
  }

  // Validate the trade
  const tradeRequest = {
    userId,
    itemId: item,
    quantity,
    pricePerUnit: price,
    tradeType: 'market_listing' as const,
  };

  const validation = await tradeValidator.validateTrade(tradeRequest);

  if (!validation.isValid) {
    const embed = new EmbedBuilder()
      .setTitle('❌ Listing Validation Failed')
      .setDescription('Your listing could not be created:')
      .addFields([
        { name: 'Errors', value: validation.errors.join('\n') || 'Unknown error', inline: false }
      ])
      .setColor(EMBED_COLORS.ERROR);

    if (validation.warnings.length > 0) {
      embed.addFields([
        { name: 'Warnings', value: validation.warnings.join('\n'), inline: false }
      ]);
    }

    await interaction.editReply({ embeds: [embed] });
    return;
  }

  // Create the listing
  try {
    const listing = await marketRepository.createListing({
      sellerId: userId,
      itemId: item,
      itemName: item, // For now, use item ID as name
      quantity,
      pricePerUnit: price,
      totalPrice: quantity * price,
      listingType: action.toUpperCase() as 'SELL' | 'BUY',
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 days
      isActive: true
    });

    const embed = new EmbedBuilder()
      .setTitle('✅ Listing Created Successfully')
      .setDescription(`Your ${action} listing has been posted to the market!`)
      .addFields([
        { name: 'Item', value: listing.itemName, inline: true },
        { name: 'Quantity', value: listing.quantity.toString(), inline: true },
        { name: 'Price per Unit', value: `${listing.pricePerUnit.toLocaleString()} credits`, inline: true },
        { name: 'Total Value', value: `${listing.totalPrice.toLocaleString()} credits`, inline: true },
        { name: 'Expires', value: `<t:${Math.floor(listing.expiresAt!.getTime() / 1000)}:R>`, inline: true }
      ])
      .setColor(EMBED_COLORS.SUCCESS)
      .setFooter({ text: `Listing ID: ${listing.id}` });

    await interaction.editReply({ embeds: [embed] });

  } catch (error) {
    logger.error('Failed to create listing:', error);
    await interaction.editReply({
      content: '❌ Failed to create listing. Please try again.'
    });
  }
}

async function handleViewListings(interaction: ChatInputCommandInteraction, userId: string) {
  const listings = await marketRepository.findBySeller(userId);

  if (listings.length === 0) {
    const embed = new EmbedBuilder()
      .setTitle('📋 Your Market Listings')
      .setDescription('You have no active listings.')
      .setColor(EMBED_COLORS.INFO)
      .setFooter({ text: 'Use /trade sell or /trade buy to create listings' });

    await interaction.editReply({ embeds: [embed] });
    return;
  }

  const embed = new EmbedBuilder()
    .setTitle('📋 Your Market Listings')
    .setDescription(`You have ${listings.length} active listings:`)
    .setColor(EMBED_COLORS.ECONOMY);

  // Add listings (max 10 to avoid embed limits)
  const displayListings = listings.slice(0, 10);
  for (const listing of displayListings) {
    const status = listing.isActive ? 'Active' : 'Inactive';
    const type = listing.listingType === 'SELL' ? 'Selling' : 'Buying';

    embed.addFields({
      name: `${listing.itemName} (${status})`,
      value: `${type} ${listing.quantity} @ ${listing.pricePerUnit.toLocaleString()} credits each\nTotal: ${listing.totalPrice.toLocaleString()} credits`,
      inline: false
    });
  }

  if (listings.length > 10) {
    embed.setFooter({ text: `Showing 10 of ${listings.length} listings` });
  }

  await interaction.editReply({ embeds: [embed] });
}

export default tradeCommand;