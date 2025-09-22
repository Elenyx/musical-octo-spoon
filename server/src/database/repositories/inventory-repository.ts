// Inventory repository implementation
// Handles all inventory-related database operations

import { PrismaClient } from '@prisma/client';
import { InventoryItem as DbInventoryItem, InventoryRepository } from '../../types/database-types';

export class InventoryRepositoryImpl implements InventoryRepository {
  constructor(private prisma: PrismaClient) {}

  private mapPrismaToInventoryItem(prismaItem: any): DbInventoryItem {
    return {
      id: prismaItem.id,
      userId: prismaItem.userId,
      itemId: prismaItem.itemId,
      name: prismaItem.name,
      type: prismaItem.type,
      quantity: prismaItem.quantity,
      quality: prismaItem.quality,
      durability: prismaItem.durability,
      maxDurability: prismaItem.maxDurability,
      metadata: prismaItem.metadata,
      acquiredAt: prismaItem.acquiredAt,
    };
  }

  async findById(id: string): Promise<DbInventoryItem | null> {
    const res = await this.prisma.inventoryItem.findUnique({ where: { id } });
    return res ? this.mapPrismaToInventoryItem(res) : null;
  }

  async findAll(): Promise<DbInventoryItem[]> {
    const res = await this.prisma.inventoryItem.findMany({ orderBy: { acquiredAt: 'desc' } });
    return res.map(r => this.mapPrismaToInventoryItem(r));
  }

  async findByUserId(userId: string): Promise<DbInventoryItem[]> {
    const res = await this.prisma.inventoryItem.findMany({ where: { userId }, orderBy: { acquiredAt: 'desc' } });
    return res.map(r => this.mapPrismaToInventoryItem(r));
  }

  async create(data: Partial<DbInventoryItem>): Promise<DbInventoryItem> {
    const createData: any = {
      userId: (data as any).userId!,
      itemId: (data as any).itemId!,
      name: (data as any).name!,
      quantity: (data as any).quantity ?? 1,
      acquiredAt: (data as any).acquiredAt ?? new Date(),
    };

    if ((data as any).type !== undefined) createData.type = (data as any).type;
    if ((data as any).quality !== undefined) createData.quality = (data as any).quality;
    if ((data as any).durability !== undefined) createData.durability = (data as any).durability;
    if ((data as any).maxDurability !== undefined) createData.maxDurability = (data as any).maxDurability;
    if ((data as any).metadata !== undefined) createData.metadata = (data as any).metadata;

    const res = await this.prisma.inventoryItem.create({ data: createData });
    return this.mapPrismaToInventoryItem(res);
  }

  async update(id: string, data: Partial<DbInventoryItem>): Promise<DbInventoryItem> {
    const updateData: any = {};

    if ((data as any).name !== undefined) updateData.name = (data as any).name;
    if ((data as any).type !== undefined) updateData.type = (data as any).type;
    if ((data as any).quantity !== undefined) updateData.quantity = (data as any).quantity;
    if ((data as any).quality !== undefined) updateData.quality = (data as any).quality;
    if ((data as any).durability !== undefined) updateData.durability = (data as any).durability;
    if ((data as any).maxDurability !== undefined) updateData.maxDurability = (data as any).maxDurability;
    if ((data as any).metadata !== undefined) updateData.metadata = (data as any).metadata;

    const res = await this.prisma.inventoryItem.update({ where: { id }, data: updateData });
    return this.mapPrismaToInventoryItem(res);
  }

  async delete(id: string): Promise<void> {
    await this.prisma.inventoryItem.delete({
      where: { id }
    });
  }

  async exists(id: string): Promise<boolean> {
    const item = await this.prisma.inventoryItem.findUnique({
      where: { id },
      select: { id: true }
    });
    return !!item;
  }

  async addItem(userId: string, item: Omit<DbInventoryItem, 'id' | 'userId' | 'acquiredAt'>): Promise<DbInventoryItem> {
    // Check if item already exists
    const existingItem = await this.prisma.inventoryItem.findFirst({
      where: {
        userId,
        itemId: item.itemId
      }
    });

    if (existingItem) {
      // Update quantity
      const updated = await this.update(existingItem.id, { quantity: existingItem.quantity + (item as any).quantity } as any);
      return updated;
    } else {
      // Create new item
      const created = await this.create({ userId, ...(item as any), acquiredAt: new Date() } as any);
      return created;
    }
  }

  async removeItem(userId: string, itemId: string, quantity: number): Promise<void> {
    const existingItem = await this.prisma.inventoryItem.findFirst({
      where: {
        userId,
        itemId
      }
    });

    if (!existingItem || existingItem.quantity < quantity) {
      throw new Error('Insufficient item quantity');
    }

    if (existingItem.quantity === quantity) {
      // Remove the item entirely
      await this.delete(existingItem.id);
    } else {
      // Reduce quantity
      await this.update(existingItem.id, {
        quantity: existingItem.quantity - quantity
      });
    }
  }

  async getItemCount(userId: string, itemId: string): Promise<number> {
    const item = await this.prisma.inventoryItem.findFirst({
      where: {
        userId,
        itemId
      }
    });
    return item?.quantity ?? 0;
  }
}