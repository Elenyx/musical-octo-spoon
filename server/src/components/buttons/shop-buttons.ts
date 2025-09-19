// Shop button components and handlers
// Provides interactive buttons for shop gameplay

import { ButtonInteraction, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, StringSelectMenuBuilder } from 'discord.js';
import { ShopManager } from '@/services/economy/shop-manager';
import { UserRepositoryImpl } from '@/database/repositories/user-repository';
import { InventoryRepositoryImpl } from '@/database/repositories/inventory-repository';
import prisma from '@/database/client';
import { EMBED_COLORS } from '@/utils/formatters/embed-builder';
import { logger } from '@/utils/logger';
import { User } from '@/types/game-types';

const shopManager = new ShopManager();
const userRepository = new UserRepositoryImpl(prisma);
const inventoryRepository = new InventoryRepositoryImpl(prisma);

/**
 * Create shop action buttons
 */
export function createShopActionButtons(shopType: string, userCredits: number): ActionRowBuilder<ButtonBuilder> {
  return new ActionRowBuilder<ButtonBuilder>()
    .addComponents(
      new ButtonBuilder()
        .setCustomId(`shop_refresh_${shopType}`)
        .setLabel('🔄 Refresh')
        .setStyle(ButtonStyle.Secondary),
      new ButtonBuilder()
        .setCustomId(`shop_info_${shopType}`)
        .setLabel('ℹ️ Shop Info')
        .setStyle(ButtonStyle.Secondary),
      new ButtonBuilder()
        .setCustomId('shop_list')
        .setLabel('🏪 All Shops')
        .setStyle(ButtonStyle.Secondary)
    );
}

/**
 * Create shop navigation buttons
 */
export function createShopNavigationButtons(): ActionRowBuilder<ButtonBuilder> {
  return new ActionRowBuilder<ButtonBuilder>()
    .addComponents(
      new ButtonBuilder()
        .setCustomId('shop_general_store')
        .setLabel('🏪 General Store')
        .setStyle(ButtonStyle.Primary),
      new ButtonBuilder()
        .setCustomId('shop_mining_shop')
        .setLabel('⛏️ Mining Supplies')
        .setStyle(ButtonStyle.Primary),
      new ButtonBuilder()
        .setCustomId('shop_fuel_station')
        .setLabel('⛽ Fuel Station')
        .setStyle(ButtonStyle.Primary)
    );
}

/**
 * Handle shop refresh button interaction
 */
export async function handleShopRefreshButton(interaction: ButtonInteraction, params: string[]): Promise<void> {
  const shopType = params[0];
  if (!shopType) {
    await interaction.reply({
      content: '❌ Invalid shop type.',
      ephemeral: true
    });
    return;
  }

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

    const shop = shopManager.getShop(shopType);
    if (!shop) {
      await interaction.editReply({
        content: '❌ Shop not found.',
        embeds: []
      });
      return;
    }

    const shopItems = shopManager.getShopItems(shopType);
    if (!shopItems || shopItems.length === 0) {
      await interaction.editReply({
        content: `❌ ${shop.name} is currently out of stock.`,
        embeds: []
      });
      return;
    }

    // Create refreshed shop embed
    const embed = new EmbedBuilder()
      .setTitle(`🏪 ${shop.name} (Refreshed)`)
      .setDescription(`${shop.location}\n\n💰 Your Credits: ${user.credits.toLocaleString()}`)
      .setColor(EMBED_COLORS.ECONOMY)
      .setFooter({
        text: 'Shop data updated',
        iconURL: interaction.user.displayAvatarURL()
      });

    // Add items to embed
    const itemFields = shopItems.slice(0, 8).map(item => {
      const canAfford = user.credits >= item.buyPrice;
      const emoji = getItemEmoji(item.name);

      return {
        name: `${emoji} ${item.name} (${item.stock} in stock)`,
        value: `Buy: ${item.buyPrice.toLocaleString()} credits\n${item.description}${canAfford ? '' : '\n❌ Insufficient funds'}`,
        inline: true
      };
    });

    embed.addFields(itemFields);

    // Create select menu for items
    const itemOptions = shopItems.slice(0, 25).map(item => ({
      label: `${item.name} - ${item.buyPrice.toLocaleString()} credits`,
      description: `${item.description} (${item.stock} available)`,
      value: `buy_${item.id}_${item.buyPrice}`
    }));

    const selectMenu = new StringSelectMenuBuilder()
      .setCustomId(`shop_purchase_${shopType}`)
      .setPlaceholder('Choose an item to purchase')
      .addOptions(itemOptions);

    const selectRow = new ActionRowBuilder<StringSelectMenuBuilder>()
      .addComponents(selectMenu);

    const actionRow = createShopActionButtons(shopType, user.credits);

    await interaction.editReply({
      embeds: [embed],
      components: [selectRow, actionRow]
    });

  } catch (error) {
    logger.error('Shop refresh button error:', error);
    await interaction.editReply({
      content: '❌ Failed to refresh shop. Please try again.',
      embeds: []
    });
  }
}

