import { logger } from '../../utils/logger';
import { GAME_CONSTANTS } from '../../utils/constants';
import { prisma } from '../../database/client';

/**
 * Hourly Energy Regeneration Scheduler
 * Handles continuous energy regeneration for all users based on ENERGY_REGEN_RATE
 */
export class EnergyRegenerationScheduler {
  private intervalId: NodeJS.Timeout | null = null;
  private readonly REGEN_INTERVAL = 3600000; // 1 hour in milliseconds

  constructor() {
    logger.info('⚡ Energy regeneration scheduler initialized');
  }

  /**
   * Start the energy regeneration scheduler
   */
  public start(): void {
    this.intervalId = setInterval(this.regenerateEnergy.bind(this), this.REGEN_INTERVAL);
    logger.info('⚡ Energy regeneration scheduler started - regenerating every hour');
  }

  /**
   * Stop the energy regeneration scheduler
   */
  public stop(): void {
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
    logger.info('⚡ Energy regeneration scheduler stopped');
  }

  /**
   * Regenerate energy for all users
   */
  private async regenerateEnergy(): Promise<void> {
    try {
      logger.info('⚡ Starting hourly energy regeneration...');

      const result = await prisma.$transaction(async (tx) => {
        // Update energy for all users, but don't exceed MAX_ENERGY
        const updateResult = await tx.user.updateMany({
          where: {
            energy: {
              lt: GAME_CONSTANTS.MAX_ENERGY, // Only update users below max energy
            },
          },
          data: {
            energy: {
              increment: GAME_CONSTANTS.ENERGY_REGEN_RATE,
            },
            lastActive: new Date(),
            lastEnergyRegen: new Date(), // Track regeneration timestamp
          },
        });

        // Cap energy at MAX_ENERGY for users who would exceed it
        await tx.user.updateMany({
          where: {
            energy: {
              gt: GAME_CONSTANTS.MAX_ENERGY,
            },
          },
          data: {
            energy: GAME_CONSTANTS.MAX_ENERGY,
          },
        });

        return updateResult;
      });

      logger.info(`⚡ Energy regenerated for ${result.count} users (+${GAME_CONSTANTS.ENERGY_REGEN_RATE} energy)`);

      // Also regenerate fuel for ships
      await this.regenerateFuel();

    } catch (error) {
      logger.error('❌ Error during energy regeneration:', error);
    }
  }

  /**
   * Regenerate fuel for all ships
   */
  private async regenerateFuel(): Promise<void> {
    try {
      await prisma.$transaction(async (tx) => {
        // Update fuel for all ships, but don't exceed MAX_FUEL
        await tx.ship.updateMany({
          where: {
            fuel: {
              lt: GAME_CONSTANTS.MAX_FUEL,
            },
          },
          data: {
            fuel: {
              increment: GAME_CONSTANTS.FUEL_REGEN_RATE,
            },
          },
        });

        // Cap fuel at MAX_FUEL for ships that would exceed it
        await tx.ship.updateMany({
          where: {
            fuel: {
              gt: GAME_CONSTANTS.MAX_FUEL,
            },
          },
          data: {
            fuel: GAME_CONSTANTS.MAX_FUEL,
          },
        });
      });

      logger.info(`⛽ Fuel regenerated for ships (+${GAME_CONSTANTS.FUEL_REGEN_RATE} fuel)`);
    } catch (error) {
      logger.error('❌ Error during fuel regeneration:', error);
    }
  }
}

// Export singleton instance
export const energyRegenerationScheduler = new EnergyRegenerationScheduler();