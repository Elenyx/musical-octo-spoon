// Hunt command
// Allows players to hunt creatures for resources and rewards

import { SlashCommandBuilder, ChatInputCommandInteraction, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } from 'discord.js';
import { UserRepositoryImpl } from '../../database/repositories/user-repository';
import { ActivityRepositoryImpl } from '../../database/repositories/activity-repository';
import prisma from '../../database/client';
import { EMBED_COLORS } from '../../utils/formatters/embed-builder';
import { EMOJIS } from '../../utils/constants/emojis';
import { logger } from '../../utils/logger';
import { RewardCalculator } from '../../utils/generators/reward-calculator';

const userRepository = new UserRepositoryImpl(prisma);
const activityRepository = new ActivityRepositoryImpl(prisma);

// Hunt environments and creatures
const HUNT_ENVIRONMENTS = {
  forest: {
    name: 'Dense Forest',
    creatures: ['Forest Wolf', 'Giant Spider', 'Dire Bear', 'Woodland Spirit'],
    difficulty: 1,
    energyCost: 15
  },
  desert: {
    name: 'Scorching Desert',
    creatures: ['Sand Worm', 'Scorpion King', 'Desert Phoenix', 'Rock Golem'],
    difficulty: 2,
    energyCost: 20
  },
  mountain: {
    name: 'Frozen Mountains',
    creatures: ['Ice Troll', 'Snow Leopard', 'Frost Giant', 'Mountain Eagle'],
    difficulty: 3,
    energyCost: 25
  },
  cave: {
    name: 'Dark Caves',
    creatures: ['Cave Bat', 'Rock Elemental', 'Crystal Spider', 'Ancient Guardian'],
    difficulty: 4,
    energyCost: 30
  }
};

const CREATURE_DATA = {
  'Forest Wolf': { rarity: 'common', baseReward: { credits: 50, experience: 25 }, drops: ['Wolf Pelt', 'Meat'] },
  'Giant Spider': { rarity: 'common', baseReward: { credits: 60, experience: 30 }, drops: ['Spider Silk', 'Venom'] },
  'Dire Bear': { rarity: 'uncommon', baseReward: { credits: 120, experience: 60 }, drops: ['Bear Fur', 'Claws'] },
  'Woodland Spirit': { rarity: 'rare', baseReward: { credits: 200, experience: 100 }, drops: ['Spirit Essence', 'Ancient Wood'] },
  'Sand Worm': { rarity: 'uncommon', baseReward: { credits: 150, experience: 75 }, drops: ['Sand Crystal', 'Worm Scale'] },
  'Scorpion King': { rarity: 'rare', baseReward: { credits: 250, experience: 125 }, drops: ['Scorpion Venom', 'Royal Stinger'] },
  'Desert Phoenix': { rarity: 'epic', baseReward: { credits: 400, experience: 200 }, drops: ['Phoenix Feather', 'Fire Crystal'] },
  'Rock Golem': { rarity: 'uncommon', baseReward: { credits: 180, experience: 90 }, drops: ['Stone Core', 'Crystal Shard'] },
  'Ice Troll': { rarity: 'rare', baseReward: { credits: 220, experience: 110 }, drops: ['Ice Crystal', 'Troll Hide'] },
  'Snow Leopard': { rarity: 'uncommon', baseReward: { credits: 160, experience: 80 }, drops: ['Leopard Fur', 'Sharp Claws'] },
  'Frost Giant': { rarity: 'epic', baseReward: { credits: 350, experience: 175 }, drops: ['Frost Essence', 'Giant Bone'] },
  'Mountain Eagle': { rarity: 'rare', baseReward: { credits: 190, experience: 95 }, drops: ['Eagle Feather', 'Sharp Beak'] },
  'Cave Bat': { rarity: 'common', baseReward: { credits: 40, experience: 20 }, drops: ['Bat Wing', 'Echo Crystal'] },
  'Rock Elemental': { rarity: 'uncommon', baseReward: { credits: 140, experience: 70 }, drops: ['Elemental Core', 'Stone Dust'] },
  'Crystal Spider': { rarity: 'rare', baseReward: { credits: 210, experience: 105 }, drops: ['Crystal Silk', 'Gem Fragment'] },
  'Ancient Guardian': { rarity: 'epic', baseReward: { credits: 500, experience: 250 }, drops: ['Guardian Core', 'Ancient Artifact'] }
};

