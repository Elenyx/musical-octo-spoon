import { dailyResetScheduler } from './schedulers/daily-reset';
import { marketUpdateScheduler } from './schedulers/market-update';
import { shopRestockScheduler } from './schedulers/shop-restock';
import { energyRegenerationScheduler } from './schedulers/energy-regeneration';
import { tradeProcessor } from './processors/trade-processor';
import { craftProcessor } from './processors/craft-processor';
import { logger } from '../utils/logger';

/**
 * Initialize all background jobs and processors
 */
export async function initializeJobs(): Promise<void> {
  try {
    logger.info('🔄 Initializing background jobs...');

    // Start schedulers
    dailyResetScheduler.start();
    marketUpdateScheduler.start();
    shopRestockScheduler.start();
    energyRegenerationScheduler.start();

    // Processors are initialized automatically when instantiated
    // but we can log their initialization
    logger.info('💰 Trade processor ready');
    logger.info('🔨 Craft processor ready');

    logger.info('✅ All background jobs initialized successfully');
  } catch (error) {
    logger.error('❌ Failed to initialize background jobs:', error);
    throw error;
  }
}

/**
 * Stop all background jobs and processors
 */
export async function stopJobs(): Promise<void> {
  try {
    logger.info('🛑 Stopping background jobs...');

    // Stop schedulers
    dailyResetScheduler.stop();
    marketUpdateScheduler.stop();
    shopRestockScheduler.stop();
    energyRegenerationScheduler.stop();

    logger.info('✅ All background jobs stopped');
  } catch (error) {
    logger.error('❌ Error stopping background jobs:', error);
  }
}

// Export all job instances for external access
export {
  dailyResetScheduler,
  marketUpdateScheduler,
  shopRestockScheduler,
  tradeProcessor,
  craftProcessor,
};