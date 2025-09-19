// Inventory repository implementation
// Handles all inventory-related database operations

import { PrismaClient } from '@prisma/client';
import { InventoryItem, InventoryRepository } from '../../types/database-types';

export class InventoryRepositoryImpl implements InventoryRepository {
  constructor(private prisma: PrismaClient) {}

  async findById(id: string): Promise<InventoryItem | null> {
    return this.prisma.inventoryItem.findUnique({
      where: { id }
    });
  }

  async findAll(): Promise<InventoryItem[]> {
    return this.prisma.inventoryItem.findMany({
      orderBy: { acquiredAt: 'desc' }
    });
  }

  async findByUserId(userId: string): Promise<InventoryItem[]> {
    return this.prisma.inventoryItem.findMany({
      where: { userId },
      orderBy: { acquiredAt: 'desc' }
    });
  }

  async create(data: Partial<InventoryItem>): Promise<InventoryItem> {
    const createData: any = {
      userId: data.userId!,
      itemId: data.itemId!,
      name: data.name!,
      quantity: data.quantity ?? 1,
      acquiredAt: data.acquiredAt ?? new Date(),
    };

    if (data.type !== undefined) createData.type = data.type;
    if (data.quality !== undefined) createData.quality = data.quality;
    if (data.durability !== undefined) createData.durability = data.durability;
    if (data.maxDurability !== undefined) createData.maxDurability = data.maxDurability;
    if (data.metadata !== undefined) createData.metadata = data.metadata;

    return this.prisma.inventoryItem.create({
      data: createData
    });
  }

  async update(id: string, data: Partial<InventoryItem>): Promise<InventoryItem> {
    const updateData: any = {};

    if (data.name !== undefined) updateData.name = data.name;
    if (data.type !== undefined) updateData.type = data.type;
    if (data.quantity !== undefined) updateData.quantity = data.quantity;
    if (data.quality !== undefined) updateData.quality = data.quality;
    if (data.durability !== undefined) updateData.durability = data.durability;
    if (data.maxDurability !== undefined) updateData.maxDurability = data.maxDurability;
    if (data.metadata !== undefined) updateData.metadata = data.metadata;

    return this.prisma.inventoryItem.update({
      where: { id },
      data: updateData
    });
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

  async addItem(userId: string, item: Omit<InventoryItem, 'id' | 'userId' | 'acquiredAt'>): Promise<InventoryItem> {
    // Check if item already exists
    const existingItem = await this.prisma.inventoryItem.findFirst({
      where: {
        userId,
        itemId: item.itemId
      }
    });

    if (existingItem) {
      // Update quantity
      return this.update(existingItem.id, {
        quantity: existingItem.quantity + item.quantity
      });
    } else {
      // Create new item
      return this.create({
        userId,
        ...item,
        acquiredAt: new Date(),
      });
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