// Interaction create event handler
// Handles slash commands, buttons, and select menu interactions

import { Client, Interaction, Collection } from 'discord.js';
import { logger } from '../utils/logger';
import { handleButtonInteraction, handleSelectMenuInteraction } from '../utils/interaction-handler';

export const name = 'interactionCreate';
export const once = false;

export async function execute(client: Client, interaction: Interaction): Promise<void> {
  try {
    if (interaction.isChatInputCommand()) {
      await handleSlashCommand(client, interaction);
    } else if (interaction.isButton()) {
      await handleButtonInteraction(interaction);
    } else if (interaction.isSelectMenu()) {
      await handleSelectMenuInteraction(interaction);
    } else if (interaction.isAutocomplete()) {
      await handleAutocomplete(interaction);
    }

  } catch (error) {
    logger.error('Interaction error:', error);

    // Safely handle error response for command interactions
    try {
      if (interaction.isChatInputCommand()) {
        const commandInteraction = interaction as any;

        if (!commandInteraction.replied && !commandInteraction.deferred) {
          await commandInteraction.reply({
            content: '❌ Something went wrong while processing your request.',
            flags: 64 // ephemeral
          });
        } else if (commandInteraction.deferred && !commandInteraction.replied) {
            const { safeEditReply } = await import('../utils/interaction-helpers');
            await safeEditReply(commandInteraction as any, { content: 'Command execution failed. Please try again later.' });
        }
      } else if (interaction.isButton()) {
        const buttonInteraction = interaction as any;
        if (!buttonInteraction.replied && !buttonInteraction.deferred) {
          await buttonInteraction.reply({
            content: '❌ Something went wrong while processing your request.',
            flags: 64 // ephemeral
          });
        } else if (buttonInteraction.deferred && !buttonInteraction.replied) {
            const { safeEditReply: safeEditReply2 } = await import('../utils/interaction-helpers');
            await safeEditReply2(buttonInteraction as any, { content: 'Button handling failed. Please try again later.' });
        }
      }
    } catch (replyError: any) {
      // Silently ignore reply errors for expired/unknown interactions
      if (replyError.code !== 10062 && replyError.code !== 40060) {
        logger.error('Failed to send error response:', replyError);
      }
    }
  }
}

async function handleSlashCommand(client: Client, interaction: any): Promise<void> {
  const command = client.commands.get(interaction.commandName);

  if (!command) {
    logger.warn(`Unknown command: ${interaction.commandName}`);
    try {
      await interaction.reply({
        content: '❌ Unknown command.',
        flags: 64 // ephemeral
      });
    } catch (error) {
      logger.error('Failed to reply to unknown command:', error);
    }
    return;
  }

  // Check cooldowns
  const { cooldowns } = client;
  if (!cooldowns.has(command.data.name)) {
    cooldowns.set(command.data.name, new Collection());
  }

  const now = Date.now();
  const timestamps = cooldowns.get(command.data.name);
  const cooldownAmount = (command.cooldown || 3) * 1000;

  if (timestamps && timestamps.has(interaction.user.id)) {
    const expirationTime = (timestamps.get(interaction.user.id) || 0) + cooldownAmount;

    if (now < expirationTime) {
      const timeLeft = (expirationTime - now) / 1000;
      try {
        await interaction.reply({
          content: `Please wait ${timeLeft.toFixed(1)} more second(s) before reusing the \`${command.data.name}\` command.`,
          flags: 64 // ephemeral
        });
      } catch (error) {
        logger.error('Failed to send cooldown message:', error);
      }
      return;
    }
  }

  if (timestamps) {
    timestamps.set(interaction.user.id, now);
    setTimeout(() => timestamps.delete(interaction.user.id), cooldownAmount);
  }

  // Execute command
  try {
    await command.execute(interaction);
  } catch (error) {
    logger.error(`Command execution error for ${command.data.name}:`, error);
    // Error handling is now done in the main execute function
  }
}

async function handleAutocomplete(interaction: any): Promise<void> {
  const command = interaction.client.commands.get(interaction.commandName);

  if (!command) {
    logger.warn(`Unknown command for autocomplete: ${interaction.commandName}`);
    return;
  }

  try {
    if (command.autocomplete) {
      await command.autocomplete(interaction);
    }
  } catch (error) {
    logger.error('Autocomplete error:', error);
  }
}