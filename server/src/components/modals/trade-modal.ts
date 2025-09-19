// Trade modal components
// Provides user input forms for trading operations

import {
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  ActionRowBuilder,
  EmbedBuilder,
  ButtonBuilder,
  ButtonStyle
} from 'discord.js';
import { MarketListing, User } from '@/types/game-types';
import { EMBED_COLORS } from '@/utils/formatters/embed-builder';
import { formatCredits } from '@/utils/formatters/number-formatter';
import { logger } from '@/utils/logger';

/**
 * Create a trade offer modal
 */
export function createTradeOfferModal(listing?: MarketListing): ModalBuilder {
  const modal = new ModalBuilder()
    .setCustomId('trade_offer_modal')
    .setTitle('Create Trade Offer');

  const itemNameInput = new TextInputBuilder()
    .setCustomId('item_name')
    .setLabel('Item Name')
    .setStyle(TextInputStyle.Short)
    .setPlaceholder('Enter the item you want to trade')
    .setRequired(true);

  const quantityInput = new TextInputBuilder()
    .setCustomId('quantity')
    .setLabel('Quantity')
    .setStyle(TextInputStyle.Short)
    .setPlaceholder('How many items?')
    .setRequired(true);

  const priceInput = new TextInputBuilder()
    .setCustomId('price_per_unit')
    .setLabel('Price per Unit (Credits)')
    .setStyle(TextInputStyle.Short)
    .setPlaceholder('Price for each item')
    .setRequired(true);

  const tradeTypeInput = new TextInputBuilder()
    .setCustomId('trade_type')
    .setLabel('Trade Type (buy/sell)')
    .setStyle(TextInputStyle.Short)
    .setPlaceholder('buy or sell')
    .setRequired(true);

  const notesInput = new TextInputBuilder()
    .setCustomId('notes')
    .setLabel('Additional Notes (Optional)')
    .setStyle(TextInputStyle.Paragraph)
    .setPlaceholder('Any special conditions or notes...')
    .setRequired(false);

  // Pre-fill if editing existing listing
  if (listing) {
    itemNameInput.setValue(listing.itemName);
    quantityInput.setValue(listing.quantity.toString());
    priceInput.setValue(listing.pricePerUnit.toString());
    tradeTypeInput.setValue(listing.listingType);
  }

  const firstRow = new ActionRowBuilder<TextInputBuilder>().addComponents(itemNameInput);
  const secondRow = new ActionRowBuilder<TextInputBuilder>().addComponents(quantityInput);
  const thirdRow = new ActionRowBuilder<TextInputBuilder>().addComponents(priceInput);
  const fourthRow = new ActionRowBuilder<TextInputBuilder>().addComponents(tradeTypeInput);
  const fifthRow = new ActionRowBuilder<TextInputBuilder>().addComponents(notesInput);

  modal.addComponents(firstRow, secondRow, thirdRow, fourthRow, fifthRow);

  return modal;
}

/**
 * Create a trade confirmation modal
 */
export function createTradeConfirmationModal(
  trade: {
    itemName: string;
    quantity: number;
    pricePerUnit: number;
    totalPrice: number;
    tradeType: 'buy' | 'sell';
    counterpartyName?: string;
  }
): ModalBuilder {
  const modal = new ModalBuilder()
    .setCustomId('trade_confirmation_modal')
    .setTitle('Confirm Trade');

  const summaryInput = new TextInputBuilder()
    .setCustomId('trade_summary')
    .setLabel('Trade Summary')
    .setStyle(TextInputStyle.Paragraph)
    .setValue(
      `${trade.tradeType === 'buy' ? 'Buying' : 'Selling'} ${trade.quantity}x ${trade.itemName}\n` +
      `Price per unit: ${formatCredits(trade.pricePerUnit)}\n` +
      `Total: ${formatCredits(trade.totalPrice)}\n` +
      `${trade.counterpartyName ? `Trading with: ${trade.counterpartyName}` : ''}`
    )
    .setRequired(false);

  const confirmationInput = new TextInputBuilder()
    .setCustomId('confirmation_code')
    .setLabel('Type "CONFIRM" to proceed')
    .setStyle(TextInputStyle.Short)
    .setPlaceholder('CONFIRM')
    .setRequired(true);

  const firstRow = new ActionRowBuilder<TextInputBuilder>().addComponents(summaryInput);
  const secondRow = new ActionRowBuilder<TextInputBuilder>().addComponents(confirmationInput);

  modal.addComponents(firstRow, secondRow);

  return modal;
}

/**
 * Create a trade negotiation modal
 */
