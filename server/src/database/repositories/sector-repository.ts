// Sector repository implementation
// Handles all sector-related database operations

import { PrismaClient } from '@prisma/client';
import { Sector, SectorRepository } from '../../types/database-types';

export class SectorRepositoryImpl implements SectorRepository {
  constructor(private prisma: PrismaClient) {}

  async findById(id: string): Promise<Sector | null> {
    const sector = await this.prisma.sector.findUnique({
      where: { id }
    });
    return sector ? this.mapPrismaToSector(sector) : null;
  }

  async findAll(): Promise<Sector[]> {
    const sectors = await this.prisma.sector.findMany();
    return sectors.map(s => this.mapPrismaToSector(s));
  }

  async exists(id: string): Promise<boolean> {
    const sector = await this.prisma.sector.findUnique({
      where: { id },
      select: { id: true }
    });
    return !!sector;
  }

  async findByCoordinates(x: number, y: number, z: number): Promise<Sector | null> {
    const sector = await this.prisma.sector.findFirst({
      where: {
        coordinates: {
          path: ['$x'],
          equals: x
        }
      }
    });

    if (!sector) return null;

    // Additional coordinate checks would be needed in a real implementation
    // For now, this is a simplified version
    const coords = sector.coordinates as { x: number; y: number; z: number };
    if (coords.x === x && coords.y === y && coords.z === z) {
      return this.mapPrismaToSector(sector);
    }

    return null;
  }

  async create(data: Partial<Sector>): Promise<Sector> {
    const sector = await this.prisma.sector.create({
      data: {
        name: data.name!,
        coordinates: data.coordinates || { x: 0, y: 0, z: 0 },
        type: (data.type as any) || 'EMPTY',
        dangerLevel: data.dangerLevel ?? 1,
        resources: data.resources || [],
        creatures: data.creatures || [],
        discoveredBy: data.discoveredBy || null,
        discoveredAt: data.discoveredAt || null,
        visitCount: data.visitCount ?? 0,
      }
    });
    return this.mapPrismaToSector(sector);
  }

  async update(id: string, data: Partial<Sector>): Promise<Sector> {
    const updateData: any = {};
    if (data.name !== undefined) updateData.name = data.name;
    if (data.coordinates !== undefined) updateData.coordinates = data.coordinates;
    if (data.type !== undefined) updateData.type = data.type;
    if (data.dangerLevel !== undefined) updateData.dangerLevel = data.dangerLevel;
    if (data.resources !== undefined) updateData.resources = data.resources;
    if (data.creatures !== undefined) updateData.creatures = data.creatures;
    if (data.discoveredBy !== undefined) updateData.discoveredBy = data.discoveredBy;
    if (data.discoveredAt !== undefined) updateData.discoveredAt = data.discoveredAt;
    if (data.lastVisited !== undefined) updateData.lastVisited = data.lastVisited;
    if (data.visitCount !== undefined) updateData.visitCount = data.visitCount;

    const sector = await this.prisma.sector.update({
      where: { id },
      data: updateData
    });
    return this.mapPrismaToSector(sector);
  }

  async delete(id: string): Promise<void> {
    await this.prisma.sector.delete({
      where: { id }
    });
  }

  async findNearbySectors(x: number, y: number, z: number, radius: number): Promise<Sector[]> {
    // This is a simplified implementation
    // In a real scenario, you'd use proper spatial queries or PostGIS
    const sectors = await this.prisma.sector.findMany();
    return sectors
      .map(s => this.mapPrismaToSector(s))
      .filter(sector => {
        const dx = sector.coordinates.x - x;
        const dy = sector.coordinates.y - y;
        const dz = sector.coordinates.z - z;
        return Math.sqrt(dx * dx + dy * dy + dz * dz) <= radius;
      });
  }

  async updateVisitCount(id: string): Promise<Sector> {
    const sector = await this.prisma.sector.update({
      where: { id },
      data: {
        visitCount: { increment: 1 },
        lastVisited: new Date()
      }
    });
    return this.mapPrismaToSector(sector);
  }

  private mapPrismaToSector(prismaSector: any): Sector {
    return {
      id: prismaSector.id,
      name: prismaSector.name,
      coordinates: prismaSector.coordinates as { x: number; y: number; z: number },
      type: prismaSector.type,
      dangerLevel: prismaSector.dangerLevel,
      resources: prismaSector.resources as any[],
      creatures: prismaSector.creatures as any[],
      discoveredBy: prismaSector.discoveredBy,
      discoveredAt: prismaSector.discoveredAt,
      lastVisited: prismaSector.lastVisited,
      visitCount: prismaSector.visitCount,
    };
  }
}