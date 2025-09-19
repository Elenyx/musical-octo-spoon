// Ship repository implementation
// Handles all ship-related database operations

import { PrismaClient } from '@prisma/client';
import { Ship, ShipRepository, ShipWithUpgrades } from '../../types/database-types';

export class ShipRepositoryImpl implements ShipRepository {
  constructor(private prisma: PrismaClient) {}

  async findById(id: string): Promise<Ship | null> {
    return this.prisma.ship.findUnique({
      where: { id }
    });
  }

  async findAll(): Promise<Ship[]> {
    return this.prisma.ship.findMany({
      orderBy: { createdAt: 'desc' }
    });
  }

  async exists(id: string): Promise<boolean> {
    const ship = await this.prisma.ship.findUnique({
      where: { id },
      select: { id: true }
    });
    return !!ship;
  }

  async findByUserId(userId: string): Promise<Ship[]> {
    return this.prisma.ship.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' }
    });
  }

  async findByUserIdWithUpgrades(userId: string): Promise<ShipWithUpgrades[]> {
    return this.prisma.ship.findMany({
      where: { userId },
      include: {
        upgrades: true
      },
      orderBy: { createdAt: 'desc' }
    });
  }

  async create(data: Partial<Ship>): Promise<Ship> {
    return this.prisma.ship.create({
      data: {
        userId: data.userId!,
        name: data.name!,
        type: data.type!,
        health: data.health ?? 100,
        maxHealth: data.maxHealth ?? 100,
        fuel: data.fuel ?? 100,
        maxFuel: data.maxFuel ?? 100,
        cargoCapacity: data.cargoCapacity ?? 100,
        currentCargo: data.currentCargo ?? 0,
        ...data
      }
    });
  }

  async update(id: string, data: Partial<Ship>): Promise<Ship> {
    return this.prisma.ship.update({
      where: { id },
      data
    });
  }

  async delete(id: string): Promise<void> {
    await this.prisma.ship.delete({
      where: { id }
    });
  }

  async updateFuel(id: string, fuelChange: number): Promise<Ship> {
    return this.prisma.ship.update({
      where: { id },
      data: {
        fuel: {
          increment: fuelChange
        }
      }
    });
  }

  async updateCargo(id: string, cargoChange: number): Promise<Ship> {
    return this.prisma.ship.update({
      where: { id },
      data: {
        currentCargo: {
          increment: cargoChange
        }
      }
    });
  }

  async getUserActiveShip(userId: string): Promise<Ship | null> {
    // For now, return the first ship. In the future, we might have an active flag
    const ships = await this.findByUserId(userId);
    return ships[0] || null;
  }

  async upgradeShip(id: string, upgrade: any): Promise<Ship> {
    // This is a simplified implementation
    // In a real implementation, you'd handle different upgrade types
    await this.prisma.shipUpgrade.upsert({
      where: {
        shipId_type: {
          shipId: id,
          type: upgrade.type
        }
      },
      update: {
        level: upgrade.level,
        bonus: upgrade.bonus
      },
      create: {
        shipId: id,
        type: upgrade.type,
        level: upgrade.level,
        bonus: upgrade.bonus
      }
    });
    const ship = await this.findById(id);
    if (!ship) throw new Error('Ship not found after upgrade');
    return ship;
  }

  async getShipUpgrades(shipId: string): Promise<any[]> {
    return this.prisma.shipUpgrade.findMany({
      where: { shipId }
    });
  }
}