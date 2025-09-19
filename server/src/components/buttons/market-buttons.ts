// Market button components and handlers
// Provides interactive buttons for market gameplay

import { ButtonInteraction, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, StringSelectMenuBuilder } from 'discord.js';
import { MarketEngine } from '@/services/economy/market-engine';
import { MarketRepositoryImpl } from '@/database/repositories/market-repository';
import { UserRepositoryImpl } from '@/database/repositories/user-repository';
import { InventoryRepositoryImpl } from '@/database/repositories/inventory-repository';
import prisma from '@/database/client';
import { EMBED_COLORS } from '@/utils/formatters/embed-builder';
import { logger } from '@/utils/logger';
import { User } from '@/types/game-types';
import { buttonCache } from '@/cache/button-cache';

const marketRepository = new MarketRepositoryImpl(prisma);
const userRepository = new UserRepositoryImpl(prisma);
const inventoryRepository = new InventoryRepositoryImpl(prisma);
const marketEngine = new MarketEngine(marketRepository);

/**
 * Create market action buttons for a listing
 */
export function createMarketListingButtons(listingId: string, canBuy: boolean = true): ActionRowBuilder<ButtonBuilder> {
  const row = new ActionRowBuilder<ButtonBuilder>()
    .addComponents(
      new ButtonBuilder()
        .setCustomId(`market_view_${listingId}`)
        .setLabel('👁️ View Details')
        .setStyle(ButtonStyle.Secondary)
    );

  if (canBuy) {
    row.addComponents(
      new ButtonBuilder()
        .setCustomId(`market_buy_${listingId}`)
        .setLabel('🛒 Buy Now')
        .setStyle(ButtonStyle.Primary)
    );
  }

  return row;
}

/**
 * Create market navigation buttons
 */
export function createMarketNavigationButtons(currentPage: number = 1, totalPages: number = 1): ActionRowBuilder<ButtonBuilder> {
  const row = new ActionRowBuilder<ButtonBuilder>();

  if (currentPage > 1) {
    row.addComponents(
      new ButtonBuilder()
        .setCustomId(`market_page_${currentPage - 1}`)
        .setLabel('⬅️ Previous')
        .setStyle(ButtonStyle.Secondary)
    );
  }

  row.addComponents(
    new ButtonBuilder()
      .setCustomId(`market_refresh_${currentPage}`)
      .setLabel('🔄 Refresh')
      .setStyle(ButtonStyle.Secondary)
  );

  if (currentPage < totalPages) {
    row.addComponents(
      new ButtonBuilder()
        .setCustomId(`market_page_${currentPage + 1}`)
        .setLabel('➡️ Next')
        .setStyle(ButtonStyle.Secondary)
    );
  }

  return row;
}

/**
 * Create market filter buttons
 */
export function createMarketFilterButtons(): ActionRowBuilder<ButtonBuilder> {
  return new ActionRowBuilder<ButtonBuilder>()
    .addComponents(
      new ButtonBuilder()
        .setCustomId('market_filter_buy')
        .setLabel('📈 Buy Orders')
        .setStyle(ButtonStyle.Secondary),
      new ButtonBuilder()
        .setCustomId('market_filter_sell')
        .setLabel('📉 Sell Orders')
        .setStyle(ButtonStyle.Secondary),
      new ButtonBuilder()
        .setCustomId('market_filter_all')
        .setLabel('📊 All Listings')
        .setStyle(ButtonStyle.Secondary),
      new ButtonBuilder()
        .setCustomId('market_my_listings')
        .setLabel('📋 My Listings')
        .setStyle(ButtonStyle.Secondary)
    );
}

/**
 * Handle market view button interaction
 */
