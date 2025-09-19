// Market embed components
// Provides rich embeds for market listings, prices, and trading information

import { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } from 'discord.js';
import { MarketListing, User } from '@/types/game-types';
import { EMBED_COLORS } from '@/utils/formatters/embed-builder';
import { formatCredits } from '@/utils/formatters/number-formatter';
import { formatRelativeTime } from '@/utils/formatters/time-formatter';
import { logger } from '@/utils/logger';

/**
 * Create a market listings embed
 */
export function createMarketListingsEmbed(
  listings: MarketListing[],
  category: string = 'all',
  page: number = 1,
  totalPages: number = 1
): EmbedBuilder {
  const embed = new EmbedBuilder()
    .setTitle(`💰 ${category === 'all' ? 'Market Listings' : `${category.toUpperCase()} Listings`}`)
    .setColor(EMBED_COLORS.ECONOMY)
    .setDescription(`Browse available items for sale`);

  if (listings.length === 0) {
    embed.addFields({
      name: '📦 No Listings',
      value: `No ${category} listings available at the moment.`,
      inline: false
    });
  } else {
    // Group listings by type for better organization
    const sellListings = listings.filter(l => l.listingType === 'sell');
    const buyListings = listings.filter(l => l.listingType === 'buy');

    if (sellListings.length > 0) {
      const sellText = sellListings
        .slice(0, 5) // Limit for embed size
        .map(listing => formatMarketListing(listing))
        .join('\n\n');

      embed.addFields({
        name: '🛒 Items for Sale',
        value: sellText,
        inline: false
      });
    }

    if (buyListings.length > 0) {
      const buyText = buyListings
        .slice(0, 5) // Limit for embed size
        .map(listing => formatMarketListing(listing))
        .join('\n\n');

      embed.addFields({
        name: '💰 Buy Orders',
        value: buyText,
        inline: false
      });
    }
  }

  embed.setFooter({
    text: `Page ${page}/${totalPages} • Use buttons to navigate`,
    iconURL: 'https://cdn.discordapp.com/emojis/market.webp'
  });

  return embed;
}

/**
 * Create a single market listing detail embed
 */
export function createMarketListingDetailEmbed(
  listing: MarketListing,
  seller?: { username: string; level: number }
): EmbedBuilder {
  const embed = new EmbedBuilder()
    .setTitle(`${listing.listingType === 'sell' ? '🛒' : '💰'} ${listing.itemName}`)
    .setColor(listing.listingType === 'sell' ? EMBED_COLORS.SUCCESS : EMBED_COLORS.INFO)
    .setDescription(`${listing.listingType === 'sell' ? 'Item for sale' : 'Buy order'}`);

  embed.addFields([
    {
      name: '📊 Listing Details',
      value: [
        `**Item:** ${listing.itemName}`,
        `**Quantity:** ${listing.quantity.toLocaleString()}`,
        `**Price per Unit:** ${formatCredits(listing.pricePerUnit)}`,
        `**Total Price:** ${formatCredits(listing.totalPrice)}`,
        `**Type:** ${listing.listingType === 'sell' ? 'Selling' : 'Buying'}`
      ].join('\n'),
      inline: true
    },
    {
      name: '⏰ Timing',
      value: [
        `**Listed:** ${formatRelativeTime(listing.createdAt)}`,
        listing.expiresAt ? `**Expires:** ${formatRelativeTime(listing.expiresAt)}` : '**Status:** Permanent',
        `**Active:** ${listing.isActive ? '✅ Yes' : '❌ No'}`
      ].join('\n'),
      inline: true
    }
  ]);

  if (seller) {
    embed.addFields({
      name: '👤 Seller Information',
      value: [
        `**Username:** ${seller.username}`,
        `**Level:** ${seller.level}`
      ].join('\n'),
      inline: false
    });
  }

  return embed;
}

/**
 * Create a market transaction history embed
 */
export function createMarketTransactionHistoryEmbed(
  transactions: Array<{
    id: string;
    itemName: string;
    quantity: number;
    pricePerUnit: number;
    totalPrice: number;
    transactionType: 'buy' | 'sell';
    timestamp: Date;
    counterpartyName: string;
  }>,
  userId: string
): EmbedBuilder {
  const embed = new EmbedBuilder()
    .setTitle(`📈 Transaction History`)
    .setColor(EMBED_COLORS.ECONOMY)
    .setDescription(`Your recent market transactions`);

  if (transactions.length === 0) {
    embed.addFields({
      name: '📊 No Transactions',
      value: 'You haven\'t made any market transactions yet.',
      inline: false
    });
  } else {
    const transactionList = transactions
      .slice(0, 8) // Limit for embed size
      .map(tx => {
        const action = tx.transactionType === 'buy' ? 'Bought from' : 'Sold to';
        const priceChange = tx.transactionType === 'buy' ? '-' : '+';

        return `${tx.transactionType === 'buy' ? '🛒' : '💰'} **${tx.itemName}** x${tx.quantity}\n` +
               `${action} ${tx.counterpartyName}\n` +
               `Price: ${priceChange}${formatCredits(tx.totalPrice)} • ${formatRelativeTime(tx.timestamp)}`;
      })
      .join('\n\n');

    embed.addFields({
      name: '📋 Recent Transactions',
      value: transactionList,
      inline: false
    });

    // Calculate summary
    const totalBought = transactions
      .filter(tx => tx.transactionType === 'buy')
      .reduce((sum, tx) => sum + tx.totalPrice, 0);

    const totalSold = transactions
      .filter(tx => tx.transactionType === 'sell')
      .reduce((sum, tx) => sum + tx.totalPrice, 0);

    embed.addFields({
      name: '💵 Summary',
      value: [
        `**Total Bought:** ${formatCredits(totalBought)}`,
        `**Total Sold:** ${formatCredits(totalSold)}`,
        `**Net:** ${formatCredits(totalSold - totalBought)}`
      ].join('\n'),
      inline: true
    });
  }

  return embed;
}