export function createTradeNegotiationModal(
  originalOffer: {
    itemName: string;
    quantity: number;
    pricePerUnit: number;
    totalPrice: number;
  }
): ModalBuilder {
  const modal = new ModalBuilder()
    .setCustomId('trade_negotiation_modal')
    .setTitle('Counter Offer');

  const originalOfferInput = new TextInputBuilder()
    .setCustomId('original_offer')
    .setLabel('Original Offer')
    .setStyle(TextInputStyle.Paragraph)
    .setValue(
      `Original: ${originalOffer.quantity}x ${originalOffer.itemName} @ ${formatCredits(originalOffer.pricePerUnit)} each\n` +
      `Total: ${formatCredits(originalOffer.totalPrice)}`
    )
    .setRequired(false);

  const newPriceInput = new TextInputBuilder()
    .setCustomId('counter_price')
    .setLabel('Your Counter Price per Unit')
    .setStyle(TextInputStyle.Short)
    .setPlaceholder('Enter your counter offer')
    .setRequired(true);

  const newQuantityInput = new TextInputBuilder()
    .setCustomId('counter_quantity')
    .setLabel('Counter Quantity (Optional)')
    .setStyle(TextInputStyle.Short)
    .setPlaceholder('Leave empty to keep original quantity')
    .setRequired(false);

  const reasonInput = new TextInputBuilder()
    .setCustomId('negotiation_reason')
    .setLabel('Reason for Counter Offer')
    .setStyle(TextInputStyle.Paragraph)
    .setPlaceholder('Explain why you\'re making this counter offer...')
    .setRequired(false);

  const firstRow = new ActionRowBuilder<TextInputBuilder>().addComponents(originalOfferInput);
  const secondRow = new ActionRowBuilder<TextInputBuilder>().addComponents(newPriceInput);
  const thirdRow = new ActionRowBuilder<TextInputBuilder>().addComponents(newQuantityInput);
  const fourthRow = new ActionRowBuilder<TextInputBuilder>().addComponents(reasonInput);

  modal.addComponents(firstRow, secondRow, thirdRow, fourthRow);

  return modal;
}

/**
 * Create a bulk trade modal
 */
export function createBulkTradeModal(): ModalBuilder {
  const modal = new ModalBuilder()
    .setCustomId('bulk_trade_modal')
    .setTitle('Bulk Trade Setup');

  const itemsInput = new TextInputBuilder()
    .setCustomId('bulk_items')
    .setLabel('Items to Trade (one per line)')
    .setStyle(TextInputStyle.Paragraph)
    .setPlaceholder('Item Name, Quantity, Price per Unit\nExample:\nNexium, 100, 50\nIron, 200, 25')
    .setRequired(true);

  const tradeTypeInput = new TextInputBuilder()
    .setCustomId('bulk_trade_type')
    .setLabel('Trade Type for All Items')
    .setStyle(TextInputStyle.Short)
    .setPlaceholder('buy or sell')
    .setRequired(true);

  const expirationInput = new TextInputBuilder()
    .setCustomId('expiration_hours')
    .setLabel('Listing Expiration (hours)')
    .setStyle(TextInputStyle.Short)
    .setPlaceholder('24 (default: 168 hours / 7 days)')
    .setRequired(false);

  const firstRow = new ActionRowBuilder<TextInputBuilder>().addComponents(itemsInput);
  const secondRow = new ActionRowBuilder<TextInputBuilder>().addComponents(tradeTypeInput);
  const thirdRow = new ActionRowBuilder<TextInputBuilder>().addComponents(expirationInput);

  modal.addComponents(firstRow, secondRow, thirdRow);

  return modal;
}

/**
 * Create a trade cancellation modal
 */
export function createTradeCancellationModal(
  listing: MarketListing
): ModalBuilder {
  const modal = new ModalBuilder()
    .setCustomId('trade_cancel_modal')
    .setTitle('Cancel Trade Listing');

  const listingInfoInput = new TextInputBuilder()
    .setCustomId('listing_info')
    .setLabel('Listing to Cancel')
    .setStyle(TextInputStyle.Paragraph)
    .setValue(
      `Item: ${listing.itemName}\n` +
      `Quantity: ${listing.quantity}\n` +
      `Price: ${formatCredits(listing.pricePerUnit)} each\n` +
      `Total: ${formatCredits(listing.totalPrice)}\n` +
      `Type: ${listing.listingType}`
    )
    .setRequired(false);

  const reasonInput = new TextInputBuilder()
    .setCustomId('cancel_reason')
    .setLabel('Reason for Cancellation (Optional)')
    .setStyle(TextInputStyle.Paragraph)
    .setPlaceholder('Why are you cancelling this listing?')
    .setRequired(false);

  const confirmationInput = new TextInputBuilder()
    .setCustomId('cancel_confirmation')
    .setLabel('Type "CANCEL" to confirm')
    .setStyle(TextInputStyle.Short)
    .setPlaceholder('CANCEL')
    .setRequired(true);

  const firstRow = new ActionRowBuilder<TextInputBuilder>().addComponents(listingInfoInput);
  const secondRow = new ActionRowBuilder<TextInputBuilder>().addComponents(reasonInput);
  const thirdRow = new ActionRowBuilder<TextInputBuilder>().addComponents(confirmationInput);

  modal.addComponents(firstRow, secondRow, thirdRow);

  return modal;
}

