// Guild create event handler
// Handles bot joining a new server/guild

import { Client, Guild as DiscordGuild } from 'discord.js';
import { logger } from '../utils/logger';
import { GuildRepositoryImpl } from '../database/repositories/guild-repository';
import { UserRepositoryImpl } from '../database/repositories/user-repository';
import { prisma } from '../database/client';

const guildRepository = new GuildRepositoryImpl(prisma);
const userRepository = new UserRepositoryImpl(prisma);

export const name = 'guildCreate';
export const once = false;

export async function execute(client: Client, guild: DiscordGuild): Promise<void> {
  try {
    // Validate guild object and ID
    if (!guild || !guild.id) {
      logger.error('❌ Guild create event received invalid guild object');
      return;
    }

    logger.info(`🌟 Joined new guild: ${guild.name} (${guild.id})`);
    logger.info(`👥 Members: ${guild.memberCount}, Owner: ${guild.ownerId}`);

    // Check if guild already exists in database
    const existingGuild = await guildRepository.findById(guild.id);

    if (existingGuild) {
      logger.info(`ℹ️  Guild ${guild.name} already exists in database`);
      return;
    }

    // Ensure guild owner exists as a user
    const ownerId = guild.ownerId || 'unknown';
    let owner = await userRepository.findByDiscordId(ownerId);
    
    if (!owner) {
      // Create user record for guild owner
      owner = await userRepository.create({
        discordId: ownerId,
        username: 'Guild Owner', // We'll update this if we get more info
        credits: 1000,
        bank: 0,
        experience: 0,
        level: 1
      });
      logger.info(`👑 Created user record for guild owner: ${ownerId}`);
    }

    // Create new guild record
    const newGuild = await guildRepository.create({
      id: guild.id,
      name: guild.name,
      leaderId: owner.id, // Use the database user ID, not Discord ID
      memberCount: guild.memberCount,
      maxMembers: 50, // Default max members
      level: 1,
      experience: 0,
      treasury: 1000, // Starting treasury
      reputation: 0,
      description: `Welcome to ${guild.name} - A new galaxy in the Nexium universe!`,
      createdAt: new Date()
    });

    logger.info(`✅ Created guild record for ${guild.name} with ID: ${newGuild.id}`);

    // Send welcome message to system channel or first text channel
    await sendWelcomeMessage(guild);

  } catch (error) {
    logger.error(`❌ Failed to handle guild create for ${guild.name}:`, error);
  }
}

async function sendWelcomeMessage(guild: DiscordGuild): Promise<void> {
  try {
    // Try to find a suitable channel to send welcome message
  const systemChannel = guild.systemChannel;
    const generalChannel = guild.channels.cache.find(
      channel => channel.type === 0 && // TEXT channel
      (channel.name.includes('general') || channel.name.includes('welcome') || channel.name.includes('main'))
    );

    const targetChannel = systemChannel || generalChannel;

    if (targetChannel && targetChannel.type === 0) { // Ensure it's a text channel
      await targetChannel.send({
        content: `🚀 **Nexium RPG Bot has arrived!**\n\n` +
          `Welcome to the galaxy! I'm here to help you explore, trade, and build your space empire.\n\n` +
          `**Getting Started:**\n` +
          `• Use \`/explore\` to start your adventure\n` +
          `• Check \`/balance\` for your credits\n` +
          `• Visit the \`/market\` for trading\n\n` +
          `Type \`/help\` for more commands. Let's explore the universe together! 🌌`
      });

      logger.info(`📨 Sent welcome message to ${targetChannel.name} in ${guild.name}`);
    }
  } catch (error) {
    logger.warn(`⚠️  Could not send welcome message to ${guild.name}:`, error);
  }
}