/**
 * Create a market analytics embed
 */
export function createMarketAnalyticsEmbed(analytics: {
  totalListings: number;
  activeListings: number;
  totalVolume: number;
  averagePrice: number;
  topItems: Array<{ name: string; volume: number; avgPrice: number }>;
  priceTrends: Array<{ item: string; change: number; period: string }>;
}): EmbedBuilder {
  const embed = new EmbedBuilder()
    .setTitle(`📊 Market Analytics`)
    .setColor(EMBED_COLORS.INFO)
    .setDescription(`Current market statistics and trends`);

  embed.addFields([
    {
      name: '📈 Market Overview',
      value: [
        `**Total Listings:** ${analytics.totalListings.toLocaleString()}`,
        `**Active Listings:** ${analytics.activeListings.toLocaleString()}`,
        `**Total Volume:** ${formatCredits(analytics.totalVolume)}`,
        `**Average Price:** ${formatCredits(analytics.averagePrice)}`
      ].join('\n'),
      inline: true
    }
  ]);

  if (analytics.topItems.length > 0) {
    const topItemsText = analytics.topItems
      .slice(0, 5)
      .map((item, index) =>
        `${index + 1}. **${item.name}**\n` +
        `Volume: ${formatCredits(item.volume)} | Avg: ${formatCredits(item.avgPrice)}`
      )
      .join('\n\n');

    embed.addFields({
      name: '🏆 Top Items',
      value: topItemsText,
      inline: true
    });
  }

  if (analytics.priceTrends.length > 0) {
    const trendsText = analytics.priceTrends
      .slice(0, 5)
      .map(trend =>
        `**${trend.item}:** ${trend.change > 0 ? '📈' : '📉'} ${Math.abs(trend.change)}% (${trend.period})`
      )
      .join('\n');

    embed.addFields({
      name: '📊 Price Trends',
      value: trendsText,
      inline: false
    });
  }

  embed.setFooter({
    text: 'Market data updates every 5 minutes',
    iconURL: 'https://cdn.discordapp.com/emojis/analytics.webp'
  });

  return embed;
}

/**
 * Create a market search results embed
 */
export function createMarketSearchEmbed(
  query: string,
  results: MarketListing[],
  totalResults: number
): EmbedBuilder {
  const embed = new EmbedBuilder()
    .setTitle(`🔍 Search Results: "${query}"`)
    .setColor(EMBED_COLORS.PRIMARY)
    .setDescription(`Found ${totalResults} matching listings`);

  if (results.length === 0) {
    embed.addFields({
      name: '❌ No Results',
      value: `No listings found matching "${query}". Try different keywords.`,
      inline: false
    });
  } else {
    const resultsText = results
      .slice(0, 6) // Limit for embed size
      .map(listing => formatMarketListing(listing))
      .join('\n\n');

    embed.addFields({
      name: '📦 Matching Listings',
      value: resultsText,
      inline: false
    });

    if (totalResults > results.length) {
      embed.addFields({
        name: '📄 More Results',
        value: `Showing ${results.length} of ${totalResults} results. Use pagination to see more.`,
        inline: false
      });
    }
  }

  return embed;
}

/**
 * Create a market price alert embed
 */
export function createPriceAlertEmbed(
  itemName: string,
  currentPrice: number,
  targetPrice: number,
  alertType: 'above' | 'below'
): EmbedBuilder {
  const triggered = alertType === 'above' ? currentPrice >= targetPrice : currentPrice <= targetPrice;

  const embed = new EmbedBuilder()
    .setTitle(`${triggered ? '🚨' : '⏰'} Price Alert`)
    .setColor(triggered ? EMBED_COLORS.WARNING : EMBED_COLORS.INFO)
    .setDescription(`Price alert for ${itemName}`);

  embed.addFields([
    {
      name: '📊 Price Information',
      value: [
        `**Item:** ${itemName}`,
        `**Current Price:** ${formatCredits(currentPrice)}`,
        `**Target Price:** ${formatCredits(targetPrice)}`,
        `**Condition:** ${alertType === 'above' ? 'Price goes above' : 'Price goes below'} target`,
        `**Status:** ${triggered ? '✅ TRIGGERED' : '⏳ Active'}`
      ].join('\n'),
      inline: true
    }
  ]);

  if (triggered) {
    embed.setFooter({
      text: 'Alert triggered! Check the market for this item.',
      iconURL: 'https://cdn.discordapp.com/emojis/alert.webp'
    });
  }

  return embed;
}

// Helper function to format market listings
function formatMarketListing(listing: MarketListing): string {
  const typeEmoji = listing.listingType === 'sell' ? '🛒' : '💰';
  const statusEmoji = listing.isActive ? '✅' : '❌';

  return `${typeEmoji} **${listing.itemName}**\n` +
         `Quantity: ${listing.quantity.toLocaleString()} | ` +
         `Price: ${formatCredits(listing.pricePerUnit)} each\n` +
         `Total: ${formatCredits(listing.totalPrice)} | ` +
         `Status: ${statusEmoji} ${listing.isActive ? 'Active' : 'Inactive'}`;
}