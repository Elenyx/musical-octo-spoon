// Shop modal components
// Provides user input forms for shop transactions

import {
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  ActionRowBuilder,
  EmbedBuilder,
  ButtonBuilder,
  ButtonStyle
} from 'discord.js';
import { ShopItem, Shop } from '@/services/economy/shop-manager';
import { EMBED_COLORS } from '@/utils/formatters/embed-builder';
import { formatCredits } from '@/utils/formatters/number-formatter';
import { logger } from '@/utils/logger';

/**
 * Create a shop purchase modal
 */
export function createShopPurchaseModal(item: ShopItem, shop: Shop): ModalBuilder {
  const modal = new ModalBuilder()
    .setCustomId('shop_purchase_modal')
    .setTitle(`Purchase ${item.name}`);

  const itemInfoInput = new TextInputBuilder()
    .setCustomId('item_info')
    .setLabel('Item Information')
    .setStyle(TextInputStyle.Paragraph)
    .setValue(
      `Item: ${item.name}\n` +
      `Type: ${item.type}\n` +
      `Description: ${item.description}\n` +
      `Stock: ${item.stock}/${item.maxStock}\n` +
      `Buy Price: ${formatCredits(Math.ceil(item.basePrice * shop.markup))}`
    )
    .setRequired(false);

  const quantityInput = new TextInputBuilder()
    .setCustomId('purchase_quantity')
    .setLabel('Quantity to Purchase')
    .setStyle(TextInputStyle.Short)
    .setPlaceholder(`Maximum: ${item.stock}`)
    .setRequired(true);

  const confirmationInput = new TextInputBuilder()
    .setCustomId('purchase_confirmation')
    .setLabel('Type "BUY" to confirm purchase')
    .setStyle(TextInputStyle.Short)
    .setPlaceholder('BUY')
    .setRequired(true);

  const firstRow = new ActionRowBuilder<TextInputBuilder>().addComponents(itemInfoInput);
  const secondRow = new ActionRowBuilder<TextInputBuilder>().addComponents(quantityInput);
  const thirdRow = new ActionRowBuilder<TextInputBuilder>().addComponents(confirmationInput);

  modal.addComponents(firstRow, secondRow, thirdRow);

  return modal;
}

/**
 * Create a shop sell modal
 */
export function createShopSellModal(item: ShopItem, shop: Shop): ModalBuilder {
  const modal = new ModalBuilder()
    .setCustomId('shop_sell_modal')
    .setTitle(`Sell ${item.name}`);

  const itemInfoInput = new TextInputBuilder()
    .setCustomId('sell_item_info')
    .setLabel('Item Information')
    .setStyle(TextInputStyle.Paragraph)
    .setValue(
      `Item: ${item.name}\n` +
      `Type: ${item.type}\n` +
      `Description: ${item.description}\n` +
      `Sell Price: ${formatCredits(Math.floor(item.basePrice * shop.markdown))}`
    )
    .setRequired(false);

  const quantityInput = new TextInputBuilder()
    .setCustomId('sell_quantity')
    .setLabel('Quantity to Sell')
    .setStyle(TextInputStyle.Short)
    .setPlaceholder('How many do you want to sell?')
    .setRequired(true);

  const reasonInput = new TextInputBuilder()
    .setCustomId('sell_reason')
    .setLabel('Reason for Selling (Optional)')
    .setStyle(TextInputStyle.Short)
    .setPlaceholder('Need credits, upgrading, etc.')
    .setRequired(false);

  const confirmationInput = new TextInputBuilder()
    .setCustomId('sell_confirmation')
    .setLabel('Type "SELL" to confirm')
    .setStyle(TextInputStyle.Short)
    .setPlaceholder('SELL')
    .setRequired(true);

  const firstRow = new ActionRowBuilder<TextInputBuilder>().addComponents(itemInfoInput);
  const secondRow = new ActionRowBuilder<TextInputBuilder>().addComponents(quantityInput);
  const thirdRow = new ActionRowBuilder<TextInputBuilder>().addComponents(reasonInput);
  const fourthRow = new ActionRowBuilder<TextInputBuilder>().addComponents(confirmationInput);

  modal.addComponents(firstRow, secondRow, thirdRow, fourthRow);

  return modal;
}

