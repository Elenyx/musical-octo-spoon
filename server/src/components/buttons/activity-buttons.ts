// Activity button handlers
// Handles button interactions for daily, hunt, craft, and search commands

import { ButtonInteraction, SelectMenuInteraction, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, StringSelectMenuBuilder, StringSelectMenuOptionBuilder } from 'discord.js';
import { UserRepositoryImpl } from '../../database/repositories/user-repository';
import { ActivityRepositoryImpl } from '../../database/repositories/activity-repository';
import { InventoryRepositoryImpl } from '../../database/repositories/inventory-repository';
import prisma from '../../database/client';
import { EMBED_COLORS } from '../../utils/formatters/embed-builder';
import { EMOJIS } from '../../utils/constants/emojis';
import { claimRewards } from '../../commands/activities/daily';
import { logger } from '../../utils/logger';
import { dailyCommand } from '../../commands/activities/daily';
import { huntCommand } from '../../commands/activities/hunt';
import { craftCommand } from '../../commands/activities/craft';
import { searchCommand } from '../../commands/activities/search';

const userRepository = new UserRepositoryImpl(prisma);
const activityRepository = new ActivityRepositoryImpl(prisma);
const inventoryRepository = new InventoryRepositoryImpl(prisma);

/**
 * Handle daily mission claim button
 */
export async function handleDailyClaimButton(interaction: ButtonInteraction, params: string[]): Promise<void> {
  const [userId] = params;

  if (interaction.user.id !== userId) {
    try {
      await interaction.reply({
        content: '❌ You can only claim your own daily rewards!',
        flags: 64 // ephemeral
      });
    } catch (error: any) {
      if (error.code !== 10062 && error.code !== 40060) {
        logger.error('Failed to send claim permission error:', error);
      }
    }
    return;
  }

  await interaction.deferUpdate();

  const result = await claimRewards(userId);

  if (result.success) {
    const embed = new EmbedBuilder()
      .setTitle(`${EMOJIS.star} Daily Rewards Claimed!`)
      .setColor(EMBED_COLORS.SUCCESS)
      .setDescription(result.message)
      .setFooter({
        text: 'Come back tomorrow for more daily missions!',
        iconURL: interaction.user.displayAvatarURL()
      });

    await interaction.editReply({ embeds: [embed], components: [] });
  } else {
    await interaction.editReply({
      content: result.message,
      embeds: []
    });
  }
}

