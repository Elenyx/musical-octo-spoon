import { SelectMenuInteraction, ButtonInteraction } from 'discord.js';
import prisma from '../../database/client';
import { UserRepositoryImpl } from '../../database/repositories/user-repository';
import { ShipRepositoryImpl } from '../../database/repositories/ship-repository';
import { AchievementRepositoryImpl } from '../../database/repositories/achievement-repository';
import { InventoryRepositoryImpl } from '../../database/repositories/inventory-repository';
import { createUserProfileEmbed, createUserStatsEmbed, createAchievementsEmbed, createInventoryEmbed } from '../../components/embeds/profile-embed';
import { createProfileViewSelect, PROFILE_VIEWS } from './profile-select';
import { createAdventureEmbed } from '../../components/embeds/adventure-embed';
import { ButtonBuilder, ButtonStyle, ActionRowBuilder } from 'discord.js';
import { logger } from '../../utils/logger';
import { UserWithRelations, InventoryItem, UserAchievement } from '../../types/database-types';

const userRepo = new UserRepositoryImpl(prisma);
const shipRepo = new ShipRepositoryImpl(prisma);
const achievementRepo = new AchievementRepositoryImpl(prisma);
const inventoryRepo = new InventoryRepositoryImpl(prisma);

export async function handleProfileSelectMenu(interaction: SelectMenuInteraction, params: string[]): Promise<void> {
  // params: for 'profile_select_<userId>' -> ['select', '<userId>']
  // for 'profile_view_select' -> ['view', 'select'] (legacy)
  try {
    await interaction.deferUpdate();

    const value = interaction.values[0];
    if (!value) {
      await interaction.followUp({ content: '❌ No selection.', flags: 64 });
      return;
    }

    // Determine target user id: from params if 'select' format, else interaction user
    let targetUserId: string;
    if (params && params[0] === 'select' && params[1]) {
      targetUserId = params[1];
    } else {
      targetUserId = interaction.user.id;
    }

    const user = await userRepo.findByDiscordId(targetUserId);
    if (!user) {
      await interaction.followUp({ content: '❌ User not found.', flags: 64 });
      return;
    }

    // Fetch shared data used by any view
  const ships = await shipRepo.findByUserId(targetUserId);
  const inventory = await inventoryRepo.findByUserId(targetUserId) as InventoryItem[];
  const userAchievements = await achievementRepo.getUserAchievements(targetUserId) as UserAchievement[];

  let embedToSend: any;

    switch (value) {
      case 'main':
        let avatarUrl: string;
        try {
          avatarUrl = (await interaction.client.users.fetch(targetUserId)).displayAvatarURL();
        } catch {
          avatarUrl = interaction.user.displayAvatarURL(); // fallback
        }
        embedToSend = createUserProfileEmbed({ ...user, ships, achievements: userAchievements, avatarUrl, uniqueItems: inventory?.length ? new Set(inventory.map(i => i.itemId ?? i.name)).size : 0, totalItems: inventory?.length ?? 0, itemsWorth: inventory?.reduce((s, it) => s + ((it as any).worth || ((it.metadata && (it.metadata as any).worth) || 0)), 0) } as any);
        break;
      case 'levels':
  embedToSend = createUserStatsEmbed({ ...user, totalSectorsExplored: (user as any).totalSectorsExplored, totalResourcesMined: (user as any).totalResourcesMined, totalCreditsEarned: (user as any).totalCreditsEarned, totalEnemiesDefeated: (user as any).totalEnemiesDefeated, favoriteShipType: (ships && ships[0]) ? ships[0].type : undefined, playtimeHours: (user as any).playtimeHours } as any);
        break;
      case 'collector': {
        // Use achievements embed to show collector stats or inventory summary (paginated)
        const achs = userAchievements.map(ua => {
          // get included achievement if present (Prisma include), otherwise build a minimal placeholder
          const a = (ua as any).achievement;
          if (a) return a;
          return {
            id: ua.achievementId,
            name: 'Unknown',
            category: 'SPECIAL',
            description: '',
            icon: '🏆',
            requirements: {},
            rewards: {},
            isHidden: false,
            createdAt: new Date()
          } as any;
        });
        const totalPages = Math.max(1, Math.ceil(achs.length / 5));
        embedToSend = createAchievementsEmbed(achs.slice(0, 5), 'all', 1, totalPages);

        // Create select menu and pagination buttons
        const selectMenu = createProfileViewSelect(PROFILE_VIEWS.COLLECTOR, targetUserId);
        const prevBtn = new ButtonBuilder().setCustomId(`profilepage_collector_${targetUserId}_1`).setLabel('⟨ Prev').setStyle(ButtonStyle.Secondary).setDisabled(true);
        const nextBtn = new ButtonBuilder().setCustomId(`profilepage_collector_${targetUserId}_2`).setLabel('Next ⟩').setStyle(ButtonStyle.Primary).setDisabled(totalPages <= 1);
        const actionRow = new ActionRowBuilder<ButtonBuilder>().addComponents(prevBtn, nextBtn);

        try {
          if (interaction.message && interaction.message.edit) {
            await interaction.message.edit({ embeds: [embedToSend], components: [selectMenu, actionRow] });
          } else {
            await interaction.editReply({ embeds: [embedToSend], components: [selectMenu, actionRow] });
          }
          return;
        } catch (err) {
          // fallback
        }
        break;
      }
      case 'adventures': {
        const adventures = (user as any).adventures ?? [];
        const itemsPerPage = 9;
        const totalPages = Math.max(1, Math.ceil(adventures.length / itemsPerPage));

        embedToSend = createAdventureEmbed(adventures, 1, itemsPerPage);

        // Create select menu and pagination buttons
        const selectMenu = createProfileViewSelect(PROFILE_VIEWS.ADVENTURE, targetUserId);
        const prevBtn = new ButtonBuilder().setCustomId(`profilepage_adventures_${targetUserId}_1`).setLabel('⟨ Prev').setStyle(ButtonStyle.Secondary).setDisabled(true);
        const nextBtn = new ButtonBuilder().setCustomId(`profilepage_adventures_${targetUserId}_2`).setLabel('Next ⟩').setStyle(ButtonStyle.Primary).setDisabled(totalPages <= 1);
        const actionRow = new ActionRowBuilder<ButtonBuilder>().addComponents(prevBtn, nextBtn);

        try {
          if (interaction.message && interaction.message.edit) {
            await interaction.message.edit({ embeds: [embedToSend], components: [selectMenu, actionRow] });
          } else {
            await interaction.editReply({ embeds: [embedToSend], components: [selectMenu, actionRow] });
          }
          return;
        } catch (err) {
          // fallback
        }
        break;
      }
      default:
        embedToSend = createUserProfileEmbed({ ...user, ships, achievements: userAchievements } as any);
    }

    // Attempt to edit the original message (interaction.message) if possible, otherwise edit reply
    try {
      if (interaction.message && interaction.message.edit) {
        await interaction.message.edit({ embeds: [embedToSend] as any });
      } else {
        await interaction.editReply({ embeds: [embedToSend] as any });
      }
    } catch (err) {
      // Fallback to sending ephemeral follow-up
      try {
        await interaction.followUp({ embeds: [embedToSend] as any, ephemeral: true });
      } catch (e) {
        logger.error('Failed to send profile select menu response:', e as Error);
      }
    }
  } catch (error) {
    logger.error('Profile select menu handler error:', error as Error);
    try {
      await interaction.followUp({ content: '❌ Failed to process selection.', flags: 64 });
    } catch (e) { /* ignore */ }
  }
}

