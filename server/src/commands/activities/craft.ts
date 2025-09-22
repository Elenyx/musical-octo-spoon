// Craft command
// Allows players to craft items using collected resources

import { SlashCommandBuilder, ChatInputCommandInteraction, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, StringSelectMenuBuilder, StringSelectMenuOptionBuilder } from 'discord.js';
import { UserRepositoryImpl } from '../../database/repositories/user-repository';
import { InventoryRepositoryImpl } from '../../database/repositories/inventory-repository';
import { ActivityRepositoryImpl } from '../../database/repositories/activity-repository';
import prisma from '../../database/client';
import { EMBED_COLORS } from '../../utils/formatters/embed-builder';
import { EMOJIS } from '../../utils/constants/emojis';
import { logger } from '../../utils/logger';

const userRepository = new UserRepositoryImpl(prisma);
const inventoryRepository = new InventoryRepositoryImpl(prisma);
const activityRepository = new ActivityRepositoryImpl(prisma);

/**
 * Ensures a user exists in the database, creating them if necessary
 */
async function ensureUserExists(userId: string, username: string): Promise<void> {
  try {
    const existingUser = await userRepository.findByDiscordId(userId);
    if (!existingUser) {
      await userRepository.create({
        discordId: userId,
        username: username
      });
      logger.info(`Created new user: ${username} (${userId})`);
    }
  } catch (error) {
    logger.error(`Failed to ensure user exists: ${userId}`, error);
    throw error;
  }
}

// Crafting recipes
const CRAFTING_RECIPES = {
  repair_kit: {
    name: 'Repair Kit',
    description: 'A basic repair kit for fixing ship damage',
    type: 'TOOL',
    quality: 'COMMON',
    requirements: [
      { itemId: 'iron_ore', name: 'Iron Ore', quantity: 5 },
      { itemId: 'fuel_cell', name: 'Fuel Cell', quantity: 2 }
    ],
    result: { itemId: 'repair_kit', name: 'Repair Kit', quantity: 1 },
    craftingTime: 30, // seconds
    experience: 50
  },
  energy_cell: {
    name: 'Energy Cell',
    description: 'A rechargeable energy cell for powering devices',
    type: 'CONSUMABLE',
    quality: 'UNCOMMON',
    requirements: [
      { itemId: 'crystal_shard', name: 'Crystal Shard', quantity: 3 },
      { itemId: 'fuel_cell', name: 'Fuel Cell', quantity: 1 }
    ],
    result: { itemId: 'energy_cell', name: 'Energy Cell', quantity: 1 },
    craftingTime: 45,
    experience: 75
  },
  plasma_weapon: {
    name: 'Plasma Pistol',
    description: 'A basic plasma weapon for combat',
    type: 'WEAPON',
    quality: 'RARE',
    requirements: [
      { itemId: 'plasma_core', name: 'Plasma Core', quantity: 1 },
      { itemId: 'iron_ore', name: 'Iron Ore', quantity: 10 },
      { itemId: 'crystal_shard', name: 'Crystal Shard', quantity: 5 }
    ],
    result: { itemId: 'plasma_pistol', name: 'Plasma Pistol', quantity: 1 },
    craftingTime: 120,
    experience: 150
  },
  shield_generator: {
    name: 'Shield Generator',
    description: 'A device that generates protective energy shields',
    type: 'SHIP_PART',
    quality: 'EPIC',
    requirements: [
      { itemId: 'energy_crystal', name: 'Energy Crystal', quantity: 2 },
      { itemId: 'plasma_core', name: 'Plasma Core', quantity: 3 },
      { itemId: 'titanium_alloy', name: 'Titanium Alloy', quantity: 8 }
    ],
    result: { itemId: 'shield_generator', name: 'Shield Generator', quantity: 1 },
    craftingTime: 300,
    experience: 250
  }
};