/**
 * Create a bulk shop purchase modal
 */
export function createBulkShopPurchaseModal(shop: Shop): ModalBuilder {
  const modal = new ModalBuilder()
    .setCustomId('bulk_shop_purchase_modal')
    .setTitle(`Bulk Purchase from ${shop.name}`);

  const shopInfoInput = new TextInputBuilder()
    .setCustomId('shop_info')
    .setLabel('Shop Information')
    .setStyle(TextInputStyle.Paragraph)
    .setValue(
      `Shop: ${shop.name}\n` +
      `Type: ${shop.type}\n` +
      `Location: ${shop.location}\n` +
      `Markup: ${(shop.markup * 100 - 100).toFixed(0)}%`
    )
    .setRequired(false);

  const itemsInput = new TextInputBuilder()
    .setCustomId('bulk_purchase_items')
    .setLabel('Items to Purchase (format: item_id,quantity)')
    .setStyle(TextInputStyle.Paragraph)
    .setPlaceholder(
      'fuel_cell,5\nrepair_kit,2\niron_ore,10\n\n' +
      'Available items:\n' +
      shop.items.map(item => `${item.id} (${item.stock} available)`).join('\n')
    )
    .setRequired(true);

  const paymentMethodInput = new TextInputBuilder()
    .setCustomId('payment_method')
    .setLabel('Payment Method')
    .setStyle(TextInputStyle.Short)
    .setPlaceholder('credits (default)')
    .setRequired(false);

  const firstRow = new ActionRowBuilder<TextInputBuilder>().addComponents(shopInfoInput);
  const secondRow = new ActionRowBuilder<TextInputBuilder>().addComponents(itemsInput);
  const thirdRow = new ActionRowBuilder<TextInputBuilder>().addComponents(paymentMethodInput);

  modal.addComponents(firstRow, secondRow, thirdRow);

  return modal;
}

/**
 * Create a shop restock notification modal
 */
export function createShopRestockModal(shop: Shop, restockedItems: ShopItem[]): ModalBuilder {
  const modal = new ModalBuilder()
    .setCustomId('shop_restock_modal')
    .setTitle(`${shop.name} - Restock Complete`);

  const restockInfoInput = new TextInputBuilder()
    .setCustomId('restock_info')
    .setLabel('Restock Summary')
    .setStyle(TextInputStyle.Paragraph)
    .setValue(
      `Shop: ${shop.name}\n` +
      `Location: ${shop.location}\n` +
      `Restock completed at: ${new Date().toLocaleString()}\n\n` +
      'Restocked Items:\n' +
      restockedItems.map(item =>
        `${item.name}: ${item.stock}/${item.maxStock} (+${item.restockRate})`
      ).join('\n')
    )
    .setRequired(false);

  const notificationInput = new TextInputBuilder()
    .setCustomId('restock_notification')
    .setLabel('Notification Preference')
    .setStyle(TextInputStyle.Short)
    .setPlaceholder('notify_me, ignore, or leave empty')
    .setRequired(false);

  const firstRow = new ActionRowBuilder<TextInputBuilder>().addComponents(restockInfoInput);
  const secondRow = new ActionRowBuilder<TextInputBuilder>().addComponents(notificationInput);

  modal.addComponents(firstRow, secondRow);

  return modal;
}

/**
 * Create a shop customization modal
 */