export async function handleProfilePageButton(interaction: ButtonInteraction, params: string[]): Promise<void> {
  // params: ['collector|adventures', '<userId>', '<page>']
  try {
    await interaction.deferUpdate();

    const viewType = params[0]; // 'collector' or 'adventures'
    const targetUserId = params[1];
    const page = params[2] ? parseInt(params[2]) : 1;

    if (!targetUserId) {
      await interaction.followUp({ content: '❌ Invalid user ID.', flags: 64 });
      return;
    }

    const user = await userRepo.findByDiscordId(targetUserId);
    if (!user) {
      await interaction.followUp({ content: '❌ User not found.', flags: 64 });
      return;
    }

    let embedToSend: any;
    let actionRow: any;
    let selectMenu: any;

    if (viewType === 'collector') {
      const userAchievements = await achievementRepo.getUserAchievements(targetUserId) as UserAchievement[];
      const achs = userAchievements.map(ua => {
        const a = (ua as any).achievement;
        if (a) return a;
        return {
          id: ua.achievementId,
          name: 'Unknown',
          category: 'SPECIAL',
          description: '',
          icon: '🏆',
          requirements: {},
          rewards: {},
          isHidden: false,
          createdAt: new Date()
        } as any;
      });

      const itemsPerPage = 5;
      const totalPages = Math.max(1, Math.ceil(achs.length / itemsPerPage));
      const startIndex = (page - 1) * itemsPerPage;
      const endIndex = startIndex + itemsPerPage;

      embedToSend = createAchievementsEmbed(achs.slice(startIndex, endIndex), 'all', page, totalPages);

      // Create select menu and pagination buttons
      const selectMenu = createProfileViewSelect(PROFILE_VIEWS.COLLECTOR, targetUserId);
      const prevBtn = new ButtonBuilder()
        .setCustomId(`profilepage_collector_${targetUserId}_${page - 1}`)
        .setLabel('⟨ Prev')
        .setStyle(ButtonStyle.Secondary)
        .setDisabled(page <= 1);
      const nextBtn = new ButtonBuilder()
        .setCustomId(`profilepage_collector_${targetUserId}_${page + 1}`)
        .setLabel('Next ⟩')
        .setStyle(ButtonStyle.Primary)
        .setDisabled(page >= totalPages);

      actionRow = new ActionRowBuilder<ButtonBuilder>().addComponents(prevBtn, nextBtn);

    } else if (viewType === 'adventures') {
      const adventures = (user as any).adventures ?? [];
      const itemsPerPage = 9;
      const totalPages = Math.max(1, Math.ceil(adventures.length / itemsPerPage));

      embedToSend = createAdventureEmbed(adventures, page, itemsPerPage);

      // Create select menu and pagination buttons
      const selectMenu = createProfileViewSelect(PROFILE_VIEWS.ADVENTURE, targetUserId);
      const prevBtn = new ButtonBuilder()
        .setCustomId(`profilepage_adventures_${targetUserId}_${page - 1}`)
        .setLabel('⟨ Prev')
        .setStyle(ButtonStyle.Secondary)
        .setDisabled(page <= 1);
      const nextBtn = new ButtonBuilder()
        .setCustomId(`profilepage_adventures_${targetUserId}_${page + 1}`)
        .setLabel('Next ⟩')
        .setStyle(ButtonStyle.Primary)
        .setDisabled(page >= totalPages);

      actionRow = new ActionRowBuilder<ButtonBuilder>().addComponents(prevBtn, nextBtn);
    } else {
      await interaction.followUp({ content: '❌ Unknown page type.', flags: 64 });
      return;
    }

    try {
      if (interaction.message && interaction.message.edit) {
        await interaction.message.edit({ embeds: [embedToSend], components: [selectMenu, actionRow] });
      } else {
        await interaction.editReply({ embeds: [embedToSend], components: [selectMenu, actionRow] });
      }
    } catch (err) {
      try {
        await interaction.followUp({ embeds: [embedToSend], components: [selectMenu, actionRow], ephemeral: true });
      } catch (e) {
        logger.error('Failed to send profile page response:', e as Error);
      }
    }

  } catch (error) {
    logger.error('Profile page button handler error:', error as Error);
    try {
      await interaction.followUp({ content: '❌ Failed to load page.', flags: 64 });
    } catch (e) { /* ignore */ }
  }
}