export async function handleDailyRefreshButton(interaction: ButtonInteraction, params: string[]): Promise<void> {
  try {
    const [userIdParam] = params;

    if (interaction.user.id !== userIdParam) {
      try {
        await interaction.reply({
          content: '❌ You can only refresh your own daily missions!',
          flags: 64 // ephemeral
        });
      } catch (error: any) {
        if (error.code !== 10062 && error.code !== 40060) {
          logger.error('Failed to send permission error:', error);
        }
      }
      return;
    }

    await interaction.deferUpdate();

    // Re-run the daily command logic
    const userId = interaction.user.id;
    const username = interaction.user.username;

  // Get or create user
  let user = await userRepository.findByDiscordId(userId);
  if (!user) {
    user = await userRepository.create({
      discordId: userId,
      username: username
    });
    logger.info(`Created new user: ${username} (${userId})`);
  }

  // Get today's date for daily reset
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);

  // Get user's recent activities for today
  const recentActivities = await activityRepository.findByUserId(userId, 100);
  const todaysActivities = recentActivities.filter(activity =>
    activity.createdAt >= today
  );

  // Calculate daily mission progress (simplified)
  const missionProgress = {
    exploration: { current: todaysActivities.filter(a => a.type === 'EXPLORATION').length, target: 3 },
    mining: { current: todaysActivities.filter(a => a.type === 'MINING').length, target: 5 },
    crafting: { current: todaysActivities.filter(a => a.type === 'CRAFTING').length, target: 2 },
    trading: { current: todaysActivities.filter(a => a.type === 'TRADING').length, target: 3 }
  };

  // Check if all missions are completed
  const allCompleted = Object.values(missionProgress).every(mission => mission.current >= mission.target);

  // Create daily missions embed
  const embed = new EmbedBuilder()
    .setTitle(`${EMOJIS.star} Daily Missions - ${username}`)
    .setColor(allCompleted ? EMBED_COLORS.SUCCESS : EMBED_COLORS.PRIMARY)
    .setDescription(allCompleted
      ? '🎉 All daily missions completed! Claim your rewards below.'
      : 'Complete these missions today for bonus rewards!'
    )
    .setFooter({
      text: `Resets in ${Math.floor((tomorrow.getTime() - Date.now()) / (1000 * 60 * 60))} hours`,
      iconURL: interaction.user.displayAvatarURL()
    });

  // Add mission fields
  const missionNames = {
    exploration: 'Sector Exploration',
    mining: 'Resource Mining',
    crafting: 'Item Crafting',
    trading: 'Market Trading'
  };

  Object.entries(missionProgress).forEach(([type, progress]) => {
    const missionName = missionNames[type as keyof typeof missionNames];
    const completed = progress.current >= progress.target;
    const progressBar = '█'.repeat(Math.min(progress.current, progress.target)) + '░'.repeat(Math.max(0, progress.target - progress.current));

    embed.addFields({
      name: `${completed ? '✅' : '⏳'} ${missionName}`,
      value: `Progress: ${progressBar} ${progress.current}/${progress.target}`,
      inline: false
    });
  });

  // Create action buttons
  const row = new ActionRowBuilder<ButtonBuilder>()
    .addComponents(
      new ButtonBuilder()
        .setCustomId(`daily_claim_${userId}`)
        .setLabel('🎁 Claim Rewards')
        .setStyle(ButtonStyle.Success)
        .setDisabled(!allCompleted),
      new ButtonBuilder()
        .setCustomId(`daily_refresh_${userId}`)
        .setLabel('🔄 Refresh Progress')
        .setStyle(ButtonStyle.Secondary)
    );

  await interaction.editReply({
    embeds: [embed],
    components: [row]
  });
  } catch (error) {
    logger.error('Daily refresh button error:', error);
    try {
      if (!interaction.replied && !interaction.deferred) {
        await interaction.reply({
          content: '❌ Failed to refresh daily missions. Please try again.',
          flags: 64 // ephemeral
        });
      } else if (interaction.deferred && !interaction.replied) {
        await interaction.editReply({
          content: '❌ Failed to refresh daily missions. Please try again.'
        });
      }
    } catch (replyError: any) {
      // Silently ignore reply errors for expired interactions
      if (replyError.code !== 10062 && replyError.code !== 40060) {
        logger.error('Failed to send daily refresh error response:', replyError);
      }
    }
  }
}

/**
 * Handle hunt again button
 */
export async function handleHuntAgainButton(interaction: ButtonInteraction, params: string[]): Promise<void> {
  const [environment, userId] = params;

  if (interaction.user.id !== userId) {
    await interaction.reply({
      content: '❌ You can only hunt for yourself!',
      ephemeral: true
    });
    return;
  }

  await interaction.deferUpdate();

  // Create a mock interaction with the environment option
  const mockInteraction = {
    ...interaction,
    options: {
      getString: (name: string) => name === 'environment' ? environment : null
    }
  };

  await huntCommand.execute(mockInteraction as any);
}

/**
 * Handle hunt change environment button
 */
export async function handleHuntChangeButton(interaction: ButtonInteraction, params: string[]): Promise<void> {
  const [userId] = params;

  if (interaction.user.id !== userId) {
    await interaction.reply({
      content: '❌ You can only change your own hunt environment!',
      ephemeral: true
    });
    return;
  }

  await interaction.deferUpdate();

  // Create environment selection menu
  const selectMenu = new StringSelectMenuBuilder()
    .setCustomId(`hunt_env_select_${userId}`)
    .setPlaceholder('Choose hunting environment')
    .addOptions(
      new StringSelectMenuOptionBuilder()
        .setLabel('🌲 Dense Forest')
        .setDescription('Hunt forest creatures')
        .setValue('forest'),
      new StringSelectMenuOptionBuilder()
        .setLabel('🏜️ Scorching Desert')
        .setDescription('Hunt desert creatures')
        .setValue('desert'),
      new StringSelectMenuOptionBuilder()
        .setLabel('🏔️ Frozen Mountains')
        .setDescription('Hunt mountain creatures')
        .setValue('mountain'),
      new StringSelectMenuOptionBuilder()
        .setLabel('🕳️ Dark Caves')
        .setDescription('Hunt cave creatures')
        .setValue('cave')
    );

  const row = new ActionRowBuilder<StringSelectMenuBuilder>()
    .addComponents(selectMenu);

  const embed = new EmbedBuilder()
    .setTitle(`${EMOJIS.star} Change Hunting Environment`)
    .setColor(EMBED_COLORS.PRIMARY)
    .setDescription('Select a new environment to hunt in:')
    .setFooter({
      text: 'Different environments have different creatures and difficulty levels',
      iconURL: interaction.user.displayAvatarURL()
    });

  await interaction.editReply({
    embeds: [embed],
    components: [row]
  });
}

