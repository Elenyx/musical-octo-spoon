// Event loader utility
// Dynamically loads and registers all Discord events

import { Client } from 'discord.js';
import { readdirSync } from 'fs';
import { join } from 'path';
import { logger } from './logger';

export interface Event {
  name: string;
  once?: boolean;
  execute: (...args: any[]) => Promise<void>;
}

/**
 * Load all events from the events directory
 */
export async function loadEvents(client: Client): Promise<void> {
  const eventsPath = join(__dirname, '..', 'events');
  const eventFiles = readdirSync(eventsPath)
    .filter(file => file.endsWith('.ts') || file.endsWith('.js'));

  for (const file of eventFiles) {
    const filePath = join(eventsPath, file);
    try {
      const eventModule = await import(filePath);
      const event: Event = eventModule;

      if (event.name && typeof event.execute === 'function') {
        if (event.once) {
          client.once(event.name, (...args) => event.execute(client, ...args));
        } else {
          client.on(event.name, (...args) => event.execute(client, ...args));
        }

        logger.info(`✅ Loaded event: ${event.name}`);
      } else {
        logger.warn(`⚠️  Event file ${file} is missing required "name" or "execute" property`);
      }
    } catch (error) {
      logger.error(`❌ Failed to load event ${file}:`, error);
    }
  }

  logger.info(`🚀 Loaded ${eventFiles.length} events total`);
}