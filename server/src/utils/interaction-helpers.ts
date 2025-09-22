import { ChatInputCommandInteraction, BaseInteraction, InteractionReplyOptions } from 'discord.js';
import { logger } from './logger';

/**
 * Safely defer a reply; ignores known Discord errors for expired/unknown interactions
 */
export async function safeDeferReply(interaction: ChatInputCommandInteraction): Promise<void> {
  try {
    if (!interaction.deferred && !interaction.replied) {
      await interaction.deferReply();
    }
  } catch (error: any) {
    // Known error codes where the interaction is no longer valid
    if (error && (error.code === 10062 || error.code === 40060)) {
      logger.warn('Attempted to defer an expired or unknown interaction');
      return;
    }
    throw error;
  }
}

/**
 * Safely edit a reply. If the interaction hasn't been deferred/replied, attempt a reply instead.
 * This helper centralizes handling of expired interaction errors and reduces "InteractionNotReplied" and "Unknown interaction" errors.
 */
export async function safeEditReply(interaction: BaseInteraction, options: string | InteractionReplyOptions): Promise<void> {
  try {
    // If interaction supports editReply and has been deferred/replied, use editReply
    // Otherwise fall back to reply
    // Some interaction types (buttons, etc.) have the same methods
    const hasEdit = typeof (interaction as any).editReply === 'function';
    const hasReply = typeof (interaction as any).reply === 'function';

    const deferredOrReplied = (interaction as any).deferred || (interaction as any).replied;

    if (hasEdit && deferredOrReplied) {
      await (interaction as any).editReply(options);
      return;
    }

    if (hasReply) {
      // If not deferred/replied, do a normal reply.
      // Tests and some legacy callers expect the old `flags: 64` shape instead of `ephemeral: true`.
      const replyOptions: any = typeof options === 'string' ? { content: options } : { ...(options as any) };

      if (replyOptions.ephemeral === true) {
        // Convert to flags for backward compatibility with tests and older code paths
        delete replyOptions.ephemeral;
        replyOptions.flags = typeof replyOptions.flags === 'number' ? replyOptions.flags : 64;
      }

      await (interaction as any).reply(replyOptions);
      return;
    }

    // If neither method exists, log and ignore
    logger.warn('safeEditReply: interaction does not support reply/editReply');
  } catch (error: any) {
    if (error && (error.code === 10062 || error.code === 40060)) {
      logger.warn('Attempted to edit/reply to an expired or unknown interaction');
      return;
    }
    throw error;
  }
}