/**
 * Create a trade report modal
 */
export function createTradeReportModal(
  reportedListing: MarketListing,
  reporterId: string
): ModalBuilder {
  const modal = new ModalBuilder()
    .setCustomId('trade_report_modal')
    .setTitle('Report Trade Listing');

  const listingInfoInput = new TextInputBuilder()
    .setCustomId('reported_listing')
    .setLabel('Reported Listing')
    .setStyle(TextInputStyle.Paragraph)
    .setValue(
      `Item: ${reportedListing.itemName}\n` +
      `Seller: ${reportedListing.sellerId}\n` +
      `Price: ${formatCredits(reportedListing.pricePerUnit)} each\n` +
      `Quantity: ${reportedListing.quantity}`
    )
    .setRequired(false);

  const reportReasonInput = new TextInputBuilder()
    .setCustomId('report_reason')
    .setLabel('Reason for Report')
    .setStyle(TextInputStyle.Short)
    .setPlaceholder('scam, wrong price, inappropriate, other')
    .setRequired(true);

  const reportDetailsInput = new TextInputBuilder()
    .setCustomId('report_details')
    .setLabel('Additional Details')
    .setStyle(TextInputStyle.Paragraph)
    .setPlaceholder('Please provide more details about the issue...')
    .setRequired(true);

  const firstRow = new ActionRowBuilder<TextInputBuilder>().addComponents(listingInfoInput);
  const secondRow = new ActionRowBuilder<TextInputBuilder>().addComponents(reportReasonInput);
  const thirdRow = new ActionRowBuilder<TextInputBuilder>().addComponents(reportDetailsInput);

  modal.addComponents(firstRow, secondRow, thirdRow);

  return modal;
}

/**
 * Create trade confirmation embed
 */
export function createTradeConfirmationEmbed(
  trade: {
    itemName: string;
    quantity: number;
    pricePerUnit: number;
    totalPrice: number;
    tradeType: 'buy' | 'sell';
    counterpartyName?: string;
  },
  success: boolean,
  errorMessage?: string
): EmbedBuilder {
  const embed = new EmbedBuilder()
    .setTitle(success ? '✅ Trade Completed' : '❌ Trade Failed')
    .setColor(success ? EMBED_COLORS.SUCCESS : EMBED_COLORS.ERROR)
    .setDescription(
      success
        ? `Successfully ${trade.tradeType === 'buy' ? 'purchased' : 'sold'} ${trade.itemName}`
        : `Failed to complete trade: ${errorMessage || 'Unknown error'}`
    );

  if (success) {
    embed.addFields([
      {
        name: '📊 Trade Details',
        value: [
          `**Item:** ${trade.itemName}`,
          `**Quantity:** ${trade.quantity.toLocaleString()}`,
          `**Price per Unit:** ${formatCredits(trade.pricePerUnit)}`,
          `**Total:** ${formatCredits(trade.totalPrice)}`,
          trade.counterpartyName ? `**${trade.tradeType === 'buy' ? 'Seller' : 'Buyer'}:** ${trade.counterpartyName}` : ''
        ].filter(Boolean).join('\n'),
        inline: true
      }
    ]);

    embed.setFooter({
      text: 'Trade completed successfully!',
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
 * Create trade history embed
 */
export function createTradeHistoryEmbed(
  trades: Array<{
    id: string;
    itemName: string;
    quantity: number;
    pricePerUnit: number;
    totalPrice: number;
    tradeType: 'buy' | 'sell';
    counterpartyName: string;
    timestamp: Date;
    status: 'completed' | 'pending' | 'cancelled';
  }>,
  page: number = 1,
  totalPages: number = 1
): EmbedBuilder {
  const embed = new EmbedBuilder()
    .setTitle('📈 Trade History')
    .setColor(EMBED_COLORS.ECONOMY)
    .setDescription(`Your recent trading activity`);

  if (trades.length === 0) {
    embed.addFields({
      name: '📊 No Trades',
      value: 'You haven\'t made any trades yet.',
      inline: false
    });
  } else {
    const tradesText = trades
      .slice(0, 5) // Limit for embed size
      .map(trade => {
        const statusEmoji = trade.status === 'completed' ? '✅' :
                           trade.status === 'pending' ? '⏳' : '❌';
        const typeEmoji = trade.tradeType === 'buy' ? '🛒' : '💰';

        return `${typeEmoji} ${statusEmoji} **${trade.itemName}** x${trade.quantity}\n` +
               `${trade.tradeType === 'buy' ? 'From' : 'To'}: ${trade.counterpartyName} | ` +
               `Total: ${formatCredits(trade.totalPrice)} | ${trade.status}`;
      })
      .join('\n\n');

    embed.addFields({
      name: '📋 Recent Trades',
      value: tradesText,
      inline: false
    });
  }

  embed.setFooter({
    text: `Page ${page}/${totalPages}`,
    iconURL: 'https://cdn.discordapp.com/emojis/history.webp'
  });

  return embed;
}