/**
 * Handle shop info button interaction
 */
export async function handleShopInfoButton(interaction: ButtonInteraction, params: string[]): Promise<void> {
  const shopType = params[0];
  if (!shopType) {
    await interaction.reply({
      content: '❌ Invalid shop type.',
      ephemeral: true
    });
    return;
  }

  try {
    await interaction.deferUpdate();

    const shop = shopManager.getShop(shopType);
    if (!shop) {
      await interaction.editReply({
        content: '❌ Shop not found.',
        embeds: []
      });
      return;
    }

    const shopItems = shopManager.getShopItems(shopType) || [];

    // Create shop info embed
    const embed = new EmbedBuilder()
      .setTitle(`🏪 ${shop.name} - Information`)
      .setDescription(`${shop.location} - A ${shop.type} shop with various goods for sale.`)
      .setColor(EMBED_COLORS.INFO)
      .addFields(
        {
          name: '📍 Location',
          value: shop.location,
          inline: true
        },
        {
          name: '📦 Inventory',
          value: `${shopItems.length} items available`,
          inline: true
        },
        {
          name: '🏷️ Shop Type',
          value: shop.type.replace('_', ' ').toUpperCase(),
          inline: true
        }
      )
      .setFooter({
        text: 'Use the buttons below to navigate or make purchases',
        iconURL: interaction.user.displayAvatarURL()
      });

    // Add item summary
    if (shopItems.length > 0) {
      const itemSummary = shopItems.slice(0, 10).map(item =>
        `• ${getItemEmoji(item.name)} ${item.name} - ${item.buyPrice.toLocaleString()} credits`
      ).join('\n');

      embed.addFields({
        name: '🛍️ Available Items',
        value: itemSummary,
        inline: false
      });
    }

    const actionRow = createShopActionButtons(shopType, 0);

    await interaction.editReply({
      embeds: [embed],
      components: [actionRow]
    });

  } catch (error) {
    logger.error('Shop info button error:', error);
    await interaction.editReply({
      content: '❌ Failed to load shop information. Please try again.',
      embeds: []
    });
  }
}

/**
 * Handle shop list button interaction
 */
export async function handleShopListButton(interaction: ButtonInteraction): Promise<void> {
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

    // Create shop list embed
    const embed = new EmbedBuilder()
      .setTitle('🏪 Available Shops')
      .setDescription('Choose a shop to browse and make purchases.')
      .setColor(EMBED_COLORS.PRIMARY)
      .addFields(
        {
          name: '🏪 General Store',
          value: 'Basic supplies, equipment, and consumables for everyday use.',
          inline: false
        },
        {
          name: '⛏️ Mining Supplies',
          value: 'Specialized equipment and tools for asteroid mining operations.',
          inline: false
        },
        {
          name: '⛽ Fuel Station',
          value: 'Fuel cells, energy packs, and propulsion system upgrades.',
          inline: false
        }
      )
      .setFooter({
        text: `Your balance: ${user.credits.toLocaleString()} credits`,
        iconURL: interaction.user.displayAvatarURL()
      });

    const navRow = createShopNavigationButtons();

    await interaction.editReply({
      embeds: [embed],
      components: [navRow]
    });

  } catch (error) {
    logger.error('Shop list button error:', error);
    await interaction.editReply({
      content: '❌ Failed to load shop list. Please try again.',
      embeds: []
    });
  }
}

/**
 * Handle shop navigation button interaction
 */
export async function handleShopNavigationButton(interaction: ButtonInteraction, shopType: string): Promise<void> {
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

    const shop = shopManager.getShop(shopType);
    if (!shop) {
      await interaction.editReply({
        content: '❌ Shop not found.',
        embeds: []
      });
      return;
    }

    const shopItems = shopManager.getShopItems(shopType);
    if (!shopItems || shopItems.length === 0) {
      await interaction.editReply({
        content: `❌ ${shop.name} is currently out of stock.`,
        embeds: []
      });
      return;
    }

    // Create shop embed
    const embed = new EmbedBuilder()
      .setTitle(`🏪 ${shop.name}`)
      .setDescription(`${shop.location}\n\n💰 Your Credits: ${user.credits.toLocaleString()}`)
      .setColor(EMBED_COLORS.ECONOMY)
      .setFooter({ text: 'Select an item to purchase' });

    // Add items to embed
    const itemFields = shopItems.slice(0, 8).map(item => {
      const canAfford = user.credits >= item.buyPrice;
      const emoji = getItemEmoji(item.name);

      return {
        name: `${emoji} ${item.name} (${item.stock} in stock)`,
        value: `Buy: ${item.buyPrice.toLocaleString()} credits\n${item.description}${canAfford ? '' : '\n❌ Insufficient funds'}`,
        inline: true
      };
    });

    embed.addFields(itemFields);

    // Create select menu for items
    const itemOptions = shopItems.slice(0, 25).map(item => ({
      label: `${item.name} - ${item.buyPrice.toLocaleString()} credits`,
      description: `${item.description} (${item.stock} available)`,
      value: `buy_${item.id}_${item.buyPrice}`
    }));

    const selectMenu = new StringSelectMenuBuilder()
      .setCustomId(`shop_purchase_${shopType}`)
      .setPlaceholder('Choose an item to purchase')
      .addOptions(itemOptions);

    const selectRow = new ActionRowBuilder<StringSelectMenuBuilder>()
      .addComponents(selectMenu);

    const actionRow = createShopActionButtons(shopType, user.credits);

    await interaction.editReply({
      embeds: [embed],
      components: [selectRow, actionRow]
    });

  } catch (error) {
    logger.error('Shop navigation button error:', error);
    await interaction.editReply({
      content: '❌ Failed to load shop. Please try again.',
      embeds: []
    });
  }
}