export async function handleCraftSelectMenu(interaction: ButtonInteraction, params: string[]): Promise<void> {
  const [userIdParam] = params;

  if (interaction.user.id !== userIdParam) {
    await interaction.reply({
      content: '❌ You can only craft for yourself!',
      ephemeral: true
    });
    return;
  }

  await interaction.deferUpdate();

  // Re-run the craft command logic
  const userId = interaction.user.id;
  const username = interaction.user.username;

  // Get or create user
  let user = await userRepository.findByDiscordId(userId);
  if (!user) {
    user = await userRepository.create({
      discordId: userId,
      username: username
    });
    logger.info(`Created new user: ${username} (${userId})`);
  }

  // Get user's inventory
  // Translate discord userId (snowflake) to internal user id
  const inventoryUser = await userRepository.findByDiscordId(userId);
  const internalUserId = inventoryUser ? inventoryUser.id : undefined;
  const inventory = internalUserId ? await inventoryRepository.findByUserId(internalUserId) : [];

  // Create recipe selection menu (simplified)
  const selectMenu = new StringSelectMenuBuilder()
    .setCustomId(`craft_select_${userId}`)
    .setPlaceholder('Choose an item to craft')
    .addOptions(
      new StringSelectMenuOptionBuilder()
        .setLabel('Repair Kit')
        .setDescription('A basic repair kit')
        .setValue('repair_kit'),
      new StringSelectMenuOptionBuilder()
        .setLabel('Energy Cell')
        .setDescription('A rechargeable energy cell')
        .setValue('energy_cell'),
      new StringSelectMenuOptionBuilder()
        .setLabel('Plasma Pistol')
        .setDescription('A plasma weapon')
        .setValue('plasma_weapon'),
      new StringSelectMenuOptionBuilder()
        .setLabel('Shield Generator')
        .setDescription('Protective energy shields')
        .setValue('shield_generator')
    );

  const row = new ActionRowBuilder<StringSelectMenuBuilder>()
    .addComponents(selectMenu);

  // Create crafting interface embed
  const embed = new EmbedBuilder()
    .setTitle(`${EMOJIS.repairKit} Crafting Workshop - ${username}`)
    .setColor(EMBED_COLORS.PRIMARY)
    .setDescription('Select a recipe from the menu below to start crafting.\n\n**Available Recipes:**\n• Repair Kit\n• Energy Cell\n• Plasma Pistol\n• Shield Generator')
    .setFooter({
      text: 'Green checkmarks indicate recipes you can craft',
      iconURL: interaction.user.displayAvatarURL()
    });

  await interaction.editReply({
    embeds: [embed],
    components: [row]
  });
}

/**
 * Handle search again button
 */
export async function handleSearchAgainButton(interaction: ButtonInteraction, params: string[]): Promise<void> {
  const [location, userId] = params;

  if (interaction.user.id !== userId) {
    await interaction.reply({
      content: '❌ You can only search for yourself!',
      ephemeral: true
    });
    return;
  }

  await interaction.deferUpdate();

  // Create a mock interaction with the location option
  const mockInteraction = {
    ...interaction,
    options: {
      getString: (name: string) => name === 'location' ? location : null
    }
  };

  await searchCommand.execute(mockInteraction as any);
}

/**
 * Handle search change location button
 */
export async function handleSearchChangeButton(interaction: ButtonInteraction, params: string[]): Promise<void> {
  const [userId] = params;

  if (interaction.user.id !== userId) {
    await interaction.reply({
      content: '❌ You can only change your own search location!',
      ephemeral: true
    });
    return;
  }

  await interaction.deferUpdate();

  // Create location selection menu
  const selectMenu = new StringSelectMenuBuilder()
    .setCustomId(`search_loc_select_${userId}`)
    .setPlaceholder('Choose search location')
    .addOptions(
      new StringSelectMenuOptionBuilder()
        .setLabel('🏛️ Ancient Ruins')
        .setDescription('Search ancient ruins for artifacts')
        .setValue('ruins'),
      new StringSelectMenuOptionBuilder()
        .setLabel('🚢 Abandoned Shipwreck')
        .setDescription('Search a shipwreck for technology')
        .setValue('shipwreck'),
      new StringSelectMenuOptionBuilder()
        .setLabel('💎 Crystal Cave')
        .setDescription('Search a cave for rare crystals')
        .setValue('cave'),
      new StringSelectMenuOptionBuilder()
        .setLabel('🌌 Nebula Field')
        .setDescription('Search a nebula for cosmic artifacts')
        .setValue('nebula')
    );

  const row = new ActionRowBuilder<StringSelectMenuBuilder>()
    .addComponents(selectMenu);

  const embed = new EmbedBuilder()
    .setTitle(`${EMOJIS.star} Change Search Location`)
    .setColor(EMBED_COLORS.PRIMARY)
    .setDescription('Select a new location to search in:')
    .setFooter({
      text: 'Different locations have different artifacts and difficulty levels',
      iconURL: interaction.user.displayAvatarURL()
    });

  await interaction.editReply({
    embeds: [embed],
    components: [row]
  });
}

