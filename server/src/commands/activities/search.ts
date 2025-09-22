// Search command
// Allows players to search for rare artifacts and treasures

import { SlashCommandBuilder, ChatInputCommandInteraction, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } from 'discord.js';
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

// Search locations and artifacts
const SEARCH_LOCATIONS = {
  ruins: {
    name: 'Ancient Ruins',
    description: 'Crumbling ruins of an ancient civilization',
    difficulty: 2,
    energyCost: 25,
    baseSuccessRate: 0.4,
    artifacts: ['Ancient Coin', 'Crystal Statue', 'Lost Technology', 'Mysterious Artifact']
  },
  shipwreck: {
    name: 'Abandoned Shipwreck',
    description: 'The remains of a crashed spaceship',
    difficulty: 3,
    energyCost: 30,
    baseSuccessRate: 0.35,
    artifacts: ['Alien Alloy', 'Data Crystal', 'Energy Core', 'Navigation Beacon']
  },
  cave: {
    name: 'Crystal Cave',
    description: 'A cave filled with glowing crystals',
    difficulty: 4,
    energyCost: 35,
    baseSuccessRate: 0.3,
    artifacts: ['Rare Crystal', 'Glowing Gem', 'Ancient Fossil', 'Precious Metal']
  },
  nebula: {
    name: 'Nebula Field',
    description: 'A colorful nebula with hidden treasures',
    difficulty: 5,
    energyCost: 40,
    baseSuccessRate: 0.25,
    artifacts: ['Nebula Gas', 'Stellar Fragment', 'Cosmic Dust', 'Void Crystal']
  }
};

const ARTIFACT_DATA = {
  'Ancient Coin': {
    rarity: 'uncommon',
    value: 150,
    type: 'ARTIFACT',
    description: 'A coin from an ancient civilization'
  },
  'Crystal Statue': {
    rarity: 'rare',
    value: 300,
    type: 'ARTIFACT',
    description: 'A beautifully carved crystal statue'
  },
  'Lost Technology': {
    rarity: 'epic',
    value: 500,
    type: 'ARTIFACT',
    description: 'Advanced technology from a lost era'
  },
  'Mysterious Artifact': {
    rarity: 'legendary',
    value: 1000,
    type: 'ARTIFACT',
    description: 'An artifact of unknown origin and power'
  },
  'Alien Alloy': {
    rarity: 'rare',
    value: 250,
    type: 'RESOURCE',
    description: 'A strong alloy from alien technology'
  },
  'Data Crystal': {
    rarity: 'uncommon',
    value: 180,
    type: 'ARTIFACT',
    description: 'A crystal containing ancient data'
  },
  'Energy Core': {
    rarity: 'epic',
    value: 450,
    type: 'SHIP_PART',
    description: 'A powerful energy core'
  },
  'Navigation Beacon': {
    rarity: 'rare',
    value: 220,
    type: 'TOOL',
    description: 'An ancient navigation device'
  },
  'Rare Crystal': {
    rarity: 'rare',
    value: 280,
    type: 'RESOURCE',
    description: 'A rare and valuable crystal'
  },
  'Glowing Gem': {
    rarity: 'epic',
    value: 420,
    type: 'ARTIFACT',
    description: 'A gem that glows with inner light'
  },
  'Ancient Fossil': {
    rarity: 'uncommon',
    value: 160,
    type: 'ARTIFACT',
    description: 'A fossil from an ancient creature'
  },
  'Precious Metal': {
    rarity: 'uncommon',
    value: 200,
    type: 'RESOURCE',
    description: 'A rare precious metal'
  },
  'Nebula Gas': {
    rarity: 'rare',
    value: 190,
    type: 'RESOURCE',
    description: 'Gas harvested from a nebula'
  },
  'Stellar Fragment': {
    rarity: 'epic',
    value: 380,
    type: 'ARTIFACT',
    description: 'A fragment of a star'
  },
  'Cosmic Dust': {
    rarity: 'uncommon',
    value: 140,
    type: 'RESOURCE',
    description: 'Dust from the cosmos'
  },
  'Void Crystal': {
    rarity: 'legendary',
    value: 800,
    type: 'ARTIFACT',
    description: 'A crystal from the void between stars'
  }
};

