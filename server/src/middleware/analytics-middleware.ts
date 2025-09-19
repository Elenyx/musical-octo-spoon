// Analytics middleware for Discord bot usage tracking
// Collects metrics on command usage, user engagement, and performance

import { ChatInputCommandInteraction, ButtonInteraction, SelectMenuInteraction, AutocompleteInteraction } from 'discord.js';
import { logger } from '../utils/logger';

export interface AnalyticsEvent {
  eventType: 'command' | 'button' | 'select' | 'autocomplete' | 'error';
  userId: string;
  guildId?: string;
  commandName?: string;
  action?: string;
  timestamp: Date;
  duration?: number;
  success: boolean;
  metadata?: Record<string, any>;
}

export interface AnalyticsStats {
  totalEvents: number;
  commandsExecuted: number;
  buttonsClicked: number;
  errorsOccurred: number;
  uniqueUsers: number;
  averageResponseTime: number;
  topCommands: Array<{ name: string; count: number }>;
}

/**
 * Analytics middleware class
 * Tracks and analyzes bot usage patterns
 */
export class AnalyticsMiddleware {
  private events: AnalyticsEvent[] = [];
  private maxEventsStored = 10000; // Keep last 10k events in memory
  private startTime: Date;

  constructor() {
    this.startTime = new Date();
  }

  /**
   * Track an interaction event
   */
  async trackEvent(
    interaction: ChatInputCommandInteraction | ButtonInteraction | SelectMenuInteraction | AutocompleteInteraction,
    eventType: AnalyticsEvent['eventType'],
    success: boolean = true,
    metadata: Record<string, any> = {},
    duration?: number
  ): Promise<void> {
    try {
      const event: AnalyticsEvent = {
        eventType,
        userId: interaction.user.id,
        timestamp: new Date(),
        success,
        metadata
      };

      if (interaction.guildId) {
        event.guildId = interaction.guildId;
      }

      if (duration !== undefined) {
        event.duration = duration;
      }

      // Extract command/action name
      if (interaction.isChatInputCommand()) {
        event.commandName = interaction.commandName;
      } else if (interaction.isButton() || interaction.isSelectMenu()) {
        const parts = interaction.customId.split(':');
        if (parts[0]) {
          event.action = parts[0];
        }
        if (parts[1]) {
          event.commandName = parts[1];
        }
      } else if (interaction.isAutocomplete()) {
        event.commandName = interaction.commandName;
        event.action = 'autocomplete';
      }

      // Store event
      this.events.push(event);

      // Maintain max events limit
      if (this.events.length > this.maxEventsStored) {
        this.events = this.events.slice(-this.maxEventsStored);
      }

      // Log significant events
      if (!success || eventType === 'error') {
        logger.warn('Analytics event tracked:', {
          type: eventType,
          user: event.userId,
          command: event.commandName,
          success,
          duration
        });
      }

    } catch (error) {
      logger.error('Failed to track analytics event:', error);
    }
  }

  /**
   * Track command execution with timing
   */
  async trackCommandExecution(
    interaction: ChatInputCommandInteraction,
    startTime: Date,
    success: boolean = true
  ): Promise<void> {
    const duration = Date.now() - startTime.getTime();
    await this.trackEvent(interaction, 'command', success, {}, duration);
  }

  /**
   * Track button interaction
   */
  async trackButtonInteraction(
    interaction: ButtonInteraction,
    success: boolean = true
  ): Promise<void> {
    await this.trackEvent(interaction, 'button', success);
  }

  /**
   * Track select menu interaction
   */
  async trackSelectInteraction(
    interaction: SelectMenuInteraction,
    success: boolean = true
  ): Promise<void> {
    await this.trackEvent(interaction, 'select', success);
  }

  /**
   * Track autocomplete interaction
   */
  async trackAutocompleteInteraction(
    interaction: AutocompleteInteraction,
    success: boolean = true
  ): Promise<void> {
    await this.trackEvent(interaction, 'autocomplete', success);
  }

