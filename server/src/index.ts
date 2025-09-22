import { Client, GatewayIntentBits, Collection } from 'discord.js';
import { config } from 'dotenv';
// import { CONFIG } from './utils/config';
// import { logger } from './utils/logger';
// import { validateConfig } from './utils/config';
import { loadCommands } from './utils/command-loader';
import { loadEvents } from './utils/event-loader';
import { initializeJobs } from './jobs';

// Load environment variables
config({ path: './.env' });

// Validate configuration before starting
// validateConfig();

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
    console.log('Loading commands and events...');
    await loadCommands(client);
    await loadEvents(client);
    console.log('Commands and events loaded');

    // Initialize background jobs
    await initializeJobs();
  // Command registration handled in ready event now

    console.log('✅ Bot initialization complete');
  } catch (error) {
    console.error('❌ Failed to initialize bot:', error);
    process.exit(1);
  }
}

// Global error handlers
process.on('unhandledRejection', (error) => {
  console.error('Unhandled promise rejection:', error);
});

process.on('uncaughtException', (error) => {
  console.error('Uncaught exception:', error);
  process.exit(1);
});

// Graceful shutdown
process.on('SIGINT', () => {
  console.log('Received SIGINT, shutting down gracefully...');
  client.destroy();
  process.exit(0);
});

process.on('SIGTERM', () => {
  console.log('Received SIGTERM, shutting down gracefully...');
  client.destroy();
  process.exit(0);
});

// Initialize and login
console.log('Starting bot initialization...');
initializeBot().then(() => {
  console.log('🚀 Bot initialization complete - connecting to Discord...');

  // Login to Discord
  client.login(process.env.DISCORD_TOKEN).then(() => {
    console.log('✅ Bot connected to Discord successfully!');
  }).catch((error) => {
    console.error('❌ Failed to connect to Discord:', error);
    process.exit(1);
  });
}).catch((error) => {
  console.error('Failed to initialize bot:', error);
  process.exit(1);
});