export const searchCommand = {
  data: new SlashCommandBuilder()
    .setName('search')
    .setDescription('Search for rare artifacts and treasures in different locations')
    .addStringOption(option =>
      option.setName('location')
        .setDescription('Choose search location')
        .setRequired(false)
        .addChoices(
          { name: '🏛️ Ancient Ruins', value: 'ruins' },
          { name: '🚢 Abandoned Shipwreck', value: 'shipwreck' },
          { name: '💎 Crystal Cave', value: 'cave' },
          { name: '🌌 Nebula Field', value: 'nebula' }
        )
    ),

  cooldown: 20, // 20 second cooldown

  async execute(interaction: ChatInputCommandInteraction) {
    try {
  const { safeDeferReply } = await import('../../utils/interaction-helpers');
  await safeDeferReply(interaction as any);

  const discordId = interaction.user.id;
  const username = interaction.user.username;
      const location = interaction.options.getString('location') || 'ruins';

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

      // Check if user has enough energy
      const loc = SEARCH_LOCATIONS[location as keyof typeof SEARCH_LOCATIONS];
      if (user.energy < loc.energyCost) {
        await interaction.editReply({
          content: `❌ You need at least ${loc.energyCost} energy to search in the ${loc.name}. You currently have ${user.energy}/${user.maxEnergy} energy.`
        });
        return;
      }

      // Perform search
      const searchResult = await this.performSearch(internalUserId, location);

      // Create search result embed
      const embed = new EmbedBuilder()
        .setTitle(`🔍 Searching ${loc.name}`)
        .setColor(searchResult.found ? this.getRarityColor(searchResult.artifact.rarity) : EMBED_COLORS.WARNING)
        .setDescription(`${loc.description}`)
        .addFields([
          {
            name: '📍 Location',
            value: `**${loc.name}**\n*Difficulty: ${loc.difficulty}/5*`,
            inline: true
          },
          {
            name: '⚡ Energy Cost',
            value: `${loc.energyCost} energy`,
            inline: true
          },
          {
            name: '🎯 Success Rate',
            value: `${Math.round(loc.baseSuccessRate * 100)}%`,
            inline: true
          }
        ])
        .setFooter({
          text: `Energy: ${user.energy - loc.energyCost}/${user.maxEnergy}`,
          iconURL: interaction.user.displayAvatarURL()
        });

      if (searchResult.found) {
        embed.addFields([
          {
            name: '✅ Discovery Found!',
            value: `You discovered a **${searchResult.artifact.name}**!`,
            inline: false
          },
          {
            name: '📦 Artifact Details',
            value: `**Rarity:** ${searchResult.artifact.rarity.toUpperCase()}\n**Value:** ${searchResult.artifact.value} credits\n**Type:** ${searchResult.artifact.type}\n${searchResult.artifact.description}`,
            inline: false
          },
          {
            name: '💰 Rewards',
            value: `${searchResult.rewards.credits} credits\n${searchResult.rewards.experience} XP`,
            inline: true
          }
        ]);
      } else {
        embed.addFields({
          name: '❌ Search Unsuccessful',
          value: 'You searched thoroughly but found nothing of value. Better luck next time!',
          inline: false
        });
      }

      // Create action buttons
      const row = new ActionRowBuilder<ButtonBuilder>()
        .addComponents(
          new ButtonBuilder()
            .setCustomId(`search_again_${location}_${discordId}`)
            .setLabel('🔄 Search Again')
            .setStyle(ButtonStyle.Primary),
          new ButtonBuilder()
            .setCustomId(`search_change_${discordId}`)
            .setLabel('🗺️ Change Location')
            .setStyle(ButtonStyle.Secondary),
          new ButtonBuilder()
            .setCustomId(`inventory_${discordId}`)
            .setLabel('🎒 View Inventory')
            .setStyle(ButtonStyle.Secondary)
        );

      await interaction.editReply({
        embeds: [embed],
        components: [row]
      });

    } catch (error) {
      logger.error('Search command error:', error);
      try {
        if (interaction.deferred && !interaction.replied) {
          await interaction.editReply({
            content: '❌ Search failed. Please try again.'
          });
        } else if (!interaction.replied && !interaction.deferred) {
          await interaction.reply({
            content: '❌ Search failed. Please try again.',
            flags: 64 // ephemeral
          });
        }
      } catch (replyError: any) {
        // Silently ignore reply errors for expired interactions
        if (replyError.code !== 10062 && replyError.code !== 40060) {
          logger.error('Failed to send search error response:', replyError);
        }
      }
    }
  },

  // userId here is the internal database user id
  async performSearch(userId: string, location: string): Promise<any> {
    const loc = SEARCH_LOCATIONS[location as keyof typeof SEARCH_LOCATIONS];

    // Calculate success chance (affected by difficulty)
    const successChance = loc.baseSuccessRate * (1 - (loc.difficulty - 1) * 0.1);
    const found = Math.random() < successChance;

    let artifact = null;
    let rewards = { credits: 0, experience: 0 };

    if (found) {
      // Select random artifact from location
      const artifactName = loc.artifacts[Math.floor(Math.random() * loc.artifacts.length)];
      artifact = {
        name: artifactName,
        ...ARTIFACT_DATA[artifactName as keyof typeof ARTIFACT_DATA]
      };

      // Calculate rewards
      const rewardMultiplier = 0.9 + Math.random() * 0.2; // 90-110% variation
      rewards = {
        credits: Math.floor(artifact.value * rewardMultiplier),
        experience: Math.floor(loc.difficulty * 25 * rewardMultiplier)
      };

      // Add artifact to inventory
      if (artifact && artifactName) {
        await inventoryRepository.create({
          userId,
          itemId: artifactName.toLowerCase().replace(/\s+/g, '_'),
          name: artifactName,
          type: artifact.type,
          quality: artifact.rarity.toUpperCase(),
          quantity: 1,
          metadata: { discovered: true, location, value: artifact.value }
        });
      }

      // Update user
      const user = await userRepository.findById(userId);
      if (user) {
        await userRepository.update(user.id, {
          credits: user.credits + rewards.credits,
          experience: user.experience + rewards.experience,
          energy: user.energy - loc.energyCost,
          lastActive: new Date()
        });

        // Log activity
        await activityRepository.create({
          userId: user.id,
          type: 'EXPLORATION',
          description: `Discovered ${artifactName} in ${loc.name} and earned ${rewards.credits} credits and ${rewards.experience} XP`,
          metadata: { location, artifact: artifactName, rewards, found: true }
        });
      }
    } else {
      // Still consume energy on failure
      const user = await userRepository.findById(userId);
      if (user) {
        await userRepository.update(user.id, {
          energy: user.energy - loc.energyCost,
          lastActive: new Date()
        });

        // Log failed search
        await activityRepository.create({
          userId: user.id,
          type: 'EXPLORATION',
          description: `Searched ${loc.name} but found nothing`,
          metadata: { location, found: false }
        });
      }
    }

    return {
      found,
      artifact,
      rewards,
      location: loc.name
    };
  },

  getRarityColor(rarity: string): number {
    switch (rarity) {
      case 'common': return EMBED_COLORS.INFO;
      case 'uncommon': return 0x00FF00; // Green
      case 'rare': return 0x0080FF; // Blue
      case 'epic': return 0x8000FF; // Purple
      case 'legendary': return 0xFFD700; // Gold
      default: return EMBED_COLORS.PRIMARY;
    }
  },

  getLocationEmoji(location: string): string {
    switch (location) {
      case 'ruins': return '🏛️';
      case 'shipwreck': return '🚢';
      case 'cave': return '💎';
      case 'nebula': return '🌌';
      default: return '🔍';
    }
  }
};

export default searchCommand;