export async function handleMarketViewButton(interaction: ButtonInteraction, params: string[]): Promise<void> {
  const listingId = params[0];
  if (!listingId) {
    try {
      await interaction.reply({
        content: '❌ Invalid listing ID.',
        flags: 64 // ephemeral
      });
    } catch (error: any) {
      if (error.code !== 10062 && error.code !== 40060) {
        logger.error('Failed to send invalid listing ID error:', error);
      }
    }
    return;
  }

  try {
    await interaction.deferUpdate();

    const userId = interaction.user.id;

    // Get listing details
    const listing = await marketRepository.findById(listingId);
    if (!listing) {
      await interaction.editReply({
        content: '❌ Listing not found or has expired.',
        embeds: []
      });
      return;
    }

    // Get user data for balance check (try cache first)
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

    // Create detailed listing embed
    const embed = new EmbedBuilder()
      .setTitle(`📦 ${listing.itemName}`)
      .setDescription(`A market listing for ${listing.itemName}.`)
      .setColor(listing.listingType === 'SELL' ? EMBED_COLORS.SUCCESS : EMBED_COLORS.INFO)
      .addFields(
        {
          name: '💰 Price',
          value: `${listing.pricePerUnit.toLocaleString()} credits per unit`,
          inline: true
        },
        {
          name: '📦 Quantity',
          value: `${listing.quantity.toLocaleString()} units available`,
          inline: true
        },
        {
          name: '💵 Total Price',
          value: `${listing.totalPrice.toLocaleString()} credits`,
          inline: true
        },
        {
          name: '🏷️ Type',
          value: listing.listingType === 'SELL' ? '📉 Sell Order' : '📈 Buy Order',
          inline: true
        },
        {
          name: '👤 Seller',
          value: 'Market Seller',
          inline: true
        },
        {
          name: '⏰ Expires',
          value: listing.expiresAt ? `<t:${Math.floor(listing.expiresAt.getTime() / 1000)}:R>` : 'Never',
          inline: true
        }
      )
      .setFooter({
        text: `Your balance: ${user.credits.toLocaleString()} credits`,
        iconURL: interaction.user.displayAvatarURL()
      });

    // Add action buttons
    const canBuy = listing.listingType === 'SELL' &&
                   listing.sellerId !== userId &&
                   user.credits >= listing.totalPrice;

    const row = createMarketListingButtons(listingId, canBuy);

    await interaction.editReply({
      embeds: [embed],
      components: [row]
    });

  } catch (error) {
    logger.error('Market view button error:', error);
    await interaction.editReply({
      content: '❌ Failed to load listing details. Please try again.',
      embeds: []
    });
  }
}

/**
 * Handle market buy button interaction
 */
