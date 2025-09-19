// Interactive component handler
// Routes button clicks, select menu interactions, and other components

import { ButtonInteraction, SelectMenuInteraction, EmbedBuilder } from 'discord.js';
import { SectorManager } from '../services/exploration/sector-manager';
import { ShopManager } from '../services/economy/shop-manager';
import { MarketRepositoryImpl } from '../database/repositories/market-repository';
import { UserRepositoryImpl } from '../database/repositories/user-repository';
import { InventoryRepositoryImpl } from '../database/repositories/inventory-repository';
import { AchievementRepositoryImpl } from '../database/repositories/achievement-repository';
import prisma from '../database/client';
import { EMBED_COLORS } from '../utils/formatters/embed-builder';
import { logger } from '../utils/logger';

import {
  handleScanButton,
  handleMineButton,
  handleMapButton,
  handleMapNavigationButton,
  handleExploreButton
} from '../components/buttons/exploration-buttons';
import {
  handleShopPurchaseButton,
  handleShopNavigationButton,
  handleShopListButton
} from '../components/buttons/shop-buttons';
import {
  handleMarketBuyButton,
  handleMarketViewButton,
  handleMarketPageButton,
  handleMarketFilterButton
} from '../components/buttons/market-buttons';
import {
  handleDailyClaimButton,
  handleDailyRefreshButton,
  handleHuntAgainButton,
  handleHuntChangeButton,
  handleCraftSelectMenu,
  handleSearchAgainButton,
  handleSearchChangeButton,
  handleCraftSelectMenuInteraction,
  handleHuntEnvironmentSelectMenu,
  handleSearchLocationSelectMenu
} from '../components/buttons/activity-buttons';

const marketRepository = new MarketRepositoryImpl(prisma);
const userRepository = new UserRepositoryImpl(prisma);
const inventoryRepository = new InventoryRepositoryImpl(prisma);
const achievementRepository = new AchievementRepositoryImpl(prisma);
const shopManager = new ShopManager();

export async function handleButtonInteraction(interaction: ButtonInteraction): Promise<void> {
  const [action, ...params] = interaction.customId.split('_');

  try {
    switch (action) {
      case 'scan':
        await handleScanButton(interaction, params);
        break;
      case 'mine':
        await handleMineButton(interaction, params);
        break;
      case 'map':
        if (params[0] === 'nav') {
          await handleMapNavigationButton(interaction, params.slice(1));
        } else {
          await handleMapButton(interaction, params);
        }
        break;
      case 'explore':
        await handleExploreButton(interaction, params);
        break;
      case 'inventory':
        await handleInventoryButton(interaction, params);
        break;
      case 'achievements':
        await handleAchievementsButton(interaction, params);
        break;
      case 'leaderboard':
        await handleLeaderboardButton(interaction);
        break;
      case 'shop':
        await handleShopButton(interaction, params);
        break;
      case 'market':
        await handleMarketButton(interaction, params);
        break;
      case 'daily':
        if (params[0] === 'claim') {
          await handleDailyClaimButton(interaction, params.slice(1));
        } else if (params[0] === 'refresh') {
          await handleDailyRefreshButton(interaction, params.slice(1));
        }
        break;
      case 'hunt':
        if (params[0] === 'again') {
          await handleHuntAgainButton(interaction, params.slice(1));
        } else if (params[0] === 'change') {
          await handleHuntChangeButton(interaction, params.slice(1));
        }
        break;
      case 'craft':
        if (params[0] === 'select') {
          await handleCraftSelectMenu(interaction, params.slice(1));
        }
        break;
      case 'search':
        if (params[0] === 'again') {
          await handleSearchAgainButton(interaction, params.slice(1));
        } else if (params[0] === 'change') {
          await handleSearchChangeButton(interaction, params.slice(1));
        }
        break;
      default:
        try {
          await interaction.reply({
            content: '❌ Unknown button interaction.',
            flags: 64 // ephemeral
          });
        } catch (error: any) {
          if (error.code !== 10062 && error.code !== 40060) {
            logger.error('Failed to send unknown button error:', error);
          }
        }
    }
  } catch (error) {
    logger.error('Button interaction error:', error);
    try {
      if (!interaction.replied && !interaction.deferred) {
        await interaction.reply({
          content: '❌ An error occurred while processing your request.',
          flags: 64 // ephemeral
        });
      } else if (interaction.deferred && !interaction.replied) {
        await interaction.editReply({
          content: '❌ An error occurred while processing your request.'
        });
      }
    } catch (replyError: any) {
      // Silently ignore reply errors for expired/unknown interactions
      if (replyError.code !== 10062 && replyError.code !== 40060) {
        logger.error('Failed to send button error response:', replyError);
      }
    }
  }
}

export async function handleSelectMenuInteraction(interaction: SelectMenuInteraction): Promise<void> {
  const [action, ...params] = interaction.customId.split('_');

  try {
    switch (action) {
      case 'shop':
        await handleShopSelectMenu(interaction, params);
        break;
      case 'market':
        await handleMarketSelectMenu(interaction, params);
        break;
      case 'inventory':
        if (params[0] === 'filter') {
          await handleInventoryFilterSelectMenu(interaction, params.slice(1));
        } else if (params[0] === 'sort') {
          await handleInventorySortSelectMenu(interaction, params.slice(1));
        }
        break;
      case 'craft':
        await handleCraftSelectMenuInteraction(interaction, params);
        break;
      case 'hunt':
        if (params[0] === 'env' && params[1] === 'select') {
          await handleHuntEnvironmentSelectMenu(interaction, params.slice(2));
        }
        break;
      case 'search':
        if (params[0] === 'loc' && params[1] === 'select') {
          await handleSearchLocationSelectMenu(interaction, params.slice(2));
        }
        break;
      default:
        await interaction.reply({
          content: '❌ Unknown select menu interaction.',
          ephemeral: true
        });
    }
  } catch (error) {
    logger.error('Select menu interaction error:', error);
    await interaction.reply({
      content: '❌ An error occurred while processing your request.',
      ephemeral: true
    });
  }
}

