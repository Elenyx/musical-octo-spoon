// Profile command - consolidated overview similar to Dank Memer style

import { SlashCommandBuilder, ChatInputCommandInteraction } from 'discord.js';
import prisma from '../../database/client';
import { UserRepositoryImpl } from '../../database/repositories/user-repository';
import { ShipRepositoryImpl } from '../../database/repositories/ship-repository';
import { AchievementRepositoryImpl } from '../../database/repositories/achievement-repository';
import { InventoryRepositoryImpl } from '../../database/repositories/inventory-repository';
import { createUserProfileEmbed } from '../../components/embeds/profile-embed';
import { createProfileViewSelect, PROFILE_VIEWS } from '../../components/selects/profile-select';
import { logger } from '../../utils/logger';
import { UserWithRelations, InventoryItem, UserAchievement } from '../../types/database-types';

const userRepository = new UserRepositoryImpl(prisma);
const shipRepository = new ShipRepositoryImpl(prisma);
const achievementRepository = new AchievementRepositoryImpl(prisma);
const inventoryRepository = new InventoryRepositoryImpl(prisma);

export const profileCommand = {
  data: new SlashCommandBuilder()
    .setName('profile')
    .setDescription('View a player profile')
    .addUserOption(option => option.setName('user').setDescription('Target user').setRequired(false)),

  cooldown: 5,

  async execute(interaction: ChatInputCommandInteraction) {
    try {
      const { safeDeferReply, safeEditReply } = await import('../../utils/interaction-helpers');
      await safeDeferReply(interaction as any);

      const targetUser = interaction.options.getUser('user') || interaction.user;
      const userId = targetUser.id;

      const user = await userRepository.findByDiscordId(userId);
      if (!user) {
        await safeEditReply(interaction as any, { content: '❌ User not found.' });
        return;
      }

      // Populate optional fields where available
  const ships = await shipRepository.findByUserId(userId);
  // achievement repository provides getUserAchievements which returns userAchievement records
  const userAchievements = await achievementRepository.getUserAchievements(userId) as UserAchievement[];
  const inventory = await inventoryRepository.findByUserId(userId) as InventoryItem[];

      // compute unique items (based on itemId or name) and approximate worth safely
      const uniqueItemIds = new Set<string>();
      let itemsWorth = 0;
      if (Array.isArray(inventory)) {
        for (const it of inventory) {
          const key = (it.itemId ?? it.name ?? JSON.stringify(it));
          uniqueItemIds.add(String(key));
          // metadata.worth is optional and may not exist; coerce safely
          const metaWorth = (it.metadata && (it.metadata as any).worth) ? Number((it.metadata as any).worth) : 0;
          itemsWorth += Number((it as any).worth ?? metaWorth ?? 0) || 0;
        }
      }

      const profileUser: UserWithRelations & {
        avatarUrl?: string;
        uniqueItems?: number;
        totalItems?: number;
        itemsWorth?: number;
        commandsCount?: number;
        favoriteCommand?: string | null;
        pet?: any;
        showcase?: any;
        adventures?: any[];
      } = {
        ...user,
        ships,
        achievements: userAchievements,
        quests: [],
        activityLogs: [],
        inventory: inventory,
        marketListings: [],
        ledGuilds: [],
        avatarUrl: targetUser.displayAvatarURL(),
        uniqueItems: uniqueItemIds.size,
        totalItems: inventory?.length ?? 0,
        itemsWorth,
        commandsCount: (user as any).commandsCount ?? 0,
        favoriteCommand: (user as any).favoriteCommand ?? null,
        pet: (user as any).pet ?? null,
        showcase: (user as any).showcase ?? null,
        adventures: (user as any).adventures ?? []
      };

      const embed = createUserProfileEmbed(profileUser as any);
      const selectMenu = createProfileViewSelect(PROFILE_VIEWS.MAIN, userId);

      await safeEditReply(interaction as any, { embeds: [embed], components: [selectMenu] });

    } catch (error) {
      logger.error('Profile command error:', error);
      try {
        await interaction.editReply({ content: '❌ Failed to load profile. Please try again.' });
      } catch (e) {
        // ignore
      }
    }
  }
};

export default profileCommand;
