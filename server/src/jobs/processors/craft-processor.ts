import { logger } from '../../utils/logger';
import { GAME_CONSTANTS } from '../../utils/constants';
import { prisma } from '../../database/client';

/**
 * Craft Processor
 * Handles asynchronous item crafting and creation
 */
export class CraftProcessor {
  private craftingQueue: CraftJob[] = [];
  private isProcessing = false;
  private readonly MAX_CONCURRENT_CRAFTS = 3;

  constructor() {
    logger.info('🔨 Craft processor initialized');
  }

  /**
   * Queue a crafting job
   */
  public async queueCraft(craftRequest: CraftRequest): Promise<string> {
    const jobId = `craft_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

    // Calculate crafting time and success rate
    const craftConfig = this.getCraftingConfig(craftRequest.recipeId);
    const craftingTime = craftConfig.baseTime * craftRequest.quantity;
    const successRate = GAME_CONSTANTS.CRAFTING_SUCCESS_BASE_RATE; // Simplified for now

    const craftJob: CraftJob = {
      ...craftRequest,
      id: jobId,
      status: 'queued',
      craftingTime,
      successRate,
      queuedAt: new Date(),
      estimatedCompletion: new Date(Date.now() + craftingTime),
    };

    this.craftingQueue.push(craftJob);

    logger.info(`🔨 Queued craft job ${jobId} for ${craftRequest.quantity}x ${craftRequest.recipeId}`);

    // Start processing if not already running
    if (!this.isProcessing) {
      this.processQueue();
    }

    return jobId;
  }

  /**
   * Process the crafting queue
   */
  private async processQueue(): Promise<void> {
    if (this.isProcessing || this.craftingQueue.length === 0) {
      return;
    }

    this.isProcessing = true;

    try {
      // Process crafts in batches
      while (this.craftingQueue.length > 0) {
        const now = Date.now();
        const readyJobs = this.craftingQueue.filter(job =>
          job.status === 'queued' && job.estimatedCompletion.getTime() <= now
        );

        if (readyJobs.length === 0) {
          // Wait for the next job to be ready
          const nextJob = this.craftingQueue
            .filter(job => job.status === 'queued')
            .sort((a, b) => a.estimatedCompletion.getTime() - b.estimatedCompletion.getTime())[0];

          if (nextJob) {
            const waitTime = nextJob.estimatedCompletion.getTime() - now;
            await this.delay(Math.min(waitTime, 30000)); // Wait up to 30 seconds
            continue;
          } else {
            break; // No more queued jobs
          }
        }

        // Process ready jobs in batches
        const batch = readyJobs.splice(0, this.MAX_CONCURRENT_CRAFTS);

        await Promise.allSettled(
          batch.map(job => this.processCraftJob(job))
        );

        // Remove processed jobs from queue
        this.craftingQueue = this.craftingQueue.filter(job =>
          !batch.some(processed => processed.id === job.id)
        );

        // Small delay between batches
        await this.delay(100);
      }
    } finally {
      this.isProcessing = false;
    }
  }

  /**
   * Process a single crafting job
   */
  private async processCraftJob(job: CraftJob): Promise<void> {
    try {
      logger.debug(`🔨 Processing craft job ${job.id}`);

      // Update job status
      job.status = 'crafting';
      job.startedAt = new Date();

      await prisma.$transaction(async (tx) => {
        // Validate crafting requirements
        const validation = await this.validateCraftingRequirements(tx, job);
        if (!validation.valid) {
          throw new Error(`Crafting validation failed: ${validation.reason}`);
        }

        // Consume materials
        await this.consumeMaterials(tx, job);

        // Attempt crafting
        const craftResult = await this.attemptCrafting(tx, job);

        if (craftResult.success) {
          // Add crafted items to inventory
          await this.addCraftedItems(tx, job, craftResult);

          job.status = 'completed';
          job.completedAt = new Date();
          job.results = craftResult.items;

          logger.info(`✅ Craft job ${job.id} completed: ${craftResult.items.length} items created`);
        } else {
          // Crafting failed - could return partial materials
          job.status = 'failed';
          job.completedAt = new Date();
          job.error = 'Crafting failed';

          // Return some materials on failure (configurable)
          await this.returnMaterialsOnFailure(tx, job);

          logger.warn(`❌ Craft job ${job.id} failed`);
        }

        // Log the crafting attempt
        await this.logCraftingAttempt(tx, job, craftResult);
      });

    } catch (error) {
      job.status = 'failed';
      job.error = error instanceof Error ? error.message : 'Unknown error';
      job.completedAt = new Date();

      logger.error(`❌ Craft job ${job.id} failed:`, error);
    }
  }

  /**
   * Validate crafting requirements
   */
  private async validateCraftingRequirements(tx: any, job: CraftJob): Promise<ValidationResult> {
    const config = this.getCraftingConfig(job.recipeId);

    // Check if user has required materials
    for (const material of config.materials) {
      const userMaterial = await tx.inventoryItem.findFirst({
        where: {
          userId: job.userId,
          itemId: material.itemId,
          quantity: { gte: material.quantity * job.quantity },
        },
      });

      if (!userMaterial) {
        return {
          valid: false,
          reason: `Insufficient ${material.itemId}. Required: ${material.quantity * job.quantity}, Available: ${userMaterial?.quantity || 0}`
        };
      }
    }

    // Check if user has sufficient energy
    const user = await tx.user.findUnique({
      where: { id: job.userId },
      select: { energy: true },
    });

    if (!user || user.energy < config.energyCost * job.quantity) {
      return {
        valid: false,
        reason: `Insufficient energy. Required: ${config.energyCost * job.quantity}, Available: ${user.energy}`
      };
    }

    return { valid: true };
  }

  /**
   * Consume crafting materials
   */
  private async consumeMaterials(tx: any, job: CraftJob): Promise<void> {
    const config = this.getCraftingConfig(job.recipeId);

    for (const material of config.materials) {
      await tx.inventoryItem.updateMany({
        where: {
          userId: job.userId,
          itemId: material.itemId,
        },
        data: {
          quantity: {
            decrement: material.quantity * job.quantity,
          },
        },
      });
    }

    // Consume energy
    await tx.user.update({
      where: { id: job.userId },
      data: {
        energy: {
          decrement: config.energyCost * job.quantity,
        },
      },
    });

    // Clean up empty inventory items
    await tx.inventoryItem.deleteMany({
      where: {
        userId: job.userId,
        quantity: { lte: 0 },
      },
    });
  }

  /**
   * Attempt the crafting process
   */
  private async attemptCrafting(tx: any, job: CraftJob): Promise<CraftResult> {
    const config = this.getCraftingConfig(job.recipeId);
    const results: CraftedItem[] = [];

    for (let i = 0; i < job.quantity; i++) {
      // Roll for success
      const roll = Math.random();
      if (roll <= job.successRate) {
        // Success - create item
        const quality = this.determineItemQuality(job.successRate, config);
        const item: CraftedItem = {
          itemId: config.output.itemId,
          name: config.output.name,
          type: config.output.type,
          quality,
          quantity: config.output.quantity,
        };
        results.push(item);
      }
      // On failure, item is not created
    }

    return {
      success: results.length > 0,
      items: results,
    };
  }

  /**
   * Add crafted items to user inventory
   */
  private async addCraftedItems(tx: any, job: CraftJob, result: CraftResult): Promise<void> {
    for (const item of result.items) {
      // Check if user already has this item
      const existingItem = await tx.inventoryItem.findFirst({
        where: {
          userId: job.userId,
          itemId: item.itemId,
          quality: item.quality,
        },
      });

      if (existingItem) {
        // Update quantity
        await tx.inventoryItem.update({
          where: { id: existingItem.id },
          data: {
            quantity: {
              increment: item.quantity,
            },
          },
        });
      } else {
        // Create new item
        await tx.inventoryItem.create({
          data: {
            userId: job.userId,
            itemId: item.itemId,
            name: item.name,
            type: item.type,
            quality: item.quality,
            quantity: item.quantity,
            acquiredAt: new Date(),
            metadata: {
              crafted: true,
              recipeId: job.recipeId,
              craftedAt: new Date(),
            },
          },
        });
      }
    }
  }

  /**
   * Return materials on crafting failure (partial refund)
   */
  private async returnMaterialsOnFailure(tx: any, job: CraftJob): Promise<void> {
    const config = this.getCraftingConfig(job.recipeId);
    const refundRate = 0.5; // Return 50% of materials on failure

    for (const material of config.materials) {
      const returnQuantity = Math.floor(material.quantity * job.quantity * refundRate);

      if (returnQuantity > 0) {
        const existingItem = await tx.inventoryItem.findFirst({
          where: {
            userId: job.userId,
            itemId: material.itemId,
          },
        });

        if (existingItem) {
          await tx.inventoryItem.update({
            where: { id: existingItem.id },
            data: {
              quantity: {
                increment: returnQuantity,
              },
            },
          });
        } else {
          await tx.inventoryItem.create({
            data: {
              userId: job.userId,
              itemId: material.itemId,
              name: material.name || material.itemId,
              type: 'RESOURCE', // Assume resource type for materials
              quantity: returnQuantity,
              acquiredAt: new Date(),
            },
          });
        }
      }
    }
  }

  /**
   * Log the crafting attempt
   */
  private async logCraftingAttempt(tx: any, job: CraftJob, result: CraftResult): Promise<void> {
    await tx.activityLog.create({
      data: {
        userId: job.userId,
        type: 'CRAFTING',
        description: `Crafted ${result.items.length}/${job.quantity} ${job.recipeId}`,
        metadata: {
          jobId: job.id,
          recipeId: job.recipeId,
          quantity: job.quantity,
          successRate: job.successRate,
          itemsCreated: result.items.length,
          materialsConsumed: this.getCraftingConfig(job.recipeId).materials,
        },
      },
    });
  }

  /**
   * Get crafting configuration for a recipe
   */
  private getCraftingConfig(recipeId: string): CraftingConfig {
    // This would be loaded from a configuration file or database
    const recipes: Record<string, CraftingConfig> = {
      'basic_repair_kit': {
        recipeId: 'basic_repair_kit',
        baseTime: GAME_CONSTANTS.BASE_CRAFTING_TIME,
        energyCost: GAME_CONSTANTS.ENERGY_COSTS.CRAFT,
        materials: [
          { itemId: 'metal_scrap', quantity: 2, name: 'Metal Scrap' },
          { itemId: 'circuit_board', quantity: 1, name: 'Circuit Board' },
        ],
        output: {
          itemId: 'repair_kit',
          name: 'Repair Kit',
          type: 'CONSUMABLE',
          quantity: 1,
        },
        qualityModifiers: {
          COMMON: 1.0,
          UNCOMMON: 1.2,
          RARE: 1.5,
        },
      },
      'laser_blaster': {
        recipeId: 'laser_blaster',
        baseTime: GAME_CONSTANTS.BASE_CRAFTING_TIME * 2,
        energyCost: GAME_CONSTANTS.ENERGY_COSTS.CRAFT * 2,
        materials: [
          { itemId: 'energy_cell', quantity: 3, name: 'Energy Cell' },
          { itemId: 'laser_focus', quantity: 1, name: 'Laser Focus' },
          { itemId: 'metal_alloy', quantity: 2, name: 'Metal Alloy' },
        ],
        output: {
          itemId: 'laser_blaster',
          name: 'Laser Blaster',
          type: 'WEAPON',
          quantity: 1,
        },
        qualityModifiers: {
          COMMON: 1.0,
          UNCOMMON: 1.3,
          RARE: 1.8,
          EPIC: 2.5,
        },
      },
    };

    return recipes[recipeId] || recipes['basic_repair_kit']!;
  }

  /**
   * Calculate success rate for crafting
   */
  private calculateSuccessRate(job: CraftJob, config: CraftingConfig): number {
    let baseRate = GAME_CONSTANTS.CRAFTING_SUCCESS_BASE_RATE;

    // Apply user skill modifiers (simplified)
    // This could be based on user level, crafting skill, etc.

    // Apply material quality bonuses
    // This would check the quality of input materials

    return Math.min(baseRate, 0.95); // Cap at 95%
  }

  /**
   * Determine item quality based on success rate and modifiers
   */
  private determineItemQuality(successRate: number, config: CraftingConfig): string {
    // Higher success rates can produce better quality items
    const qualityRoll = Math.random() * successRate;

    if (qualityRoll > 0.8 && config.qualityModifiers.EPIC) {
      return 'EPIC';
    } else if (qualityRoll > 0.6 && config.qualityModifiers.RARE) {
      return 'RARE';
    } else if (qualityRoll > 0.3 && config.qualityModifiers.UNCOMMON) {
      return 'UNCOMMON';
    }

    return 'COMMON';
  }

  /**
   * Get craft job status
   */
  public getCraftStatus(jobId: string): CraftStatus | null {
    const job = this.craftingQueue.find(j => j.id === jobId);
    if (!job) return null;

    const status: CraftStatus = {
      id: job.id,
      status: job.status,
      recipeId: job.recipeId,
      quantity: job.quantity,
      queuedAt: job.queuedAt,
      estimatedCompletion: job.estimatedCompletion,
    };

    if (job.startedAt) status.startedAt = job.startedAt;
    if (job.completedAt) status.completedAt = job.completedAt;
    if (job.results) status.results = job.results;
    if (job.error) status.error = job.error;

    return status;
  }

  /**
   * Small delay utility
   */
  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

/**
 * Craft request interface
 */
export interface CraftRequest {
  userId: string;
  recipeId: string;
  quantity: number;
}

/**
 * Craft job interface
 */
interface CraftJob extends CraftRequest {
  id: string;
  status: 'queued' | 'crafting' | 'completed' | 'failed';
  craftingTime: number;
  successRate: number;
  queuedAt: Date;
  estimatedCompletion: Date;
  startedAt?: Date;
  completedAt?: Date;
  results?: CraftedItem[];
  error?: string;
}

/**
 * Craft result interface
 */
interface CraftResult {
  success: boolean;
  items: CraftedItem[];
}

/**
 * Crafted item interface
 */
interface CraftedItem {
  itemId: string;
  name: string;
  type: string;
  quality: string;
  quantity: number;
}

/**
 * Crafting configuration interface
 */
interface CraftingConfig {
  recipeId: string;
  baseTime: number;
  energyCost: number;
  materials: Array<{
    itemId: string;
    quantity: number;
    name?: string;
  }>;
  output: {
    itemId: string;
    name: string;
    type: string;
    quantity: number;
  };
  qualityModifiers: Record<string, number>;
}

/**
 * Validation result interface
 */
interface ValidationResult {
  valid: boolean;
  reason?: string;
}

/**
 * Craft status interface
 */
export interface CraftStatus {
  id: string;
  status: string;
  recipeId: string;
  quantity: number;
  queuedAt: Date;
  estimatedCompletion: Date;
  startedAt?: Date;
  completedAt?: Date;
  results?: CraftedItem[];
  error?: string;
}

// Export singleton instance
export const craftProcessor = new CraftProcessor();