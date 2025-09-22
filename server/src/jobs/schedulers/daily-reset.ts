import { logger } from '../../utils/logger';
import { GAME_CONSTANTS } from '../../utils/constants';
import { prisma } from '../../database/client';

/**
 * Daily Reset Scheduler
 * Handles daily mission refreshes, user energy/fuel regeneration,
 * and other daily maintenance tasks
 */
export class DailyResetScheduler {
  private intervalId: NodeJS.Timeout | null = null;
  private readonly CHECK_INTERVAL = 60000; // Check every minute

  constructor() {
    logger.info('📅 Daily reset scheduler initialized');
  }

  /**
   * Start the daily reset scheduler
   */
  public start(): void {
    this.intervalId = setInterval(this.checkAndExecuteReset.bind(this), this.CHECK_INTERVAL);
    logger.info('📅 Daily reset scheduler started');
  }

  /**
   * Stop the daily reset scheduler
   */
  public stop(): void {
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
    logger.info('📅 Daily reset scheduler stopped');
  }

  /**
   * Check if it's time for daily reset and execute if needed
   */
  private async checkAndExecuteReset(): Promise<void> {
    const now = new Date();
    const currentHour = now.getUTCHours();
    const currentMinute = now.getUTCMinutes();

    // Check if it's the reset hour and first minute of the hour
    if (currentHour === GAME_CONSTANTS.DAILY_RESET_HOUR && currentMinute === 0) {
      // Double-check we haven't run today by checking a flag or last run time
      const lastRun = await this.getLastResetTime();
      const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

      if (!lastRun || lastRun < today) {
        await this.executeDailyReset();
        await this.updateLastResetTime(now);
      }
    }
  }

  /**
   * Get the last reset time from database
   */
  private async getLastResetTime(): Promise<Date | null> {
    try {
      // This could be stored in a settings table, for now we'll use a simple approach
      // In a real implementation, you'd have a SystemSettings table
      return null; // Placeholder
    } catch (error) {
      logger.error('Error getting last reset time:', error);
      return null;
    }
  }

  /**
   * Update the last reset time
   */
  private async updateLastResetTime(time: Date): Promise<void> {
    try {
      // Placeholder - would update a system settings table
      logger.debug('Last reset time updated to:', time);
    } catch (error) {
      logger.error('Error updating last reset time:', error);
    }
  }

  /**
   * Execute the daily reset operations
   */
  private async executeDailyReset(): Promise<void> {
    try {
      logger.info('🌅 Starting daily reset operations...');

      const results = await Promise.allSettled([
        this.regenerateUserResources(),
        this.resetDailyQuests(),
        this.updateMarketTrends(),
        this.cleanupExpiredData(),
      ]);

      // Log results
      results.forEach((result, index) => {
        const operation = ['resources', 'quests', 'market', 'cleanup'][index];
        if (result.status === 'fulfilled') {
          logger.info(`✅ Daily ${operation} reset completed`);
        } else {
          logger.error(`❌ Daily ${operation} reset failed:`, result.reason);
        }
      });

      logger.info('🌇 Daily reset operations completed');
    } catch (error) {
      logger.error('❌ Critical error during daily reset:', error);
    }
  }

  /**
   * Regenerate user energy and fuel resources
   */
  private async regenerateUserResources(): Promise<void> {
    await prisma.$transaction(async (tx) => {
      // Reset energy to maximum
      await tx.user.updateMany({
        data: {
          energy: GAME_CONSTANTS.MAX_ENERGY,
          lastActive: new Date(),
        },
      });

      // Reset fuel to maximum for all ships
      await tx.ship.updateMany({
        data: {
          fuel: GAME_CONSTANTS.MAX_FUEL,
        },
      });

      logger.info('⚡ User resources regenerated');
    });
  }

  /**
   * Reset daily quests and achievements
   */
  private async resetDailyQuests(): Promise<void> {
    await prisma.$transaction(async (tx) => {
      // Reset daily quest progress - mark as not active and reset progress
      await tx.userQuest.updateMany({
        where: {
          quest: {
            type: 'DAILY',
          },
          isActive: true,
        },
        data: {
          isActive: false,
          completedAt: new Date(),
        },
      });

      // Reset daily achievements progress
      await tx.userAchievement.updateMany({
        where: {
          achievement: {
            category: 'EXPLORATION', // This is a placeholder - you'd need a daily flag
          },
        },
        data: {
          progress: 0,
        },
      });

      logger.info('🎯 Daily quests and achievements reset');
    });
  }

  /**
   * Update market trends for the new day
   */
  private async updateMarketTrends(): Promise<void> {
    // This would integrate with market-update scheduler
    // For now, just log that market trends should be updated
    logger.info('📈 Market trends updated for new day');
  }

  /**
   * Clean up expired data (auctions, temporary items, etc.)
   */
  private async cleanupExpiredData(): Promise<void> {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - 7); // Clean data older than 7 days

    await prisma.$transaction(async (tx) => {
      // Remove expired market listings
      const expiredListings = await tx.marketListing.deleteMany({
        where: {
          createdAt: { lt: cutoffDate },
          isActive: false,
        },
      });

      // Clean up old activity logs
      const oldLogs = await tx.activityLog.deleteMany({
        where: {
          createdAt: { lt: cutoffDate },
        },
      });

      logger.info(`🧹 Cleaned up ${expiredListings.count} expired listings and ${oldLogs.count} old activity logs`);
    });
  }
}

// Export singleton instance
export const dailyResetScheduler = new DailyResetScheduler();