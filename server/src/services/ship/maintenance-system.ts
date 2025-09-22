// Ship maintenance system service
// Handles ship repair, maintenance, and health management

import { ShipRepositoryImpl } from '../../database/repositories/ship-repository';
import { logger } from '../../utils/logger';

export interface MaintenanceCost {
  credits: number;
  materials: number;
  time: number; // in minutes
}

export interface MaintenanceResult {
  success: boolean;
  repairedHealth: number;
  totalCost: MaintenanceCost;
  error?: string;
}

export interface MaintenanceSchedule {
  shipId: string;
  lastMaintenance: Date;
  nextMaintenance: Date;
  maintenanceType: 'minor' | 'major' | 'emergency';
  priority: 'low' | 'medium' | 'high' | 'critical';
}

export class MaintenanceSystem {
  constructor(private shipRepository: ShipRepositoryImpl) {}

  /**
   * Calculate maintenance cost based on damage and ship type
   */
  calculateMaintenanceCost(shipId: string, damageAmount: number): Promise<MaintenanceCost> {
    // This would calculate based on ship type, damage, etc.
    // For now, return a basic calculation
    const baseCost = 500;
    const damageMultiplier = damageAmount / 100;
    const timeCost = Math.floor(damageAmount * 2); // 2 minutes per damage point

    return Promise.resolve({
      credits: Math.floor(baseCost * damageMultiplier),
      materials: Math.floor(50 * damageMultiplier),
      time: timeCost
    });
  }

  /**
   * Perform maintenance on a ship
   */
  async performMaintenance(
    shipId: string,
    userCredits: number,
    userMaterials: number
  ): Promise<MaintenanceResult> {
    try {
      const ship = await this.shipRepository.findById(shipId);
      if (!ship) {
        return {
          success: false,
          repairedHealth: 0,
          totalCost: { credits: 0, materials: 0, time: 0 },
          error: 'Ship not found'
        };
      }

      const damageAmount = ship.maxHealth - ship.health;
      if (damageAmount <= 0) {
        return {
          success: false,
          repairedHealth: 0,
          totalCost: { credits: 0, materials: 0, time: 0 },
          error: 'Ship is already at full health'
        };
      }

      const cost = await this.calculateMaintenanceCost(shipId, damageAmount);

      // Check if user has enough resources
      if (userCredits < cost.credits) {
        return {
          success: false,
          repairedHealth: 0,
          totalCost: cost,
          error: `Insufficient credits. Need ${cost.credits}, have ${userCredits}`
        };
      }

      if (userMaterials < cost.materials) {
        return {
          success: false,
          repairedHealth: 0,
          totalCost: cost,
          error: `Insufficient materials. Need ${cost.materials}, have ${userMaterials}`
        };
      }

      // Perform repair
      const newHealth = Math.min(ship.health + damageAmount, ship.maxHealth);
      await this.shipRepository.update(shipId, { health: newHealth });

      logger.info('Ship maintenance completed', {
        shipId,
        oldHealth: ship.health,
        newHealth,
        repaired: damageAmount
      });

      return {
        success: true,
        repairedHealth: damageAmount,
        totalCost: cost
      };
    } catch (error) {
      logger.error('Error performing ship maintenance', { error, shipId });
      return {
        success: false,
        repairedHealth: 0,
        totalCost: { credits: 0, materials: 0, time: 0 },
        error: 'Maintenance failed due to system error'
      };
    }
  }