export const craftCommand = {
  data: new SlashCommandBuilder()
    .setName('craft')
    .setDescription('Craft items using your collected resources'),

  cooldown: 5, // 5 second cooldown

  async execute(interaction: ChatInputCommandInteraction) {
    try {
  const { safeDeferReply } = await import('../../utils/interaction-helpers');
  await safeDeferReply(interaction as any);

  const discordId = interaction.user.id;
  const username = interaction.user.username;

      // Get or create user
      let user = await userRepository.findByDiscordId(discordId);
      if (!user) {
        user = await userRepository.create({
          discordId: discordId,
          username: username
        });
        logger.info(`Created new user: ${username} (${discordId})`);
      }
      const internalUserId = user.id;

      // Get user's inventory
  const inventory = await inventoryRepository.findByUserId(internalUserId);

      // Create recipe selection menu
      const selectMenu = new StringSelectMenuBuilder()
  .setCustomId(`craft_select_${discordId}`)
        .setPlaceholder('Choose an item to craft')
        .addOptions(
          Object.entries(CRAFTING_RECIPES).map(([key, recipe]) => {
            const canCraft = this.canCraftRecipe(recipe, inventory);
            return new StringSelectMenuOptionBuilder()
              .setLabel(recipe.name)
              .setDescription(recipe.description)
              .setValue(key)
              .setEmoji(canCraft ? '✅' : '❌');
          })
        );

      const row = new ActionRowBuilder<StringSelectMenuBuilder>()
        .addComponents(selectMenu);

      // Create crafting interface embed
      const embed = new EmbedBuilder()
        .setTitle(`${EMOJIS.repairKit} Crafting Workshop - ${username}`)
        .setColor(EMBED_COLORS.PRIMARY)
        .setDescription('Select a recipe from the menu below to start crafting.\n\n**Available Recipes:**')
        .setFooter({
          text: 'Green checkmarks indicate recipes you can craft with current resources',
          iconURL: interaction.user.displayAvatarURL()
        });

      // Add recipe details
      Object.values(CRAFTING_RECIPES).forEach(recipe => {
        const canCraft = this.canCraftRecipe(recipe, inventory);
        const requirements = recipe.requirements.map(req => {
          const hasItem = inventory.find(item => item.itemId === req.itemId);
          const hasEnough = hasItem && hasItem.quantity >= req.quantity;
          return `${hasEnough ? '✅' : '❌'} ${req.quantity}x ${req.name}`;
        }).join('\n');

        embed.addFields({
          name: `${canCraft ? '🟢' : '🔴'} ${recipe.name}`,
          value: `**Requirements:**\n${requirements}\n**Time:** ${recipe.craftingTime}s\n**XP:** ${recipe.experience}`,
          inline: true
        });
      });

      await interaction.editReply({
        embeds: [embed],
        components: [row]
      });

    } catch (error) {
      logger.error('Craft command error:', error);
      await interaction.editReply({
        content: '❌ Failed to open crafting workshop. Please try again.'
      });
    }
  },

  canCraftRecipe(recipe: any, inventory: any[]): boolean {
    return recipe.requirements.every((req: any) => {
      const item = inventory.find(invItem => invItem.itemId === req.itemId);
      return item && item.quantity >= req.quantity;
    });
  },

  // userId argument should be internal database user id
  async craftItem(userId: string, recipeKey: string): Promise<{ success: boolean; message: string; result?: any }> {
    try {
      const recipe = CRAFTING_RECIPES[recipeKey as keyof typeof CRAFTING_RECIPES];
      if (!recipe) {
        return { success: false, message: 'Recipe not found!' };
      }

      // Get user's inventory
  const inventory = await inventoryRepository.findByUserId(userId);

      // Check if user can craft this recipe
      if (!this.canCraftRecipe(recipe, inventory)) {
        return { success: false, message: 'You don\'t have enough resources to craft this item!' };
      }

      // Get user
      const user = await userRepository.findById(userId);
      if (!user) {
        return { success: false, message: 'User not found!' };
      }

      // Consume resources
      for (const req of recipe.requirements) {
        const item = inventory.find(invItem => invItem.itemId === req.itemId);
        if (item) {
          const newQuantity = item.quantity - req.quantity;
          if (newQuantity <= 0) {
            // Remove item if quantity is 0
            await inventoryRepository.delete(item.id);
          } else {
            // Update quantity
            await inventoryRepository.update(item.id, { quantity: newQuantity });
          }
        }
      }

      // Add crafted item to inventory (userId already internal)
      const craftedItem = await inventoryRepository.create({
        userId,
        itemId: recipe.result.itemId,
        name: recipe.result.name,
        type: recipe.type,
        quality: recipe.quality,
        quantity: recipe.result.quantity,
        metadata: { crafted: true, recipe: recipeKey }
      });

      // Update user experience
      await userRepository.update(user.id, {
        experience: user.experience + recipe.experience,
        lastActive: new Date()
      });

      // Log activity
      await activityRepository.create({
        userId: user.id,
        type: 'CRAFTING',
        description: `Crafted ${recipe.result.name} using ${recipe.requirements.map(r => `${r.quantity}x ${r.name}`).join(', ')}`,
        metadata: { recipe: recipeKey, result: craftedItem, experience: recipe.experience }
      });

      return {
        success: true,
        message: `🎉 Successfully crafted **${recipe.result.name}**!\nYou gained ${recipe.experience} experience.`,
        result: {
          item: craftedItem,
          experience: recipe.experience,
          recipe: recipe.name
        }
      };

    } catch (error) {
      logger.error('Craft item error:', error);
      return { success: false, message: 'Failed to craft item. Please try again.' };
    }
  },

  getQualityColor(quality: string): number {
    switch (quality) {
      case 'COMMON': return EMBED_COLORS.INFO;
      case 'UNCOMMON': return 0x00FF00; // Green
      case 'RARE': return 0x0080FF; // Blue
      case 'EPIC': return 0x8000FF; // Purple
      case 'LEGENDARY': return 0xFFD700; // Gold
      case 'MYTHICAL': return 0xFF1493; // Deep Pink
      default: return EMBED_COLORS.PRIMARY;
    }
  }
};

export default craftCommand;