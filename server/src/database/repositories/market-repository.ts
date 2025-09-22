// Market repository implementation
// Handles all market-related database operations

import { PrismaClient } from '@prisma/client';
import { MarketListing as DbMarketListing, MarketRepository } from '../../types/database-types';

export class MarketRepositoryImpl implements MarketRepository {
  constructor(private prisma: PrismaClient) {}

  private mapPrismaToMarketListing(prismaListing: any): DbMarketListing {
    return {
      id: prismaListing.id,
      sellerId: prismaListing.sellerId,
      itemId: prismaListing.itemId,
      itemName: prismaListing.itemName,
      quantity: prismaListing.quantity,
      pricePerUnit: prismaListing.pricePerUnit,
      totalPrice: prismaListing.totalPrice,
      listingType: prismaListing.listingType,
      createdAt: prismaListing.createdAt,
      expiresAt: prismaListing.expiresAt ?? null,
      isActive: prismaListing.isActive,
    };
  }

  async findById(id: string): Promise<DbMarketListing | null> {
    const res = await this.prisma.marketListing.findUnique({ where: { id } });
    return res ? this.mapPrismaToMarketListing(res) : null;
  }

  async findAll(): Promise<DbMarketListing[]> {
    const res = await this.prisma.marketListing.findMany({ orderBy: { createdAt: 'desc' } });
    return res.map(r => this.mapPrismaToMarketListing(r));
  }

  async exists(id: string): Promise<boolean> {
    const listing = await this.prisma.marketListing.findUnique({
      where: { id },
      select: { id: true }
    });
    return !!listing;
  }

  async create(data: Partial<DbMarketListing>): Promise<DbMarketListing> {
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

    const res = await this.prisma.marketListing.create({ data: createData });
    return this.mapPrismaToMarketListing(res);
  }

  async update(id: string, data: Partial<DbMarketListing>): Promise<DbMarketListing> {
    const updateData: any = {};

    if (data.itemName !== undefined) updateData.itemName = data.itemName;
    if (data.quantity !== undefined) updateData.quantity = data.quantity;
    if (data.pricePerUnit !== undefined) updateData.pricePerUnit = data.pricePerUnit;
    if (data.totalPrice !== undefined) updateData.totalPrice = data.totalPrice;
    if (data.listingType !== undefined) updateData.listingType = data.listingType;
    if (data.expiresAt !== undefined) updateData.expiresAt = data.expiresAt;
    if (data.isActive !== undefined) updateData.isActive = data.isActive;

    const res = await this.prisma.marketListing.update({ where: { id }, data: updateData });
    return this.mapPrismaToMarketListing(res);
  }

  async delete(id: string): Promise<void> {
    await this.prisma.marketListing.delete({
      where: { id }
    });
  }

  async findActiveListings(): Promise<DbMarketListing[]> {
    const res = await this.prisma.marketListing.findMany({ where: { isActive: true, OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }] }, orderBy: { createdAt: 'desc' } });
    return res.map(r => this.mapPrismaToMarketListing(r));
  }

  async findBySeller(sellerId: string): Promise<DbMarketListing[]> {
    const res = await this.prisma.marketListing.findMany({ where: { sellerId }, orderBy: { createdAt: 'desc' } });
    return res.map(r => this.mapPrismaToMarketListing(r));
  }

  async findByItemType(itemType: string): Promise<DbMarketListing[]> {
    const res = await this.prisma.marketListing.findMany({ where: { isActive: true }, orderBy: { createdAt: 'desc' } });
    return res.map(r => this.mapPrismaToMarketListing(r));
  }

  async createListing(listing: Omit<DbMarketListing, 'id' | 'createdAt'>): Promise<DbMarketListing> {
    const res = await this.prisma.marketListing.create({ data: { sellerId: listing.sellerId, itemId: listing.itemId, itemName: listing.itemName, quantity: listing.quantity, pricePerUnit: listing.pricePerUnit, totalPrice: listing.totalPrice, listingType: (listing as any).listingType, expiresAt: listing.expiresAt, isActive: listing.isActive } });
    return this.mapPrismaToMarketListing(res);
  }

  async cancelListing(id: string): Promise<void> {
    await this.prisma.marketListing.update({
      where: { id },
      data: { isActive: false }
    });
  }

  async expireListing(id: string): Promise<DbMarketListing> {
    const res = await this.prisma.marketListing.update({ where: { id }, data: { isActive: false } });
    return this.mapPrismaToMarketListing(res);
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

  async findRecentByItem(itemId: string, limit: number): Promise<DbMarketListing[]> {
    const res = await this.prisma.marketListing.findMany({ where: { itemId }, orderBy: { createdAt: 'desc' }, take: limit });
    return res.map(r => this.mapPrismaToMarketListing(r));
  }

  async findByItem(itemId: string): Promise<DbMarketListing[]> {
    const res = await this.prisma.marketListing.findMany({ where: { itemId, isActive: true }, orderBy: { createdAt: 'desc' } });
    return res.map(r => this.mapPrismaToMarketListing(r));
  }
}