  /**
   * Track error event
   */
  async trackError(
    interaction: ChatInputCommandInteraction | ButtonInteraction | SelectMenuInteraction | AutocompleteInteraction,
    error: Error,
    context?: string
  ): Promise<void> {
    await this.trackEvent(
      interaction,
      'error',
      false,
      {
        errorMessage: error.message,
        errorStack: error.stack,
        context
      }
    );
  }

  /**
   * Get analytics statistics
   */
  getStats(timeRangeHours: number = 24): AnalyticsStats {
    const cutoffTime = new Date(Date.now() - (timeRangeHours * 60 * 60 * 1000));

    const recentEvents = this.events.filter(event => event.timestamp >= cutoffTime);

    const commands = recentEvents.filter(e => e.eventType === 'command');
    const buttons = recentEvents.filter(e => e.eventType === 'button');
    const errors = recentEvents.filter(e => !e.success);

    // Calculate unique users
    const uniqueUsers = new Set(recentEvents.map(e => e.userId)).size;

    // Calculate average response time
    const commandDurations = commands
      .filter(c => c.duration !== undefined)
      .map(c => c.duration!);
    const averageResponseTime = commandDurations.length > 0
      ? commandDurations.reduce((a, b) => a + b, 0) / commandDurations.length
      : 0;

    // Get top commands
    const commandCounts = new Map<string, number>();
    commands.forEach(cmd => {
      const name = cmd.commandName || 'unknown';
      commandCounts.set(name, (commandCounts.get(name) || 0) + 1);
    });

    const topCommands = Array.from(commandCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .map(([name, count]) => ({ name, count }));

    return {
      totalEvents: recentEvents.length,
      commandsExecuted: commands.length,
      buttonsClicked: buttons.length,
      errorsOccurred: errors.length,
      uniqueUsers,
      averageResponseTime,
      topCommands
    };
  }

  /**
   * Get events for a specific user
   */
  getUserEvents(userId: string, limit: number = 50): AnalyticsEvent[] {
    return this.events
      .filter(event => event.userId === userId)
      .sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime())
      .slice(0, limit);
  }

  /**
   * Get events for a specific command
   */
  getCommandEvents(commandName: string, limit: number = 50): AnalyticsEvent[] {
    return this.events
      .filter(event => event.commandName === commandName)
      .sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime())
      .slice(0, limit);
  }

  /**
   * Export analytics data (for external analysis)
   */
  exportData(): AnalyticsEvent[] {
    return [...this.events];
  }

  /**
   * Clear old events (cleanup)
   */
  clearOldEvents(olderThanHours: number = 168): void { // 7 days default
    const cutoffTime = new Date(Date.now() - (olderThanHours * 60 * 60 * 1000));
    this.events = this.events.filter(event => event.timestamp >= cutoffTime);
    logger.info(`Cleared analytics events older than ${olderThanHours} hours`);
  }

  /**
   * Get uptime statistics
   */
  getUptimeStats() {
    const uptime = Date.now() - this.startTime.getTime();
    return {
      uptimeMs: uptime,
      uptimeHours: uptime / (1000 * 60 * 60),
      eventsTracked: this.events.length,
      startTime: this.startTime
    };
  }
}

// Singleton instance
export const analyticsMiddleware = new AnalyticsMiddleware();

// Convenience functions
export async function trackCommand(
  interaction: ChatInputCommandInteraction,
  startTime: Date,
  success: boolean = true
): Promise<void> {
  return analyticsMiddleware.trackCommandExecution(interaction, startTime, success);
}

export async function trackButton(
  interaction: ButtonInteraction,
  success: boolean = true
): Promise<void> {
  return analyticsMiddleware.trackButtonInteraction(interaction, success);
}

export async function trackError(
  interaction: ChatInputCommandInteraction | ButtonInteraction | SelectMenuInteraction | AutocompleteInteraction,
  error: Error,
  context?: string
): Promise<void> {
  return analyticsMiddleware.trackError(interaction, error, context);
}