export function createShopCustomizationModal(shop: Shop): ModalBuilder {
  const modal = new ModalBuilder()
    .setCustomId('shop_customization_modal')
    .setTitle(`Customize ${shop.name}`);

  const currentSettingsInput = new TextInputBuilder()
    .setCustomId('current_settings')
    .setLabel('Current Shop Settings')
    .setStyle(TextInputStyle.Paragraph)
    .setValue(
      `Name: ${shop.name}\n` +
      `Type: ${shop.type}\n` +
      `Markup: ${(shop.markup * 100 - 100).toFixed(0)}%\n` +
      `Markdown: ${(100 - shop.markdown * 100).toFixed(0)}%\n` +
      `Restock Interval: ${shop.restockInterval} minutes\n` +
      `Status: ${shop.isOpen ? 'Open' : 'Closed'}`
    )
    .setRequired(false);

  const newMarkupInput = new TextInputBuilder()
    .setCustomId('new_markup')
    .setLabel('New Markup Percentage (e.g., 1.15 for 15%)')
    .setStyle(TextInputStyle.Short)
    .setPlaceholder('1.10')
    .setRequired(false);

  const newMarkdownInput = new TextInputBuilder()
    .setCustomId('new_markdown')
    .setLabel('New Markdown Percentage (e.g., 0.85 for 15% off)')
    .setStyle(TextInputStyle.Short)
    .setPlaceholder('0.80')
    .setRequired(false);

  const restockIntervalInput = new TextInputBuilder()
    .setCustomId('restock_interval')
    .setLabel('Restock Interval (minutes)')
    .setStyle(TextInputStyle.Short)
    .setPlaceholder('60')
    .setRequired(false);

  const firstRow = new ActionRowBuilder<TextInputBuilder>().addComponents(currentSettingsInput);
  const secondRow = new ActionRowBuilder<TextInputBuilder>().addComponents(newMarkupInput);
  const thirdRow = new ActionRowBuilder<TextInputBuilder>().addComponents(newMarkdownInput);
  const fourthRow = new ActionRowBuilder<TextInputBuilder>().addComponents(restockIntervalInput);

  modal.addComponents(firstRow, secondRow, thirdRow, fourthRow);

  return modal;
}

/**
 * Create shop transaction confirmation embed
 */
export function createShopTransactionEmbed(
  transaction: {
    itemName: string;
    quantity: number;
    pricePerUnit: number;
    totalPrice: number;
    transactionType: 'buy' | 'sell';
    shopName: string;
  },
  success: boolean,
  errorMessage?: string
): EmbedBuilder {
  const embed = new EmbedBuilder()
    .setTitle(success ? '✅ Shop Transaction Complete' : '❌ Shop Transaction Failed')
    .setColor(success ? EMBED_COLORS.SUCCESS : EMBED_COLORS.ERROR)
    .setDescription(
      success
        ? `Successfully ${transaction.transactionType === 'buy' ? 'purchased from' : 'sold to'} ${transaction.shopName}`
        : `Failed to complete transaction: ${errorMessage || 'Unknown error'}`
    );

  if (success) {
    embed.addFields([
      {
        name: '📊 Transaction Details',
        value: [
          `**Item:** ${transaction.itemName}`,
          `**Quantity:** ${transaction.quantity.toLocaleString()}`,
          `**Price per Unit:** ${formatCredits(transaction.pricePerUnit)}`,
          `**Total:** ${formatCredits(transaction.totalPrice)}`,
          `**Type:** ${transaction.transactionType === 'buy' ? 'Purchase' : 'Sale'}`
        ].join('\n'),
        inline: true
      }
    ]);

    embed.setFooter({
      text: `Transaction completed at ${new Date().toLocaleString()}`,
      iconURL: 'https://cdn.discordapp.com/emojis/success.webp'
    });
  } else {
    embed.setFooter({
      text: 'Please try again or contact support if the issue persists',
      iconURL: 'https://cdn.discordapp.com/emojis/error.webp'
    });
  }

  return embed;
}

/**
 * Create shop inventory embed
 */