/**
 * Handle inventory button (generic)
 */
export async function handleInventoryButton(interaction: ButtonInteraction, params: string[]): Promise<void> {
  const [userId] = params;

  if (interaction.user.id !== userId) {
    await interaction.reply({
      content: '❌ You can only view your own inventory!',
      ephemeral: true
    });
    return;
  }

  await interaction.deferUpdate();

  // Get user's inventory
  const inventory = await inventoryRepository.findByUserId(userId);

  const embed = new EmbedBuilder()
    .setTitle(`${EMOJIS.star} Your Inventory`)
    .setColor(EMBED_COLORS.PRIMARY)
    .setDescription(inventory.length > 0
      ? `You have ${inventory.length} items in your inventory.`
      : 'Your inventory is empty.'
    )
    .setFooter({
      text: 'Use /inventory for a detailed view',
      iconURL: interaction.user.displayAvatarURL()
    });

  if (inventory.length > 0) {
    const itemList = inventory.slice(0, 10).map(item =>
      `• ${item.quantity}x ${item.name}`
    ).join('\n');

    embed.addFields({
      name: 'Recent Items',
      value: itemList,
      inline: false
    });
  }

  await interaction.editReply({ embeds: [embed] });
}

/**
 * Handle craft select menu interaction
 */
export async function handleCraftSelectMenuInteraction(interaction: SelectMenuInteraction, params: string[]): Promise<void> {
  const [userId] = params;
  const selectedRecipe = interaction.values[0];

  if (interaction.user.id !== userId) {
    await interaction.reply({
      content: '❌ You can only craft for yourself!',
      ephemeral: true
    });
    return;
  }

  await interaction.deferUpdate();

  // Use the craft command's craftItem method
  const craftUser = await userRepository.findByDiscordId(userId);
  if (!craftUser) {
    await interaction.editReply({ content: 'User record not found. Please run a command first.' });
    return;
  }
  const result = await (craftCommand as any).craftItem(craftUser.id, selectedRecipe);

  if (result.success) {
    const embed = new EmbedBuilder()
      .setTitle(`${EMOJIS.repairKit} Crafting Successful!`)
      .setColor(EMBED_COLORS.SUCCESS)
      .setDescription(result.message)
      .setFooter({
        text: 'Check your inventory to see the crafted item',
        iconURL: interaction.user.displayAvatarURL()
      });

    await interaction.editReply({ embeds: [embed], components: [] });
  } else {
    await interaction.editReply({
      content: result.message,
      embeds: [],
      components: []
    });
  }
}

/**
 * Handle hunt environment select menu
 */
export async function handleHuntEnvironmentSelectMenu(interaction: SelectMenuInteraction, params: string[]): Promise<void> {
  const [userId] = params;
  const selectedEnvironment = interaction.values[0];

  if (interaction.user.id !== userId) {
    await interaction.reply({
      content: '❌ You can only hunt for yourself!',
      ephemeral: true
    });
    return;
  }

  await interaction.deferUpdate();

  // Create a mock interaction with the selected environment
  const mockInteraction = {
    ...interaction,
    options: {
      getString: (name: string) => name === 'environment' ? selectedEnvironment : null
    }
  };

  await huntCommand.execute(mockInteraction as any);
}

/**
 * Handle search location select menu
 */
export async function handleSearchLocationSelectMenu(interaction: SelectMenuInteraction, params: string[]): Promise<void> {
  const [userId] = params;
  const selectedLocation = interaction.values[0];

  if (interaction.user.id !== userId) {
    await interaction.reply({
      content: '❌ You can only search for yourself!',
      ephemeral: true
    });
    return;
  }

  await interaction.deferUpdate();

  // Create a mock interaction with the selected location
  const mockInteraction = {
    ...interaction,
    options: {
      getString: (name: string) => name === 'location' ? selectedLocation : null
    }
  };

  await searchCommand.execute(mockInteraction as any);
}