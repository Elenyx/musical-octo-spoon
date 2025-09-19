import { InventoryItem as InventoryItemEntity } from '../../types/database-types';
import { GAME_CONSTANTS } from '../../utils/constants';
import { logger } from '../../utils/logger';

/**
 * Item type definitions
 */
export type ItemType = 'RESOURCE' | 'WEAPON' | 'ARMOR' | 'TOOL' | 'CONSUMABLE' | 'SHIP_PART' | 'ARTIFACT' | 'COSMETIC';

/**
 * Item quality definitions
 */
export type ItemQuality = 'COMMON' | 'UNCOMMON' | 'RARE' | 'EPIC' | 'LEGENDARY' | 'MYTHICAL';

/**
 * Inventory operation result
 */
export interface InventoryOperation {
  success: boolean;
  item?: InventoryItemEntity;
  error?: string;
  quantityChanged?: number;
}

/**
 * Inventory summary
 */
export interface InventorySummary {
  totalItems: number;
  totalValue: number;
  itemCountByType: Record<ItemType, number>;
  itemCountByQuality: Record<ItemQuality, number>;
  availableSlots: number;
  usedSlots: number;
}

/**
 * Domain model for Inventory management
 * Encapsulates item storage, stacking, durability, and inventory operations
 */
export class Inventory {
  private _items: InventoryItemEntity[] = [];
  private _userId: string;

  // Item stacking rules
  private static readonly STACKABLE_TYPES: Set<ItemType> = new Set([
    'RESOURCE', 'CONSUMABLE'
  ]);

  // Maximum stack size by item type
  private static readonly MAX_STACK_SIZES: Record<ItemType, number> = {
    RESOURCE: 1000,
    WEAPON: 1,
    ARMOR: 1,
    TOOL: 1,
    CONSUMABLE: 100,
    SHIP_PART: 10,
    ARTIFACT: 1,
    COSMETIC: 1
  };

  constructor(userId: string, items: InventoryItemEntity[] = []) {
    this._userId = userId;
    this._items = [...items];
    this.validate();
  }

  // Getters
  get userId(): string { return this._userId; }
  get items(): InventoryItemEntity[] { return [...this._items]; }
  get usedSlots(): number { return this._items.length; }
  get availableSlots(): number { return GAME_CONSTANTS.MAX_INVENTORY_SLOTS - this.usedSlots; }
  get isFull(): boolean { return this.availableSlots <= 0; }

