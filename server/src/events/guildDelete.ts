// Guild delete event handler
// Handles bot leaving a server/guild

import { Client, Guild as DiscordGuild } from 'discord.js';
import { logger } from '../utils/logger';
import { GuildRepositoryImpl } from '../database/repositories/guild-repository';
import { prisma } from '../database/client';

const guildRepository = new GuildRepositoryImpl(prisma);

export const name = 'guildDelete';
export const once = false;

export async function execute(client: Client, guild: DiscordGuild): Promise<void> {
  try {
    // Validate guild object and ID
    if (!guild || !guild.id) {
      logger.error('❌ Guild delete event received invalid guild object');
      return;
    }

    logger.info(`👋 Left guild: ${guild.name} (${guild.id})`);
    logger.info(`📊 Final member count: ${guild.memberCount}`);

    // Check if guild exists in database
    const existingGuild = await guildRepository.findById(guild.id);

    if (!existingGuild) {
      logger.warn(`⚠️  Guild ${guild.name} not found in database during deletion`);
      return;
    }

    // Update guild to reflect bot departure
    // Mark as inactive by setting member count to 0 and updating description
    await guildRepository.update(guild.id, {
      memberCount: 0,
      description: `[INACTIVE] ${existingGuild.description || ''} - Bot departed on ${new Date().toISOString()}`
    });

    // Remove all guild members (cascade delete will handle this via Prisma)
    // Note: This will be handled automatically by Prisma's onDelete: Cascade

    logger.info(`✅ Marked guild ${guild.name} as inactive`);

    // Log final statistics
    logger.info(`📈 Guild ${guild.name} final stats:`, {
      level: existingGuild.level,
      experience: existingGuild.experience,
      treasury: existingGuild.treasury,
      reputation: existingGuild.reputation,
      totalMembers: existingGuild.memberCount
    });

  } catch (error) {
    logger.error(`❌ Failed to handle guild delete for ${guild.name}:`, error);
  }
}