export function createShopInventoryEmbed(
  shop: Shop,
  category: string = 'all',
  page: number = 1,
  totalPages: number = 1
): EmbedBuilder {
  const embed = new EmbedBuilder()
    .setTitle(`🏪 ${shop.name} - Inventory`)
    .setColor(EMBED_COLORS.ECONOMY)
    .setDescription(`${shop.type} shop at ${shop.location}`);

  embed.addFields([
    {
      name: '📊 Shop Info',
      value: [
        `**Status:** ${shop.isOpen ? '🟢 Open' : '🔴 Closed'}`,
        `**Markup:** ${(shop.markup * 100 - 100).toFixed(0)}%`,
        `**Markdown:** ${(100 - shop.markdown * 100).toFixed(0)}%`,
        `**Restock:** Every ${shop.restockInterval} minutes`,
        `**Last Restocked:** ${shop.lastRestocked.toLocaleString()}`
      ].join('\n'),
      inline: true
    }
  ]);

  if (shop.items.length === 0) {
    embed.addFields({
      name: '📦 No Items',
      value: 'This shop has no items in stock.',
      inline: false
    });
  } else {
    // Filter items by category if specified
    const filteredItems = category === 'all'
      ? shop.items
      : shop.items.filter(item => item.category.toLowerCase() === category.toLowerCase());

    if (filteredItems.length === 0) {
      embed.addFields({
        name: '📦 No Items Found',
        value: `No ${category} items available in this shop.`,
        inline: false
      });
    } else {
      const itemsText = filteredItems
        .slice(0, 6) // Limit for embed size
        .map(item => {
          const buyPrice = Math.ceil(item.basePrice * shop.markup);
          const sellPrice = Math.floor(item.basePrice * shop.markdown);

          return `**${item.name}**\n` +
                 `Stock: ${item.stock}/${item.maxStock} | ` +
                 `Buy: ${formatCredits(buyPrice)} | ` +
                 `Sell: ${formatCredits(sellPrice)}\n` +
                 `*${item.description}*`;
        })
        .join('\n\n');

      embed.addFields({
        name: '📦 Available Items',
        value: itemsText,
        inline: false
      });
    }
  }

  embed.setFooter({
    text: `Page ${page}/${totalPages} • Use buttons to navigate categories`,
    iconURL: 'https://cdn.discordapp.com/emojis/shop.webp'
  });

  return embed;
}

/**
 * Create shop transaction history embed
 */
export function createShopTransactionHistoryEmbed(
  transactions: Array<{
    id: string;
    itemName: string;
    quantity: number;
    pricePerUnit: number;
    totalPrice: number;
    transactionType: 'buy' | 'sell';
    shopName: string;
    timestamp: Date;
  }>,
  page: number = 1,
  totalPages: number = 1
): EmbedBuilder {
  const embed = new EmbedBuilder()
    .setTitle('📈 Shop Transaction History')
    .setColor(EMBED_COLORS.ECONOMY)
    .setDescription(`Your recent shop transactions`);

  if (transactions.length === 0) {
    embed.addFields({
      name: '📊 No Transactions',
      value: 'You haven\'t made any shop transactions yet.',
      inline: false
    });
  } else {
    const transactionsText = transactions
      .slice(0, 5) // Limit for embed size
      .map(tx => {
        const typeEmoji = tx.transactionType === 'buy' ? '🛒' : '💰';

        return `${typeEmoji} **${tx.itemName}** x${tx.quantity.toLocaleString()}\n` +
               `Shop: ${tx.shopName} | ` +
               `Total: ${formatCredits(tx.totalPrice)} | ` +
               `${tx.timestamp.toLocaleString()}`;
      })
      .join('\n\n');

    embed.addFields({
      name: '📋 Recent Transactions',
      value: transactionsText,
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

  embed.setFooter({
    text: `Page ${page}/${totalPages}`,
    iconURL: 'https://cdn.discordapp.com/emojis/history.webp'
  });

  return embed;
}