  /**
   * Add item to inventory
   */
  addItem(item: Omit<InventoryItemEntity, 'id' | 'userId' | 'acquiredAt'>): InventoryOperation {
    if (this.isFull && !this.canStack(item)) {
      return { success: false, error: 'Inventory is full' };
    }

    // Try to stack with existing items first
    if (this.canStack(item)) {
      const stackResult = this.stackItem(item);
      if (stackResult.success) {
        return stackResult;
      }
    }

    // Create new item slot
    if (this.isFull) {
      return { success: false, error: 'Inventory is full' };
    }

    const newItem: InventoryItemEntity = {
      id: `item_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      userId: this._userId,
      ...item,
      acquiredAt: new Date()
    };

    this._items.push(newItem);

    logger.debug(`Added item to inventory: ${item.name} x${item.quantity}`, {
      userId: this._userId,
      itemId: newItem.id,
      itemType: item.type,
      quantity: item.quantity
    });

    return { success: true, item: newItem, quantityChanged: item.quantity };
  }

  /**
   * Remove item from inventory
   */
  removeItem(itemId: string, quantity: number = 1): InventoryOperation {
    const itemIndex = this._items.findIndex(i => i.id === itemId);

    if (itemIndex === -1) {
      return { success: false, error: 'Item not found' };
    }

    const item = this._items[itemIndex];
    if (!item) {
      return { success: false, error: 'Item not found' };
    }

    if (quantity <= 0 || quantity > item.quantity) {
      return { success: false, error: 'Invalid quantity' };
    }

    item.quantity -= quantity;

    let remainingItem: InventoryItemEntity | undefined;
    if (item.quantity <= 0) {
      // Remove item completely
      this._items.splice(itemIndex, 1);
    } else {
      remainingItem = item;
    }

    logger.debug(`Removed item from inventory: ${item.name} x${quantity}`, {
      userId: this._userId,
      itemId,
      remainingQuantity: item.quantity
    });

    return { success: true, quantityChanged: -quantity, ...(remainingItem && { item: remainingItem }) };
  }

  /**
   * Use a consumable item
   */
  useItem(itemId: string): InventoryOperation {
    const item = this._items.find(i => i.id === itemId);

    if (!item) {
      return { success: false, error: 'Item not found' };
    }

    if (item.type !== 'CONSUMABLE') {
      return { success: false, error: 'Item is not consumable' };
    }

    if (item.quantity <= 0) {
      return { success: false, error: 'Item has no uses remaining' };
    }

    // Apply item effects (this would be handled by service layer)
    // For now, just consume one use
    return this.removeItem(itemId, 1);
  }

  /**
   * Transfer items between inventories
   */
  transferItem(itemId: string, quantity: number, targetInventory: Inventory): InventoryOperation {
    const sourceResult = this.removeItem(itemId, quantity);
    if (!sourceResult.success) {
      return sourceResult;
    }

    const item = sourceResult.item!;
    const transferItem = {
      itemId: item.itemId,
      name: item.name,
      type: item.type,
      quantity,
      quality: item.quality,
      durability: item.durability,
      maxDurability: item.maxDurability,
      metadata: item.metadata
    };

    const targetResult = targetInventory.addItem(transferItem);
    if (!targetResult.success) {
      // Refund the item if transfer failed
      this.addItem(transferItem);
      return { success: false, error: `Transfer failed: ${targetResult.error}` };
    }

    logger.info(`Transferred item: ${item.name} x${quantity}`, {
      fromUserId: this._userId,
      toUserId: targetInventory._userId,
      itemId,
      quantity
    });

    return { success: true, quantityChanged: quantity, ...(targetResult.item && { item: targetResult.item }) };
  }

  /**
   * Repair item durability
   */
  repairItem(itemId: string, repairAmount: number): InventoryOperation {
    const item = this._items.find(i => i.id === itemId);

    if (!item) {
      return { success: false, error: 'Item not found' };
    }

    if (!item.durability || !item.maxDurability) {
      return { success: false, error: 'Item cannot be repaired' };
    }

    if (item.durability >= item.maxDurability) {
      return { success: false, error: 'Item is already fully repaired' };
    }

    const actualRepair = Math.min(repairAmount, item.maxDurability - item.durability);
    item.durability += actualRepair;

    logger.debug(`Repaired item: ${item.name} (+${actualRepair} durability)`, {
      userId: this._userId,
      itemId,
      newDurability: item.durability,
      maxDurability: item.maxDurability
    });

    return { success: true, item, quantityChanged: 0 };
  }

  /**
   * Check if item can be stacked
   */
  private canStack(item: Omit<InventoryItemEntity, 'id' | 'userId' | 'acquiredAt'>): boolean {
    return Inventory.STACKABLE_TYPES.has(item.type as ItemType);
  }

  /**
   * Try to stack item with existing items
   */
  private stackItem(item: Omit<InventoryItemEntity, 'id' | 'userId' | 'acquiredAt'>): InventoryOperation {
    if (!this.canStack(item)) {
      return { success: false, error: 'Item cannot be stacked' };
    }

    const maxStackSize = Inventory.MAX_STACK_SIZES[item.type as ItemType];
    let remainingQuantity = item.quantity;

    // Find existing stacks of the same item
    const existingStacks = this._items.filter(i =>
      i.itemId === item.itemId &&
      i.quality === item.quality &&
      i.durability === item.durability &&
      i.maxDurability === item.maxDurability &&
      i.quantity < maxStackSize
    );

    for (const stack of existingStacks) {
      if (remainingQuantity <= 0) break;

      const availableSpace = maxStackSize - stack.quantity;
      const addAmount = Math.min(remainingQuantity, availableSpace);

      stack.quantity += addAmount;
      remainingQuantity -= addAmount;

      logger.debug(`Stacked item: ${item.name} (+${addAmount})`, {
        userId: this._userId,
        itemId: stack.id,
        newQuantity: stack.quantity
      });
    }

    if (remainingQuantity > 0) {
      // Create new stack for remaining quantity
      const newItem: InventoryItemEntity = {
        id: `item_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        userId: this._userId,
        ...item,
        quantity: remainingQuantity,
        acquiredAt: new Date()
      };

      if (this.isFull) {
        return { success: false, error: 'Inventory is full' };
      }

      this._items.push(newItem);
    }

