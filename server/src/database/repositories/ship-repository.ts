// Ship repository implementation
// Handles all ship-related database operations

import { PrismaClient } from '@prisma/client';
import { Ship as DbShip, ShipRepository, ShipWithUpgrades as DbShipWithUpgrades, ShipUpgrade } from '../../types/database-types';

export class ShipRepositoryImpl implements ShipRepository {
  constructor(private prisma: PrismaClient) {}

  private mapPrismaToShip(prismaShip: any): DbShip {
    return {
      id: prismaShip.id,
      userId: prismaShip.userId,
      name: prismaShip.name,
      type: prismaShip.type,
      level: prismaShip.level,
      experience: prismaShip.experience,
      health: prismaShip.health,
      maxHealth: prismaShip.maxHealth,
      fuel: prismaShip.fuel,
      maxFuel: prismaShip.maxFuel,
      cargoCapacity: prismaShip.cargoCapacity,
      currentCargo: prismaShip.currentCargo,
      speed: prismaShip.speed,
      weapons: prismaShip.weapons,
      sensors: prismaShip.sensors,
      createdAt: prismaShip.createdAt,
      updatedAt: prismaShip.updatedAt,
    };
  }

  private mapPrismaToShipWithUpgrades(prismaShip: any): DbShipWithUpgrades {
    const base = this.mapPrismaToShip(prismaShip);
    const upgrades: ShipUpgrade[] = (prismaShip.upgrades || []).map((u: any) => ({ id: u.id, shipId: u.shipId, type: u.type, level: u.level, bonus: u.bonus }));
    return { ...base, upgrades };
  }

  async findById(id: string): Promise<DbShip | null> {
    const res = await this.prisma.ship.findUnique({ where: { id } });
    return res ? this.mapPrismaToShip(res) : null;
  }

  async findAll(): Promise<DbShip[]> {
    const res = await this.prisma.ship.findMany({ orderBy: { createdAt: 'desc' } });
    return res.map(r => this.mapPrismaToShip(r));
  }

  async exists(id: string): Promise<boolean> {
    const ship = await this.prisma.ship.findUnique({
      where: { id },
      select: { id: true }
    });
    return !!ship;
  }

  async findByUserId(userId: string): Promise<DbShip[]> {
    const res = await this.prisma.ship.findMany({ where: { userId }, orderBy: { createdAt: 'desc' } });
    return res.map(r => this.mapPrismaToShip(r));
  }

  async findByUserIdWithUpgrades(userId: string): Promise<DbShipWithUpgrades[]> {
    const res = await this.prisma.ship.findMany({ where: { userId }, include: { upgrades: true }, orderBy: { createdAt: 'desc' } });
    return res.map(r => this.mapPrismaToShipWithUpgrades(r));
  }

  async create(data: Partial<DbShip>): Promise<DbShip> {
    const createData: any = {
      userId: (data as any).userId!,
      name: (data as any).name!,
      type: (data as any).type!,
      level: (data as any).level ?? 1,
      experience: (data as any).experience ?? 0,
      health: (data as any).health ?? 100,
      maxHealth: (data as any).maxHealth ?? 100,
      fuel: (data as any).fuel ?? 100,
      maxFuel: (data as any).maxFuel ?? 100,
      cargoCapacity: (data as any).cargoCapacity ?? 100,
      currentCargo: (data as any).currentCargo ?? 0,
      speed: (data as any).speed ?? 50,
      weapons: (data as any).weapons ?? 1,
      sensors: (data as any).sensors ?? 50,
    };
    const res = await this.prisma.ship.create({ data: createData });
    return this.mapPrismaToShip(res);
  }

  async update(id: string, data: Partial<DbShip>): Promise<DbShip> {
    const res = await this.prisma.ship.update({ where: { id }, data: data as any });
    return this.mapPrismaToShip(res);
  }

  async delete(id: string): Promise<void> {
    await this.prisma.ship.delete({
      where: { id }
    });
  }

  async updateFuel(id: string, fuelChange: number): Promise<DbShip> {
    const res = await this.prisma.ship.update({
      where: { id },
      data: {
        fuel: {
          increment: fuelChange
        }
      }
    });
    return this.mapPrismaToShip(res);
  }

  async updateCargo(id: string, cargoChange: number): Promise<DbShip> {
    const res = await this.prisma.ship.update({
      where: { id },
      data: {
        currentCargo: {
          increment: cargoChange
        }
      }
    });
    return this.mapPrismaToShip(res);
  }

  async getUserActiveShip(userId: string): Promise<DbShip | null> {
    // For now, return the first ship. In the future, we might have an active flag
    const ships = await this.findByUserId(userId);
    return ships[0] || null;
  }

  async upgradeShip(id: string, upgrade: any): Promise<DbShip> {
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
    const res = await this.prisma.shipUpgrade.findMany({ where: { shipId } });
    return res.map(r => ({ id: r.id, shipId: r.shipId, type: r.type, level: r.level, bonus: r.bonus }));
  }
}