// Bot ready event handler
// Handles bot startup sequence and initialization

import { Client, REST, Routes } from 'discord.js';
import { logger } from '../utils/logger';
import { prisma } from '../database/client';
import { registerCommands } from '../utils/command-loader';
import { CONFIG } from '../utils/config';

export const name = 'clientReady';
export const once = true;

export async function execute(client: Client): Promise<void> {
  try {
  logger.info(`🤖 Nexium RPG Bot is online! Logged in as ${client.user?.tag}`);
    logger.info(`🌌 Serving ${client.guilds.cache.size} galaxies`);
    logger.info(`📊 Connected to database: ${prisma ? '✅' : '❌'}`);

    // Set bot activity
    client.user?.setActivity('Exploring the galaxy...', { type: 0 });

    // Register (or re-register) global application commands AFTER ready
    // Primary path uses client.application; fallback uses REST if needed
    try {
      await registerCommands(client);
    } catch (primaryError) {
      logger.warn('⚠️ Primary command registration failed, attempting REST fallback...', primaryError);
      try {
        const rest = new REST({ version: '10' }).setToken(CONFIG.DISCORD.TOKEN);
        const commands = Array.from(client.commands.values()).map(c => c.data.toJSON());
        const route = Routes.applicationCommands(CONFIG.DISCORD.CLIENT_ID);
        const result: any = await rest.put(route, { body: commands });
        logger.info(`✅ REST fallback registered ${Array.isArray(result) ? result.length : commands.length} global commands`);
      } catch (restError) {
        logger.error('❌ REST fallback command registration failed:', restError);
      }
    }

    logger.info('✅ Bot ready and operational (commands queued for global propagation)!');

  } catch (error) {
    logger.error('❌ Failed to initialize bot:', error);
    process.exit(1);
  }
}