    return { success: true, quantityChanged: item.quantity };
  }

  /**
   * Get item by ID
   */
  getItem(itemId: string): InventoryItemEntity | null {
    return this._items.find(i => i.id === itemId) || null;
  }

  /**
   * Get items by type
   */
  getItemsByType(itemType: ItemType): InventoryItemEntity[] {
    return this._items.filter(i => i.type === itemType);
  }

  /**
   * Get items by quality
   */
  getItemsByQuality(quality: ItemQuality): InventoryItemEntity[] {
    return this._items.filter(i => i.quality === quality);
  }

  /**
   * Search items by name
   */
  searchItems(query: string): InventoryItemEntity[] {
    const lowercaseQuery = query.toLowerCase();
    return this._items.filter(i =>
      i.name.toLowerCase().includes(lowercaseQuery)
    );
  }

  /**
   * Get total quantity of an item
   */
  getItemQuantity(itemId: string): number {
    return this._items
      .filter(i => i.itemId === itemId)
      .reduce((total, item) => total + item.quantity, 0);
  }

  /**
   * Calculate total inventory value
   */
  getTotalValue(): number {
    // This would need pricing data from the market service
    // For now, return a placeholder calculation
    return this._items.reduce((total, item) => {
      const baseValue = this.getItemBaseValue(item);
      return total + (baseValue * item.quantity);
    }, 0);
  }

  /**
   * Get base value for an item (placeholder implementation)
   */
  private getItemBaseValue(item: InventoryItemEntity): number {
    // This should be replaced with actual market pricing
    const qualityMultipliers: Record<ItemQuality, number> = {
      COMMON: 1,
      UNCOMMON: 2.5,
      RARE: 7.5,
      EPIC: 20,
      LEGENDARY: 50,
      MYTHICAL: 150
    };

    const typeBaseValues: Record<ItemType, number> = {
      RESOURCE: 5,
      WEAPON: 25,
      ARMOR: 20,
      TOOL: 15,
      CONSUMABLE: 2.5,
      SHIP_PART: 37.5,
      ARTIFACT: 50,
      COSMETIC: 10
    };

    const baseValue = typeBaseValues[item.type as ItemType] || 1;
    const qualityMultiplier = qualityMultipliers[item.quality as ItemQuality] || 1;

    return Math.floor(baseValue * qualityMultiplier);
  }

  /**
   * Get inventory summary
   */
  getSummary(): InventorySummary {
    const itemCountByType = {} as Record<ItemType, number>;
    const itemCountByQuality = {} as Record<ItemQuality, number>;

    // Initialize counters
    (['RESOURCE', 'WEAPON', 'ARMOR', 'TOOL', 'CONSUMABLE', 'SHIP_PART', 'ARTIFACT', 'COSMETIC'] as ItemType[]).forEach(type => {
      itemCountByType[type] = 0;
    });
    (['COMMON', 'UNCOMMON', 'RARE', 'EPIC', 'LEGENDARY', 'MYTHICAL'] as ItemQuality[]).forEach(quality => {
      itemCountByQuality[quality] = 0;
    });

    // Count items
    this._items.forEach(item => {
      itemCountByType[item.type as ItemType] += item.quantity;
      itemCountByQuality[item.quality as ItemQuality] += item.quantity;
    });

    return {
      totalItems: this._items.reduce((sum, item) => sum + item.quantity, 0),
      totalValue: this.getTotalValue(),
      itemCountByType,
      itemCountByQuality,
      availableSlots: this.availableSlots,
      usedSlots: this.usedSlots
    };
  }

  /**
   * Clean up broken or invalid items
   */
  cleanupInvalidItems(): number {
    const initialCount = this._items.length;
    this._items = this._items.filter(item => {
      // Remove items with invalid quantity
      if (item.quantity <= 0) return false;

      // Remove items with depleted durability
      if (item.durability !== null && item.durability <= 0) return false;

      return true;
    });

    const removedCount = initialCount - this._items.length;

    if (removedCount > 0) {
      logger.info(`Cleaned up ${removedCount} invalid items from inventory`, {
        userId: this._userId
      });
    }

    return removedCount;
  }

  /**
   * Validate inventory integrity
   */
  private validate(): void {
    if (!this._userId) {
      throw new Error('Inventory must have a userId');
    }

    // Check for duplicate item IDs
    const itemIds = new Set<string>();
    for (const item of this._items) {
      if (itemIds.has(item.id)) {
        throw new Error(`Duplicate item ID: ${item.id}`);
      }
      itemIds.add(item.id);

      if (item.userId !== this._userId) {
        throw new Error(`Item ${item.id} does not belong to user ${this._userId}`);
      }

      if (item.quantity <= 0) {
        throw new Error(`Item ${item.id} has invalid quantity: ${item.quantity}`);
      }
    }
  }

  /**
   * Get raw items for persistence
   */
  getItems(): InventoryItemEntity[] {
    return [...this._items];
  }

  /**
   * Create Inventory from items
   */
  static fromItems(userId: string, items: InventoryItemEntity[]): Inventory {
    return new Inventory(userId, items);
  }

  /**
   * Create empty inventory
   */
  static createEmpty(userId: string): Inventory {
    return new Inventory(userId, []);
  }
}