export const huntCommand = {
  data: new SlashCommandBuilder()
    .setName('hunt')
    .setDescription('Hunt creatures in different environments for rewards')
    .addStringOption(option =>
      option.setName('environment')
        .setDescription('Choose hunting environment')
        .setRequired(false)
        .addChoices(
          { name: '🌲 Dense Forest', value: 'forest' },
          { name: '🏜️ Scorching Desert', value: 'desert' },
          { name: '🏔️ Frozen Mountains', value: 'mountain' },
          { name: '🕳️ Dark Caves', value: 'cave' }
        )
    ),

  cooldown: 15, // 15 second cooldown

  async execute(interaction: ChatInputCommandInteraction) {
    try {
  const { safeDeferReply } = await import('../../utils/interaction-helpers');
  await safeDeferReply(interaction as any);

  const discordId = interaction.user.id;
  const username = interaction.user.username;
      const environment = interaction.options.getString('environment') || 'forest';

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
      const env = HUNT_ENVIRONMENTS[environment as keyof typeof HUNT_ENVIRONMENTS];
      if (user.energy < env.energyCost) {
        await interaction.editReply({
          content: `❌ You need at least ${env.energyCost} energy to hunt in the ${env.name}. You currently have ${user.energy}/${user.maxEnergy} energy.`
        });
        return;
      }

      // Generate hunt result
  const huntResult = await this.performHunt(internalUserId, environment);

      // Create hunt result embed
      const embed = new EmbedBuilder()
        .setTitle(`🏹 Hunting in ${env.name}`)
        .setColor(this.getRarityColor(huntResult.creature.rarity))
        .setDescription(`You encountered a **${huntResult.creature.name}**!`)
        .addFields([
          {
            name: '🎯 Target',
            value: `**${huntResult.creature.name}**\n*Rarity: ${huntResult.creature.rarity.toUpperCase()}*`,
            inline: true
          },
          {
            name: '💰 Rewards',
            value: `${huntResult.rewards.credits} credits\n${huntResult.rewards.experience} XP`,
            inline: true
          },
          {
            name: '📦 Drops',
            value: huntResult.drops.length > 0 ? huntResult.drops.join(', ') : 'No drops',
            inline: true
          }
        ])
        .setFooter({
          text: `Energy: ${user.energy - env.energyCost}/${user.maxEnergy} | ${env.name}`,
          iconURL: interaction.user.displayAvatarURL()
        });

      // Add success/failure message
      if (huntResult.success) {
        embed.addFields({
          name: '✅ Hunt Successful!',
          value: `You successfully hunted the ${huntResult.creature.name} and collected your rewards!`,
          inline: false
        });
      } else {
        embed.addFields({
          name: '❌ Hunt Failed',
          value: `The ${huntResult.creature.name} escaped! You still consumed energy but got no rewards.`,
          inline: false
        });
      }

      // Create action buttons
      const row = new ActionRowBuilder<ButtonBuilder>()
        .addComponents(
          new ButtonBuilder()
            .setCustomId(`hunt_again_${environment}_${discordId}`)
            .setLabel('🔄 Hunt Again')
            .setStyle(ButtonStyle.Primary),
          new ButtonBuilder()
            .setCustomId(`hunt_change_${discordId}`)
            .setLabel('🗺️ Change Environment')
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
      logger.error('Hunt command error:', error);
      await interaction.editReply({
        content: '❌ Hunting failed. Please try again.'
      });
    }
  },

  // userId here is the internal database user id
  async performHunt(userId: string, environment: string): Promise<any> {
    const env = HUNT_ENVIRONMENTS[environment as keyof typeof HUNT_ENVIRONMENTS];
    const creatures = env.creatures;

    // Select random creature
    const creatureName = creatures[Math.floor(Math.random() * creatures.length)];
    const creature = CREATURE_DATA[creatureName as keyof typeof CREATURE_DATA];

    // Calculate success chance based on difficulty
    const successChance = Math.max(0.3, 1 - (env.difficulty * 0.15)); // 70% base, decreases with difficulty
    const success = Math.random() < successChance;

    let rewards = { credits: 0, experience: 0 };
    let drops: string[] = [];

    if (success) {
      // Calculate rewards with some randomness
      const rewardMultiplier = 0.8 + Math.random() * 0.4; // 80-120% variation
      rewards = {
        credits: Math.floor(creature.baseReward.credits * rewardMultiplier),
        experience: Math.floor(creature.baseReward.experience * rewardMultiplier)
      };

      // Generate drops
      drops = creature.drops.filter(() => Math.random() < 0.6); // 60% chance for each drop

      // Update user
      const user = await userRepository.findById(userId);
      if (user) {
        await userRepository.update(user.id, {
          credits: user.credits + rewards.credits,
          experience: user.experience + rewards.experience,
          energy: user.energy - env.energyCost,
          lastActive: new Date()
        });

        // Log activity
        await activityRepository.create({
          userId: user.id,
          type: 'COMBAT',
          description: `Hunted a ${creatureName} in ${env.name} and earned ${rewards.credits} credits and ${rewards.experience} XP`,
          metadata: { environment, creature: creatureName, rewards, drops, success: true }
        });
      }
    } else {
      // Still consume energy on failure
      const user = await userRepository.findById(userId);
      if (user) {
        await userRepository.update(user.id, {
          energy: user.energy - env.energyCost,
          lastActive: new Date()
        });

        // Log failed hunt
        await activityRepository.create({
          userId: user.id,
          type: 'COMBAT',
          description: `Failed to hunt a ${creatureName} in ${env.name}`,
          metadata: { environment, creature: creatureName, success: false }
        });
      }
    }

    return {
      success,
      creature: { name: creatureName, rarity: creature.rarity },
      rewards,
      drops,
      environment: env.name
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

  getEnvironmentEmoji(environment: string): string {
    switch (environment) {
      case 'forest': return '🌲';
      case 'desert': return '🏜️';
      case 'mountain': return '🏔️';
      case 'cave': return '🕳️';
      default: return '🏹';
    }
  }
};

export default huntCommand;