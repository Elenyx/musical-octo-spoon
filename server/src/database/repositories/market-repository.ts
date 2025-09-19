// Market repository implementation
// Handles all market-related database operations

import { PrismaClient } from '@prisma/client';
import { MarketListing, MarketRepository } from '../../types/database-types';

export class MarketRepositoryImpl implements MarketRepository {
  constructor(private prisma: PrismaClient) {}

  async findById(id: string): Promise<MarketListing | null> {
    return this.prisma.marketListing.findUnique({
      where: { id }
    });
  }

  async findAll(): Promise<MarketListing[]> {
    return this.prisma.marketListing.findMany({
      orderBy: { createdAt: 'desc' }
    });
  }

  async exists(id: string): Promise<boolean> {
    const listing = await this.prisma.marketListing.findUnique({
      where: { id },
      select: { id: true }
    });
    return !!listing;
  }

  async create(data: Partial<MarketListing>): Promise<MarketListing> {
    const createData: any = {
      sellerId: data.sellerId!,
      itemId: data.itemId!,
      itemName: data.itemName!,
      quantity: data.quantity!,
      pricePerUnit: data.pricePerUnit!,
      totalPrice: data.totalPrice!,
      listingType: data.listingType || 'SELL',
      createdAt: data.createdAt ?? new Date(),
      isActive: data.isActive ?? true,
    };

    if (data.expiresAt !== undefined) createData.expiresAt = data.expiresAt;

    return this.prisma.marketListing.create({
      data: createData
    });
  }

  async update(id: string, data: Partial<MarketListing>): Promise<MarketListing> {
    const updateData: any = {};

    if (data.itemName !== undefined) updateData.itemName = data.itemName;
    if (data.quantity !== undefined) updateData.quantity = data.quantity;
    if (data.pricePerUnit !== undefined) updateData.pricePerUnit = data.pricePerUnit;
    if (data.totalPrice !== undefined) updateData.totalPrice = data.totalPrice;
    if (data.listingType !== undefined) updateData.listingType = data.listingType;
    if (data.expiresAt !== undefined) updateData.expiresAt = data.expiresAt;
    if (data.isActive !== undefined) updateData.isActive = data.isActive;

    return this.prisma.marketListing.update({
      where: { id },
      data: updateData
    });
  }

  async delete(id: string): Promise<void> {
    await this.prisma.marketListing.delete({
      where: { id }
    });
  }

  async findActiveListings(): Promise<MarketListing[]> {
    return this.prisma.marketListing.findMany({
      where: {
        isActive: true,
        OR: [
          { expiresAt: null },
          { expiresAt: { gt: new Date() } }
        ]
      },
      orderBy: { createdAt: 'desc' }
    });
  }

  async findBySeller(sellerId: string): Promise<MarketListing[]> {
    return this.prisma.marketListing.findMany({
      where: { sellerId },
      orderBy: { createdAt: 'desc' }
    });
  }

  async findByItemType(itemType: string): Promise<MarketListing[]> {
    return this.prisma.marketListing.findMany({
      where: {
        isActive: true,
        // This would need to be implemented based on how item types are stored
        // For now, this is a placeholder
      },
      orderBy: { createdAt: 'desc' }
    });
  }

  async createListing(listing: Omit<MarketListing, 'id' | 'createdAt'>): Promise<MarketListing> {
    return this.prisma.marketListing.create({
      data: {
        sellerId: listing.sellerId,
        itemId: listing.itemId,
        itemName: listing.itemName,
        quantity: listing.quantity,
        pricePerUnit: listing.pricePerUnit,
        totalPrice: listing.totalPrice,
        listingType: listing.listingType as any,
        expiresAt: listing.expiresAt,
        isActive: listing.isActive,
      }
    });
  }

  async cancelListing(id: string): Promise<void> {
    await this.prisma.marketListing.update({
      where: { id },
      data: { isActive: false }
    });
  }

  async expireListing(id: string): Promise<MarketListing> {
    return this.prisma.marketListing.update({
      where: { id },
      data: { isActive: false }
    });
  }

  async getMarketStats(): Promise<any> {
    const totalListings = await this.prisma.marketListing.count({
      where: { isActive: true }
    });

    const totalValue = await this.prisma.marketListing.aggregate({
      where: { isActive: true },
      _sum: { totalPrice: true }
    });

    return {
      totalListings,
      totalValue: totalValue._sum.totalPrice || 0
    };
  }

  async findRecentByItem(itemId: string, limit: number): Promise<MarketListing[]> {
    return this.prisma.marketListing.findMany({
      where: { itemId },
      orderBy: { createdAt: 'desc' },
      take: limit
    });
  }

  async findByItem(itemId: string): Promise<MarketListing[]> {
    return this.prisma.marketListing.findMany({
      where: { itemId, isActive: true },
      orderBy: { createdAt: 'desc' }
    });
  }
}