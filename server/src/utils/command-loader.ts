// Command loader utility
// Dynamically loads and registers all slash commands

import { Client } from 'discord.js';
import { readdirSync } from 'fs';
import { join } from 'path';
import { logger } from './logger';

export interface Command {
  data: any; // SlashCommandBuilder
  execute: (interaction: any) => Promise<void>;
  cooldown?: number;
}

/**
 * Load all commands from the commands directory
 */
export async function loadCommands(client: Client): Promise<void> {
  const commandsPath = join(__dirname, '..', 'commands');
  const commandFolders = readdirSync(commandsPath, { withFileTypes: true })
    .filter(dirent => dirent.isDirectory())
    .map(dirent => dirent.name);

  for (const folder of commandFolders) {
    const folderPath = join(commandsPath, folder);
    const commandFiles = readdirSync(folderPath)
      .filter(file => file.endsWith('.ts') || file.endsWith('.js'));

    for (const file of commandFiles) {
      const filePath = join(folderPath, file);
      try {
        const commandModule = await import(filePath);
        const command: Command = commandModule.default || commandModule;

        if (command.data && typeof command.execute === 'function') {
          client.commands.set(command.data.name, command);
          logger.info(`✅ Loaded command: ${command.data.name}`);
        } else {
          logger.warn(`⚠️  Command file ${file} is missing required "data" or "execute" property`);
        }
      } catch (error) {
        logger.error(`❌ Failed to load command ${file}:`, error);
      }
    }
  }

  logger.info(`🚀 Loaded ${client.commands.size} commands total`);
}

/**
 * Register commands with Discord (for guild or globally)
 */
export async function registerCommands(client: Client): Promise<void> {
  const commands = Array.from(client.commands.values()).map(cmd => cmd.data.toJSON());
  try {
    await client.application?.commands.set(commands);
    logger.info(`✅ Registered ${commands.length} commands globally`);
  } catch (error) {
    logger.error('❌ Failed to register global commands:', error);
  }
}