/**
 * Handle shop purchase button interaction (for individual item purchases)
 */
export async function handleShopPurchaseButton(interaction: ButtonInteraction, params: string[]): Promise<void> {
  const [itemId, priceStr] = params;
  if (!itemId || !priceStr) {
    await interaction.reply({
      content: '❌ Invalid purchase parameters.',
      ephemeral: true
    });
    return;
  }

  const price = parseInt(priceStr);
  if (isNaN(price) || price <= 0) {
    await interaction.reply({
      content: '❌ Invalid item price.',
      ephemeral: true
    });
    return;
  }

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

    // Check if user has enough credits
    if (user.credits < price) {
      await interaction.editReply({
        content: `❌ Insufficient credits. You need ${price.toLocaleString()} credits but only have ${user.credits.toLocaleString()}.`,
        embeds: []
      });
      return;
    }

    // Find the item in all shops
    let purchasedItem = null;
    let shopType = '';
    const shopTypes = ['general_store', 'mining_shop', 'fuel_station'];

    for (const type of shopTypes) {
      const items = shopManager.getShopItems(type) || [];
      const item = items.find(i => i.id === itemId);
      if (item) {
        purchasedItem = item;
        shopType = type;
        break;
      }
    }

    if (!purchasedItem) {
      await interaction.editReply({
        content: '❌ Item not found or out of stock.',
        embeds: []
      });
      return;
    }

    // Check stock
    if (purchasedItem.stock <= 0) {
      await interaction.editReply({
        content: '❌ This item is out of stock.',
        embeds: []
      });
      return;
    }

    // Process purchase
    user.credits -= price;

    // Update user
    await userRepository.update(user.id, {
      credits: user.credits,
      lastActive: new Date()
    });

    // Add item to inventory
    await inventoryRepository.create({
      userId,
      itemId: purchasedItem.id,
      name: purchasedItem.name,
      type: 'consumable',
      quantity: 1,
      quality: 'standard' as any,
      acquiredAt: new Date()
    });

    // Create success embed
    const embed = new EmbedBuilder()
      .setTitle('✅ Purchase Successful!')
      .setDescription(`You have successfully purchased **${purchasedItem.name}** for **${price.toLocaleString()}** credits.`)
      .setColor(EMBED_COLORS.SUCCESS)
      .addFields(
        {
          name: '💰 Amount Paid',
          value: `${price.toLocaleString()} credits`,
          inline: true
        },
        {
          name: '📦 Item Received',
          value: purchasedItem.name,
          inline: true
        },
        {
          name: '💵 Remaining Balance',
          value: `${user.credits.toLocaleString()} credits`,
          inline: true
        }
      )
      .setFooter({
        text: 'Thank you for shopping with us!',
        iconURL: interaction.user.displayAvatarURL()
      });

    await interaction.editReply({
      embeds: [embed],
      components: []
    });

  } catch (error) {
    logger.error('Shop purchase button error:', error);
    await interaction.editReply({
      content: '❌ Purchase failed. Please try again.',
      embeds: []
    });
  }
}

/**
 * Get appropriate emoji for item name
 */
function getItemEmoji(itemName: string): string {
  const name = itemName.toLowerCase();

  if (name.includes('fuel cell')) return '⛽';
  if (name.includes('repair kit')) return '🔧';
  if (name.includes('iron ore')) return '⚙️';
  if (name.includes('titanium')) return '🔩';
  if (name.includes('gold')) return '🪙';
  if (name.includes('uranium')) return '☢️';
  if (name.includes('crystal')) return '💎';
  if (name.includes('energy')) return '⚡';
  if (name.includes('credit')) return '💰';
  if (name.includes('food')) return '🍖';
  if (name.includes('water')) return '💧';
  if (name.includes('oxygen')) return '🫁';
  if (name.includes('medkit')) return '🏥';

  return '📦'; // Default box emoji
}