export async function handleMarketBuyButton(interaction: ButtonInteraction, params: string[]): Promise<void> {
  const listingId = params[0];
  if (!listingId) {
    try {
      await interaction.reply({
        content: '❌ Invalid listing ID.',
        flags: 64 // ephemeral
      });
    } catch (error: any) {
      if (error.code !== 10062 && error.code !== 40060) {
        logger.error('Failed to send invalid listing ID error:', error);
      }
    }
    return;
  }

  try {
    await interaction.deferUpdate();

    const userId = interaction.user.id;

    // Get listing details
    const listing = await marketRepository.findById(listingId);
    if (!listing) {
      await interaction.editReply({
        content: '❌ Listing not found or has expired.',
        embeds: []
      });
      return;
    }

    if (listing.listingType !== 'SELL') {
      await interaction.editReply({
        content: '❌ This is not a sell order.',
        embeds: []
      });
      return;
    }

    if (listing.sellerId === userId) {
      await interaction.editReply({
        content: '❌ You cannot buy your own listing.',
        embeds: []
      });
      return;
    }

    // Get buyer data
    let buyer = await userRepository.findByDiscordId(userId);
    if (!buyer) {
      buyer = await userRepository.create({
        discordId: userId,
        username: interaction.user.username
      });
    }

    // Check if buyer has enough credits
    if (buyer.credits < listing.totalPrice) {
      await interaction.editReply({
        content: `❌ Insufficient credits. You need ${listing.totalPrice.toLocaleString()} credits but only have ${buyer.credits.toLocaleString()}.`,
        embeds: []
      });
      return;
    }

    // Get seller data
    const seller = await userRepository.findById(listing.sellerId);
    if (!seller) {
      await interaction.editReply({
        content: '❌ Seller account not found.',
        embeds: []
      });
      return;
    }

    // Check if listing is still available
    if (!listing.isActive || (listing.expiresAt && listing.expiresAt < new Date())) {
      await interaction.editReply({
        content: '❌ This listing has expired or is no longer available.',
        embeds: []
      });
      return;
    }

    // Process the transaction
    buyer.credits -= listing.totalPrice;
    seller.credits += listing.totalPrice;

    // Update database
    await userRepository.update(buyer.id, {
      credits: buyer.credits,
      lastActive: new Date()
    });

    await userRepository.update(seller.id, {
      credits: seller.credits
    });

    // Invalidate caches since credits changed
    buttonCache.invalidate(userId, 'userStats');
    buttonCache.invalidate(seller.id, 'userStats');
    buttonCache.invalidate(userId, 'marketListings'); // Listings may have changed

    // Add item to buyer's inventory
    await inventoryRepository.create({
      userId,
      itemId: listing.itemId,
      name: listing.itemName,
      type: 'resource',
      quantity: listing.quantity,
      quality: 'standard' as any,
      acquiredAt: new Date()
    });

    // Remove listing from market
    await marketRepository.update(listingId, {
      isActive: false
    });

    // Create success embed
    const embed = new EmbedBuilder()
      .setTitle('✅ Purchase Successful!')
      .setDescription(`You have successfully purchased **${listing.quantity}** units of **${listing.itemName}** for **${listing.totalPrice.toLocaleString()}** credits.`)
      .setColor(EMBED_COLORS.SUCCESS)
      .addFields(
        {
          name: '💰 Amount Paid',
          value: `${listing.totalPrice.toLocaleString()} credits`,
          inline: true
        },
        {
          name: '📦 Items Received',
          value: `${listing.quantity} x ${listing.itemName}`,
          inline: true
        },
        {
          name: '💵 Remaining Balance',
          value: `${buyer.credits.toLocaleString()} credits`,
          inline: true
        }
      )
      .setFooter({
        text: 'Thank you for using the player market!',
        iconURL: interaction.user.displayAvatarURL()
      });

    await interaction.editReply({
      embeds: [embed],
      components: []
    });

  } catch (error) {
    const err = error as Error;
    logger.error('Market buy button error:', {
      error: err.message,
      userId: interaction.user.id,
      listingId,
      stack: err.stack
    });

    // Provide more specific error messages based on error type
    let errorMessage = '❌ Purchase failed. Please try again.';

    if (err.message?.includes('insufficient')) {
      errorMessage = '❌ Insufficient credits for this purchase.';
    } else if (err.message?.includes('not found')) {
      errorMessage = '❌ Listing not found. It may have been purchased or expired.';
    } else if (err.message?.includes('expired')) {
      errorMessage = '❌ This listing has expired.';
    } else if (err.message?.includes('permission')) {
      errorMessage = '❌ You do not have permission to purchase this listing.';
    } else if (err.message?.includes('inventory')) {
      errorMessage = '❌ Failed to add item to inventory. Please contact support.';
    }

    // Try to provide recovery options
    const recoveryRow = new ActionRowBuilder<ButtonBuilder>()
      .addComponents(
        new ButtonBuilder()
          .setCustomId(`market_retry_${listingId}`)
          .setLabel('🔄 Retry Purchase')
          .setStyle(ButtonStyle.Primary),
        new ButtonBuilder()
          .setCustomId('nav_market')
          .setLabel('🏪 Back to Market')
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
  }
}

/**
 * Handle market page navigation button interaction
 */
export async function handleMarketPageButton(interaction: ButtonInteraction, params: string[]): Promise<void> {
  const pageParam = params[0];
  if (!pageParam) {
    await interaction.reply({
      content: '❌ Invalid page number.',
      ephemeral: true
    });
    return;
  }

  const page = parseInt(pageParam);
  if (isNaN(page) || page < 1) {
    await interaction.reply({
      content: '❌ Invalid page number.',
      ephemeral: true
    });
    return;
  }

  try {
    await interaction.deferUpdate();

    // Get market listings for the page
    const listings = await marketRepository.findActiveListings();
    const itemsPerPage = 10;
    const totalPages = Math.ceil(listings.length / itemsPerPage);
    const startIndex = (page - 1) * itemsPerPage;
    const endIndex = startIndex + itemsPerPage;
    const pageListings = listings.slice(startIndex, endIndex);

    if (pageListings.length === 0) {
      await interaction.editReply({
        content: '❌ No listings found on this page.',
        embeds: []
      });
      return;
    }

    // Create market overview embed
    const embed = new EmbedBuilder()
      .setTitle('🏪 Player Market')
      .setDescription(`Page ${page}/${totalPages} - ${listings.length} active listings`)
      .setColor(EMBED_COLORS.ECONOMY)
      .setFooter({ text: 'Select an item to view details' });

    // Add listings to embed
    const itemFields = pageListings.slice(0, 8).map(listing => ({
      name: `${listing.itemName} (${listing.quantity})`,
      value: `${listing.pricePerUnit.toLocaleString()} credits each\n${listing.listingType === 'SELL' ? '📉 Sell' : '📈 Buy'} by Market Seller`,
        inline: true
      }));

      embed.addFields(itemFields);    // Create select menu for items
    const itemOptions = pageListings.slice(0, 25).map(listing => ({
      label: `${listing.itemName} - ${listing.pricePerUnit.toLocaleString()} credits`,
      description: `${listing.quantity} units - ${listing.listingType} order`,
      value: `market_item_${listing.id}`
    }));

    const selectMenu = new StringSelectMenuBuilder()
      .setCustomId(`market_browse_page_${page}`)
      .setPlaceholder('Choose an item to view listings')
      .addOptions(itemOptions);

    const selectRow = new ActionRowBuilder<StringSelectMenuBuilder>()
      .addComponents(selectMenu);

    const navRow = createMarketNavigationButtons(page, totalPages);

    await interaction.editReply({
      embeds: [embed],
      components: [selectRow, navRow]
    });

  } catch (error) {
    logger.error('Market page button error:', error);
    await interaction.editReply({
      content: '❌ Failed to load page. Please try again.',
      embeds: []
    });
  }
}

/**
 * Handle market refresh button interaction
 */
export async function handleMarketRefreshButton(interaction: ButtonInteraction, params: string[]): Promise<void> {
  const pageParam = params[0] || '1';
  const page = parseInt(pageParam);

  if (isNaN(page) || page < 1) {
    await interaction.reply({
      content: '❌ Invalid page number.',
      ephemeral: true
    });
    return;
  }

  try {
    await interaction.deferUpdate();

    // Re-fetch market data
    const listings = await marketRepository.findActiveListings();
    const itemsPerPage = 10;
    const totalPages = Math.ceil(listings.length / itemsPerPage);
    const startIndex = (page - 1) * itemsPerPage;
    const endIndex = startIndex + itemsPerPage;
    const pageListings = listings.slice(startIndex, endIndex);

    // Create refreshed market embed
    const embed = new EmbedBuilder()
      .setTitle('🏪 Player Market (Refreshed)')
      .setDescription(`Page ${page}/${totalPages} - ${listings.length} active listings`)
      .setColor(EMBED_COLORS.ECONOMY)
      .setFooter({ text: 'Market data updated', iconURL: interaction.user.displayAvatarURL() });

    if (pageListings.length > 0) {
      const itemFields = pageListings.slice(0, 8).map(listing => ({
        name: `${listing.itemName} (${listing.quantity})`,
        value: `${listing.pricePerUnit.toLocaleString()} credits each\n${listing.listingType === 'SELL' ? '📉 Sell' : '📈 Buy'} by Market Seller`,
        inline: true
      }));

      embed.addFields(itemFields);

      // Create select menu
      const itemOptions = pageListings.slice(0, 25).map(listing => ({
        label: `${listing.itemName} - ${listing.pricePerUnit.toLocaleString()} credits`,
        description: `${listing.quantity} units - ${listing.listingType} order`,
        value: `market_item_${listing.id}`
      }));

      const selectMenu = new StringSelectMenuBuilder()
        .setCustomId(`market_browse_page_${page}`)
        .setPlaceholder('Choose an item to view listings')
        .addOptions(itemOptions);

      const selectRow = new ActionRowBuilder<StringSelectMenuBuilder>()
        .addComponents(selectMenu);

      const navRow = createMarketNavigationButtons(page, totalPages);

      await interaction.editReply({
        embeds: [embed],
        components: [selectRow, navRow]
      });
    } else {
      embed.addFields({
        name: '📭 No Listings',
        value: 'No active listings found.',
        inline: false
      });

      await interaction.editReply({
        embeds: [embed],
        components: []
      });
    }

  } catch (error) {
    logger.error('Market refresh button error:', error);
    await interaction.editReply({
      content: '❌ Failed to refresh market data. Please try again.',
      embeds: []
    });
  }
}

/**
 * Handle market filter button interaction
 */
export async function handleMarketFilterButton(interaction: ButtonInteraction, filterType: string): Promise<void> {
  try {
    await interaction.deferUpdate();

    let listings;
    let filterDescription = '';

    switch (filterType) {
      case 'buy':
        listings = await marketRepository.findActiveListings();
        listings = listings.filter(l => l.listingType === 'BUY');
        filterDescription = 'Buy Orders Only';
        break;
      case 'sell':
        listings = await marketRepository.findActiveListings();
        listings = listings.filter(l => l.listingType === 'SELL');
        filterDescription = 'Sell Orders Only';
        break;
      case 'all':
        listings = await marketRepository.findActiveListings();
        filterDescription = 'All Listings';
        break;
      default:
        listings = await marketRepository.findActiveListings();
        filterDescription = 'All Listings';
    }

    if (listings.length === 0) {
      const embed = new EmbedBuilder()
        .setTitle(`🏪 Player Market - ${filterDescription}`)
        .setDescription('No listings found matching your filter.')
        .setColor(EMBED_COLORS.INFO)
        .setFooter({ text: 'Try a different filter or check back later' });

      await interaction.editReply({
        embeds: [embed],
        components: [createMarketFilterButtons()]
      });
      return;
    }

    // Create filtered market embed
    const embed = new EmbedBuilder()
      .setTitle(`🏪 Player Market - ${filterDescription}`)
      .setDescription(`Found ${listings.length} listings`)
      .setColor(EMBED_COLORS.ECONOMY)
      .setFooter({ text: 'Select an item to view details' });

    // Add top listings to embed
    const topListings = listings.slice(0, 6);
    for (const listing of topListings) {
      embed.addFields({
        name: `${listing.itemName} (${listing.quantity})`,
        value: `${listing.pricePerUnit.toLocaleString()} credits each\n${listing.listingType === 'SELL' ? '📉 Sell' : '📈 Buy'} by Market Seller`,
        inline: true
      });
    }

    // Create select menu for filtered items
    const itemOptions = listings.slice(0, 25).map(listing => ({
      label: `${listing.itemName} - ${listing.pricePerUnit.toLocaleString()} credits`,
      description: `${listing.quantity} units - ${listing.listingType} order`,
      value: `market_item_${listing.id}`
    }));

    const selectMenu = new StringSelectMenuBuilder()
      .setCustomId(`market_browse_filtered_${filterType}`)
      .setPlaceholder('Choose an item to view listings')
      .addOptions(itemOptions);

    const selectRow = new ActionRowBuilder<StringSelectMenuBuilder>()
      .addComponents(selectMenu);

    const filterRow = createMarketFilterButtons();

    await interaction.editReply({
      embeds: [embed],
      components: [selectRow, filterRow]
    });

  } catch (error) {
    logger.error('Market filter button error:', error);
    await interaction.editReply({
      content: '❌ Failed to apply filter. Please try again.',
      embeds: []
    });
  }
}