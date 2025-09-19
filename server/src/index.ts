import { Client, GatewayIntentBits, Collection } from 'discord.js';
import { config } from 'dotenv';
import { CONFIG } from './utils/config';
import { logger } from './utils/logger';
import { validateConfig } from './utils/config';
import { loadCommands } from './utils/command-loader';
import { loadEvents } from './utils/event-loader';

// Load environment variables
config({ path: './.env' });

// Validate configuration before starting
validateConfig();

// Extend Client to include our custom properties
declare module 'discord.js' {
  interface Client {
    commands: Collection<string, any>;
    cooldowns: Collection<string, Collection<string, number>>;
  }
}

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.GuildMembers,
  ],
});

// Collections for commands and events
client.commands = new Collection();
client.cooldowns = new Collection();

// Initialize bot
async function initializeBot() {
  try {
    // Load and register commands and events
  await loadCommands(client);
  await loadEvents(client);
  // Command registration handled in ready event now

    logger.info('✅ Bot initialization complete');
  } catch (error) {
    logger.error('❌ Failed to initialize bot:', error);
    process.exit(1);
  }
}

// Global error handlers
process.on('unhandledRejection', (error) => {
  logger.error('Unhandled promise rejection:', error);
});

process.on('uncaughtException', (error) => {
  logger.error('Uncaught exception:', error);
  process.exit(1);
});

// Graceful shutdown
process.on('SIGINT', () => {
  logger.info('Received SIGINT, shutting down gracefully...');
  client.destroy();
  process.exit(0);
});

process.on('SIGTERM', () => {
  logger.info('Received SIGTERM, shutting down gracefully...');
  client.destroy();
  process.exit(0);
});

// Initialize and login
initializeBot().then(() => {
  client.login(CONFIG.DISCORD.TOKEN).catch((error) => {
    logger.error('Failed to login to Discord:', error);
    process.exit(1);
  });
});