  /**
   * Get maintenance schedule for a ship
   */
  async getMaintenanceSchedule(shipId: string): Promise<MaintenanceSchedule | null> {
    try {
      const ship = await this.shipRepository.findById(shipId);
      if (!ship) {
        return null;
      }

      // Calculate maintenance schedule based on ship usage
      // This is simplified - in reality would track actual usage
      const lastMaintenance = ship.updatedAt;
      const daysSinceMaintenance = (Date.now() - lastMaintenance.getTime()) / (1000 * 60 * 60 * 24);

      let maintenanceType: 'minor' | 'major' | 'emergency' = 'minor';
      let priority: 'low' | 'medium' | 'high' | 'critical' = 'low';
      let daysUntilNext = 30; // Default 30 days

      if (daysSinceMaintenance > 90) {
        maintenanceType = 'major';
        priority = 'high';
        daysUntilNext = 7;
      } else if (daysSinceMaintenance > 60) {
        maintenanceType = 'minor';
        priority = 'medium';
        daysUntilNext = 14;
      } else if (ship.health < ship.maxHealth * 0.5) {
        maintenanceType = 'emergency';
        priority = 'critical';
        daysUntilNext = 1;
      }

      const nextMaintenance = new Date(lastMaintenance.getTime() + (daysUntilNext * 24 * 60 * 60 * 1000));

      return {
        shipId,
        lastMaintenance,
        nextMaintenance,
        maintenanceType,
        priority
      };
    } catch (error) {
      logger.error('Error getting maintenance schedule', { error, shipId });
      return null;
    }
  }

  /**
   * Check if ship needs maintenance
   */
  async needsMaintenance(shipId: string): Promise<boolean> {
    try {
      const schedule = await this.getMaintenanceSchedule(shipId);
      if (!schedule) {
        return false;
      }

      return schedule.priority === 'high' || schedule.priority === 'critical';
    } catch (error) {
      logger.error('Error checking maintenance need', { error, shipId });
      return false;
    }
  }

  /**
   * Get maintenance recommendations
   */
  async getMaintenanceRecommendations(shipId: string): Promise<string[]> {
    try {
      const ship = await this.shipRepository.findById(shipId);
      if (!ship) {
        return ['Ship not found'];
      }

      const recommendations: string[] = [];
      const healthPercentage = (ship.health / ship.maxHealth) * 100;

      if (healthPercentage < 25) {
        recommendations.push('🚨 Critical: Ship health is below 25%. Emergency repairs recommended.');
      } else if (healthPercentage < 50) {
        recommendations.push('⚠️ Urgent: Ship health is below 50%. Repairs needed soon.');
      } else if (healthPercentage < 75) {
        recommendations.push('ℹ️ Recommended: Ship health is below 75%. Consider maintenance.');
      }

      const schedule = await this.getMaintenanceSchedule(shipId);
      if (schedule) {
        const daysUntilMaintenance = (schedule.nextMaintenance.getTime() - Date.now()) / (1000 * 60 * 60 * 24);

        if (daysUntilMaintenance < 0) {
          recommendations.push(`🚨 Overdue: Maintenance was due ${Math.abs(Math.floor(daysUntilMaintenance))} days ago.`);
        } else if (daysUntilMaintenance < 7) {
          recommendations.push(`⚠️ Due soon: Next maintenance due in ${Math.floor(daysUntilMaintenance)} days.`);
        }
      }

      if (recommendations.length === 0) {
        recommendations.push('✅ Ship is in good condition. No immediate maintenance needed.');
      }

      return recommendations;
    } catch (error) {
      logger.error('Error getting maintenance recommendations', { error, shipId });
      return ['Unable to generate maintenance recommendations.'];
    }
  }

  /**
   * Calculate repair time based on damage and facilities
   */
  calculateRepairTime(damageAmount: number, hasAdvancedFacilities: boolean = false): number {
    const baseTimePerPoint = hasAdvancedFacilities ? 1 : 2; // minutes per damage point
    return Math.max(5, Math.floor(damageAmount * baseTimePerPoint)); // Minimum 5 minutes
  }

  /**
   * Get maintenance history for a ship
   */
  async getMaintenanceHistory(shipId: string): Promise<any[]> {
    // This would query a maintenance log table
    // For now, return empty array
    logger.info('Maintenance history requested', { shipId });
    return [];
  }

  /**
   * Schedule preventive maintenance
   */
  async schedulePreventiveMaintenance(shipId: string): Promise<boolean> {
    try {
      // This would create a maintenance schedule entry
      // For now, just log it
      logger.info('Preventive maintenance scheduled', { shipId });
      return true;
    } catch (error) {
      logger.error('Error scheduling preventive maintenance', { error, shipId });
      return false;
    }
  }
}