// Button handlers
async function handleInventoryButton(interaction: ButtonInteraction, params: string[]): Promise<void> {
  const userId = params[0];
  if (!userId) {
    await interaction.reply({
      content: '❌ Invalid user ID.',
      ephemeral: true
    });
    return;
  }

  // Implement inventory button logic
  await interaction.reply({
    content: `📦 Opening inventory for user ${userId}... (Feature coming soon)`,
    ephemeral: true
  });
}

async function handleAchievementsButton(interaction: ButtonInteraction, params: string[]): Promise<void> {
  const userId = params[0];
  if (!userId) {
    await interaction.reply({
      content: '❌ Invalid user ID.',
      ephemeral: true
    });
    return;
  }

  // Implement achievements button logic
  await interaction.reply({
    content: `🏆 Opening achievements for user ${userId}... (Feature coming soon)`,
    ephemeral: true
  });
}

async function handleLeaderboardButton(interaction: ButtonInteraction): Promise<void> {
  // Implement leaderboard button logic
  await interaction.reply({
    content: '🏅 Opening leaderboard... (Feature coming soon)',
    ephemeral: true
  });
}

async function handleShopButton(interaction: ButtonInteraction, params: string[]): Promise<void> {
  // Route to appropriate shop handler based on params
  const action = params[0];
  switch (action) {
    case 'list':
      await handleShopListButton(interaction);
      break;
    case 'purchase':
      await handleShopPurchaseButton(interaction, params.slice(1));
      break;
    case 'nav':
      await handleShopNavigationButton(interaction, params[1] || 'general');
      break;
    default:
      await interaction.reply({
        content: '❌ Unknown shop action.',
        ephemeral: true
      });
  }
}

async function handleMarketButton(interaction: ButtonInteraction, params: string[]): Promise<void> {
  // Route to appropriate market handler based on params
  const action = params[0];
  switch (action) {
    case 'view':
      await handleMarketViewButton(interaction, params.slice(1));
      break;
    case 'buy':
      await handleMarketBuyButton(interaction, params.slice(1));
      break;
    case 'page':
      await handleMarketPageButton(interaction, params.slice(1));
      break;
    case 'filter':
      await handleMarketFilterButton(interaction, params[1] || 'all');
      break;
    default:
      await interaction.reply({
        content: '❌ Unknown market action.',
        ephemeral: true
      });
  }
}

// Select menu handlers
async function handleShopSelectMenu(interaction: SelectMenuInteraction, params: string[]): Promise<void> {
  const selectedValue = interaction.values[0];

  if (!selectedValue) {
    await interaction.reply({
      content: '❌ No item selected.',
      ephemeral: true
    });
    return;
  }

  // Route shop purchases through the purchase handler
  if (selectedValue.startsWith('buy_')) {
    const parts = selectedValue.split('_');
    if (parts.length >= 3) {
      const itemId = parts[1];
      const price = parts[2];
      if (itemId && price) {
        await handleShopPurchaseButton(interaction as any, [itemId, price]);
      } else {
        await interaction.reply({
          content: '❌ Invalid selection format.',
          ephemeral: true
        });
      }
    } else {
      await interaction.reply({
        content: '❌ Invalid selection format.',
        ephemeral: true
      });
    }
  } else {
    await interaction.reply({
      content: '❌ Invalid selection.',
      ephemeral: true
    });
  }
}

async function handleMarketSelectMenu(interaction: SelectMenuInteraction, params: string[]): Promise<void> {
  const selectedValue = interaction.values[0];

  if (!selectedValue) {
    await interaction.reply({
      content: '❌ No item selected.',
      ephemeral: true
    });
    return;
  }

  // Route market selections through the view handler
  if (selectedValue.startsWith('market_item_')) {
    const itemId = selectedValue.replace('market_item_', '');
    await handleMarketViewButton(interaction as any, [itemId]);
  } else {
    await interaction.reply({
      content: '❌ Invalid selection.',
      ephemeral: true
    });
  }
}

async function handleInventoryFilterSelectMenu(interaction: SelectMenuInteraction, params: string[]): Promise<void> {
  const filterType = interaction.values[0];

  if (!filterType) {
    await interaction.reply({
      content: '❌ No option selected.',
      ephemeral: true
    });
    return;
  }

  // Implement inventory filter logic
  await interaction.reply({
    content: `🔍 Filtering inventory by ${filterType}... (Feature coming soon)`,
    ephemeral: true
  });
}

async function handleInventorySortSelectMenu(interaction: SelectMenuInteraction, params: string[]): Promise<void> {
  const sortType = interaction.values[0];

  if (!sortType) {
    await interaction.reply({
      content: '❌ No option selected.',
      ephemeral: true
    });
    return;
  }

  // Implement inventory sort logic
  await interaction.reply({
    content: `🔄 Sorting inventory by ${sortType}... (Feature coming soon)`,
    ephemeral: true
  });
}