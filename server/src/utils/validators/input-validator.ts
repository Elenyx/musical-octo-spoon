// Input validation utilities for commands, trades, and user data
// Ensures data integrity and security across the application

import { ChatInputCommandInteraction, User } from 'discord.js';

export interface ValidationResult {
  isValid: boolean;
  errors: string[];
  warnings: string[];
}

export interface CommandValidationOptions {
  minLevel?: number;
  maxLevel?: number;
  requiredEnergy?: number;
  requiredFuel?: number;
  cooldown?: number; // in seconds
  guildOnly?: boolean;
  adminOnly?: boolean;
}

export interface TradeValidationOptions {
  minPrice?: number;
  maxPrice?: number;
  maxQuantity?: number;
  allowedItemTypes?: string[];
  requiresOwnership?: boolean;
}

export interface UserDataValidationOptions {
  allowEmptyStrings?: boolean;
  maxLength?: number;
  minLength?: number;
  pattern?: RegExp;
  customValidator?: (value: any) => boolean;
}

/**
 * Command validation utilities
 */
export class CommandValidator {
  /**
   * Validate user permissions and requirements for a command
   */
  static async validateCommandRequirements(
    interaction: ChatInputCommandInteraction,
    userData: {
      level: number;
      energy: number;
      maxEnergy: number;
      fuel: number;
      maxFuel: number;
      lastCommandTime?: Date;
    },
    options: CommandValidationOptions
  ): Promise<ValidationResult> {
    const errors: string[] = [];
    const warnings: string[] = [];

    // Level requirements
    if (options.minLevel && userData.level < options.minLevel) {
      errors.push(`You need to be at least level ${options.minLevel} to use this command.`);
    }
    if (options.maxLevel && userData.level > options.maxLevel) {
      errors.push(`This command is only available up to level ${options.maxLevel}.`);
    }

    // Energy requirements
    if (options.requiredEnergy && userData.energy < options.requiredEnergy) {
      errors.push(`You need ${options.requiredEnergy} energy to use this command. You have ${userData.energy}/${userData.maxEnergy}.`);
    }

    // Fuel requirements
    if (options.requiredFuel && userData.fuel < options.requiredFuel) {
      errors.push(`You need ${options.requiredFuel} fuel to use this command. You have ${userData.fuel}/${userData.maxFuel}.`);
    }

    // Cooldown validation
    if (options.cooldown && userData.lastCommandTime) {
      const timeSinceLastCommand = Date.now() - userData.lastCommandTime.getTime();
      const cooldownMs = options.cooldown * 1000;
      if (timeSinceLastCommand < cooldownMs) {
        const remainingTime = Math.ceil((cooldownMs - timeSinceLastCommand) / 1000);
        errors.push(`This command is on cooldown. Please wait ${remainingTime} seconds.`);
      }
    }

    // Guild-only commands
    if (options.guildOnly && !interaction.guild) {
      errors.push('This command can only be used in a server.');
    }

    // Admin-only commands
    if (options.adminOnly && !interaction.memberPermissions?.has('Administrator')) {
      errors.push('This command requires administrator permissions.');
    }

    // Energy warnings
    if (userData.energy < userData.maxEnergy * 0.2) {
      warnings.push('Your energy is running low. Consider resting or using energy items.');
    }

    // Fuel warnings
    if (userData.fuel < userData.maxFuel * 0.15) {
      warnings.push('Your fuel is running low. Consider refueling before your next expedition.');
    }

    return {
      isValid: errors.length === 0,
      errors,
      warnings
    };
  }

  /**
   * Validate exploration command parameters
   */
  static validateExplorationTarget(
    sectorId: string,
    userFuel: number,
    sectorDistance: number
  ): ValidationResult {
    const errors: string[] = [];
    const warnings: string[] = [];

    // Fuel validation
    const fuelRequired = Math.ceil(sectorDistance / 10); // 1 fuel per 10 distance units
    if (userFuel < fuelRequired) {
      errors.push(`This sector requires ${fuelRequired} fuel to reach. You have ${userFuel} fuel.`);
    }

    // Sector ID validation
    if (!sectorId || sectorId.trim().length === 0) {
      errors.push('Sector ID cannot be empty.');
    }

    if (sectorId.length > 50) {
      errors.push('Sector ID is too long.');
    }

    // Distance warnings
    if (sectorDistance > 100) {
      warnings.push('This is a very distant sector. The journey will consume significant fuel.');
    }

    return {
      isValid: errors.length === 0,
      errors,
      warnings
    };
  }

  /**
   * Validate combat target selection
   */
  static validateCombatTarget(
    targetId: string,
    userLevel: number,
    targetLevel: number,
    userEnergy: number
  ): ValidationResult {
    const errors: string[] = [];
    const warnings: string[] = [];

    // Energy requirements
    const energyRequired = Math.max(10, targetLevel * 2);
    if (userEnergy < energyRequired) {
      errors.push(`Combat requires ${energyRequired} energy. You have ${userEnergy} energy.`);
    }

    // Level difference warnings
    const levelDifference = targetLevel - userLevel;
    if (levelDifference > 5) {
      warnings.push(`This target is significantly stronger than you (Level ${targetLevel} vs your Level ${userLevel}). Consider a different target.`);
    } else if (levelDifference < -5) {
      warnings.push('This target is much weaker than you. You might not gain much experience from this fight.');
    }

    // Target validation
    if (!targetId || targetId.trim().length === 0) {
      errors.push('Target ID cannot be empty.');
    }

    return {
      isValid: errors.length === 0,
      errors,
      warnings
    };
  }
}

/**
 * Trade and market validation utilities
 */
export class TradeValidator {
  /**
   * Validate market listing creation
   */
  static validateMarketListing(
    sellerId: string,
    itemId: string,
    quantity: number,
    pricePerUnit: number,
    itemType: string,
    sellerInventory: Array<{ itemId: string; quantity: number }>,
    options: TradeValidationOptions = {}
  ): ValidationResult {
    const errors: string[] = [];
    const warnings: string[] = [];

    // Basic validations
    if (quantity <= 0) {
      errors.push('Quantity must be greater than 0.');
    }

    if (pricePerUnit <= 0) {
      errors.push('Price per unit must be greater than 0.');
    }

    if (options.maxQuantity && quantity > options.maxQuantity) {
      errors.push(`Maximum quantity allowed is ${options.maxQuantity}.`);
    }

    if (options.minPrice && pricePerUnit < options.minPrice) {
      errors.push(`Minimum price per unit is ${options.minPrice} credits.`);
    }

    if (options.maxPrice && pricePerUnit > options.maxPrice) {
      errors.push(`Maximum price per unit is ${options.maxPrice} credits.`);
    }

    // Item type restrictions
    if (options.allowedItemTypes && !options.allowedItemTypes.includes(itemType)) {
      errors.push(`Items of type "${itemType}" cannot be traded on this market.`);
    }

    // Inventory ownership validation
    if (options.requiresOwnership !== false) {
      const inventoryItem = sellerInventory.find(item => item.itemId === itemId);
      if (!inventoryItem) {
        errors.push('You do not own this item.');
      } else if (inventoryItem.quantity < quantity) {
        errors.push(`You only have ${inventoryItem.quantity} of this item. Cannot list ${quantity}.`);
      }
    }

    // Price warnings
    if (pricePerUnit < 10) {
      warnings.push('Very low prices may not attract buyers. Consider increasing the price.');
    }

    if (pricePerUnit > 10000) {
      warnings.push('Very high prices may deter buyers. Consider lowering the price or finding a specialized market.');
    }

    // Quantity warnings
    if (quantity > 100) {
      warnings.push('Large quantities may take longer to sell. Consider splitting into multiple listings.');
    }

    return {
      isValid: errors.length === 0,
      errors,
      warnings
    };
  }

  /**
   * Validate trade transaction
   */
  static validateTradeTransaction(
    buyerId: string,
    sellerId: string,
    itemId: string,
    quantity: number,
    totalPrice: number,
    buyerCredits: number,
    sellerInventory: Array<{ itemId: string; quantity: number }>
  ): ValidationResult {
    const errors: string[] = [];
    const warnings: string[] = [];

    // Self-trade prevention
    if (buyerId === sellerId) {
      errors.push('You cannot trade with yourself.');
    }

    // Credit validation
    if (buyerCredits < totalPrice) {
      errors.push(`Insufficient credits. You need ${totalPrice} credits but only have ${buyerCredits}.`);
    }

    // Inventory validation
    const inventoryItem = sellerInventory.find(item => item.itemId === itemId);
    if (!inventoryItem) {
      errors.push('Seller does not have this item.');
    } else if (inventoryItem.quantity < quantity) {
      errors.push(`Seller only has ${inventoryItem.quantity} of this item. Cannot sell ${quantity}.`);
    }

    // Quantity validation
    if (quantity <= 0) {
      errors.push('Quantity must be greater than 0.');
    }

    // Price validation
    if (totalPrice <= 0) {
      errors.push('Total price must be greater than 0.');
    }

    // Large transaction warnings
    if (totalPrice > 10000) {
      warnings.push('This is a high-value transaction. Double-check the details before confirming.');
    }

    if (quantity > 50) {
      warnings.push('Large quantity transaction. Ensure you have sufficient storage space.');
    }

    return {
      isValid: errors.length === 0,
      errors,
      warnings
    };
  }

  /**
   * Validate guild treasury transaction
   */
  static validateGuildTreasuryTransaction(
    amount: number,
    transactionType: 'deposit' | 'withdraw',
    userCredits: number,
    guildTreasury: number,
    userRole: string
  ): ValidationResult {
    const errors: string[] = [];
    const warnings: string[] = [];

    // Amount validation
    if (amount <= 0) {
      errors.push('Amount must be greater than 0.');
    }

    if (amount > 1000000) {
      errors.push('Transaction amount is too large. Maximum allowed is 1,000,000 credits.');
    }

    // Deposit validation
    if (transactionType === 'deposit') {
      if (userCredits < amount) {
        errors.push(`Insufficient credits. You have ${userCredits} credits but are trying to deposit ${amount}.`);
      }
    }

    // Withdrawal validation
    if (transactionType === 'withdraw') {
      // Role-based permissions
      if (!['LEADER', 'OFFICER'].includes(userRole.toUpperCase())) {
        errors.push('Only guild leaders and officers can withdraw from the treasury.');
      }

      if (guildTreasury < amount) {
        errors.push(`Insufficient guild treasury. Guild has ${guildTreasury} credits but you are trying to withdraw ${amount}.`);
      }

      // Large withdrawal warnings
      if (amount > guildTreasury * 0.5) {
        warnings.push('Withdrawing more than 50% of the guild treasury. This may affect guild operations.');
      }
    }

    return {
      isValid: errors.length === 0,
      errors,
      warnings
    };
  }
}

/**
 * User data validation utilities
 */
export class UserDataValidator {
  /**
   * Validate username
   */
  static validateUsername(username: string): ValidationResult {
    return this.validateString(username, {
      minLength: 2,
      maxLength: 32,
      pattern: /^[a-zA-Z0-9_\s]+$/,
      allowEmptyStrings: false
    });
  }

  /**
   * Validate ship name
   */
  static validateShipName(shipName: string): ValidationResult {
    return this.validateString(shipName, {
      minLength: 3,
      maxLength: 50,
      pattern: /^[a-zA-Z0-9\s\-_]+$/,
      allowEmptyStrings: false
    });
  }

  /**
   * Validate guild name
   */
  static validateGuildName(guildName: string): ValidationResult {
    return this.validateString(guildName, {
      minLength: 3,
      maxLength: 50,
      pattern: /^[a-zA-Z0-9\s\-_]+$/,
      allowEmptyStrings: false
    });
  }

  /**
   * Validate sector coordinates
   */
  static validateCoordinates(x: number, y: number, z: number): ValidationResult {
    const errors: string[] = [];
    const warnings: string[] = [];

    // Range validation
    const maxCoord = 10000;
    if (Math.abs(x) > maxCoord || Math.abs(y) > maxCoord || Math.abs(z) > maxCoord) {
      errors.push(`Coordinates must be between -${maxCoord} and ${maxCoord}.`);
    }

    // Origin warning
    if (x === 0 && y === 0 && z === 0) {
      warnings.push('Coordinates (0,0,0) are at the galactic core. This area may be heavily contested.');
    }

    // Edge of explored space warning
    const distance = Math.sqrt(x * x + y * y + z * z);
    if (distance > 5000) {
      warnings.push('These coordinates are in unexplored space. Navigation may be difficult.');
    }

    return {
      isValid: errors.length === 0,
      errors,
      warnings
    };
  }

  /**
   * Validate quantity values
   */
  static validateQuantity(quantity: number, maxAllowed: number = 1000): ValidationResult {
    const errors: string[] = [];
    const warnings: string[] = [];

    if (!Number.isInteger(quantity)) {
      errors.push('Quantity must be a whole number.');
    }

    if (quantity <= 0) {
      errors.push('Quantity must be greater than 0.');
    }

    if (quantity > maxAllowed) {
      errors.push(`Quantity cannot exceed ${maxAllowed}.`);
    }

    if (quantity > maxAllowed * 0.8) {
      warnings.push('This is a large quantity. Ensure you have sufficient storage.');
    }

    return {
      isValid: errors.length === 0,
      errors,
      warnings
    };
  }

  /**
   * Validate credit amounts
   */
  static validateCredits(amount: number, maxAllowed: number = 10000000): ValidationResult {
    const errors: string[] = [];
    const warnings: string[] = [];

    if (amount < 0) {
      errors.push('Credit amount cannot be negative.');
    }

    if (amount > maxAllowed) {
      errors.push(`Credit amount cannot exceed ${maxAllowed.toLocaleString()}.`);
    }

    if (!Number.isInteger(amount)) {
      errors.push('Credit amount must be a whole number.');
    }

    if (amount > 100000) {
      warnings.push('This is a large credit transaction. Double-check the amount.');
    }

    return {
      isValid: errors.length === 0,
      errors,
      warnings
    };
  }

  /**
   * Generic string validation
   */
  private static validateString(value: string, options: UserDataValidationOptions): ValidationResult {
    const errors: string[] = [];
    const warnings: string[] = [];

    // Empty string validation
    if (!options.allowEmptyStrings && (!value || value.trim().length === 0)) {
      errors.push('Value cannot be empty.');
      return { isValid: false, errors, warnings };
    }

    // Length validation
    if (options.minLength && value.length < options.minLength) {
      errors.push(`Value must be at least ${options.minLength} characters long.`);
    }

    if (options.maxLength && value.length > options.maxLength) {
      errors.push(`Value cannot exceed ${options.maxLength} characters.`);
    }

    // Pattern validation
    if (options.pattern && !options.pattern.test(value)) {
      errors.push('Value contains invalid characters.');
    }

    // Custom validation
    if (options.customValidator && !options.customValidator(value)) {
      errors.push('Value failed custom validation.');
    }

    // Content warnings
    if (value.length > (options.maxLength || 100) * 0.8) {
      warnings.push('Value is approaching maximum length.');
    }

    return {
      isValid: errors.length === 0,
      errors,
      warnings
    };
  }
}

/**
 * Security validation utilities
 */
export class SecurityValidator {
  /**
   * Validate against SQL injection attempts
   */
  static validateSqlInjection(value: string): boolean {
    const dangerousPatterns = [
      /(\bUNION\b|\bSELECT\b|\bINSERT\b|\bUPDATE\b|\bDELETE\b|\bDROP\b|\bCREATE\b|\bALTER\b)/i,
      /(-{2}|\/\*|\*\/)/,
      /('|(\\x27)|(\\x2D))/i
    ];

    return !dangerousPatterns.some(pattern => pattern.test(value));
  }

  /**
   * Validate against XSS attempts
   */
  static validateXss(value: string): boolean {
    const dangerousPatterns = [
      /<script/i,
      /javascript:/i,
      /on\w+\s*=/i,
      /<iframe/i,
      /<object/i,
      /<embed/i
    ];

    return !dangerousPatterns.some(pattern => pattern.test(value));
  }

  /**
   * Validate against command injection attempts
   */
  static validateCommandInjection(value: string): boolean {
    const dangerousPatterns = [
      /[;&|`$()]/, // Shell metacharacters
      /\b(rm|del|format|shutdown|reboot)\b/i, // Dangerous commands
      /\.\./, // Directory traversal
      /\/etc\/|\/bin\/|\/usr\/|\/var\//i, // System paths
    ];

    return !dangerousPatterns.some(pattern => pattern.test(value));
  }

  /**
   * Validate Discord mentions and IDs
   */
  static validateDiscordId(id: string): boolean {
    // Discord IDs are 17-19 digit numbers
    return /^\d{17,19}$/.test(id);
  }

  /**
   * Validate against null bytes and control characters
   */
  static validateControlCharacters(value: string): boolean {
    return !/[\x00-\x1F\x7F-\x9F]/.test(value);
  }

  /**
   * Comprehensive input validation for user-generated content
   */
  static validateUserInput(value: string, options: {
    maxLength?: number;
    allowHtml?: boolean;
    allowMentions?: boolean;
    allowLinks?: boolean;
  } = {}): ValidationResult {
    const errors: string[] = [];
    const warnings: string[] = [];

    // Basic length validation
    if (options.maxLength && value.length > options.maxLength) {
      errors.push(`Input exceeds maximum length of ${options.maxLength} characters.`);
    }

    // Control character validation
    if (!this.validateControlCharacters(value)) {
      errors.push('Input contains invalid control characters.');
    }

    // SQL injection validation
    if (!this.validateSqlInjection(value)) {
      errors.push('Input contains potentially dangerous SQL patterns.');
    }

    // XSS validation
    if (!this.validateXss(value)) {
      errors.push('Input contains potentially dangerous HTML/JavaScript.');
    }

    // Command injection validation
    if (!this.validateCommandInjection(value)) {
      errors.push('Input contains potentially dangerous command patterns.');
    }

    // HTML validation
    if (!options.allowHtml && /<[^>]*>/.test(value)) {
      errors.push('HTML tags are not allowed in this input.');
    }

    // Discord mention validation
    if (!options.allowMentions && /<@[!&]?\d+>/.test(value)) {
      errors.push('Discord mentions are not allowed in this input.');
    }

    // Link validation
    if (!options.allowLinks && /(https?:\/\/|discord\.gg\/)/i.test(value)) {
      errors.push('Links are not allowed in this input.');
    }

    // Excessive repetition (potential spam)
    if (value.length > 10) {
      const repeatedChars = /(.)\1{10,}/.test(value);
      const repeatedWords = /\b(\w+)\s+\1\s+\1\b/i.test(value);
      if (repeatedChars || repeatedWords) {
        warnings.push('Input appears to contain excessive repetition.');
      }
    }

    return {
      isValid: errors.length === 0,
      errors,
      warnings
    };
  }

  /**
   * Rate limiting validation
   */
  static validateRateLimit(
    userId: string,
    action: string,
    maxActions: number,
    timeWindow: number, // in seconds
    recentActions: Array<{ userId: string; action: string; timestamp: Date }>
  ): ValidationResult {
    const errors: string[] = [];
    const warnings: string[] = [];

    const now = new Date();
    const windowStart = new Date(now.getTime() - timeWindow * 1000);

    const userActions = recentActions.filter(
      a => a.userId === userId &&
           a.action === action &&
           a.timestamp >= windowStart
    );

    if (userActions.length >= maxActions) {
      const oldestAction = userActions[0];
      if (oldestAction) {
        const resetTime = new Date(oldestAction.timestamp.getTime() + timeWindow * 1000);
        const remainingTime = Math.ceil((resetTime.getTime() - now.getTime()) / 1000);
        errors.push(`Rate limit exceeded. Please wait ${remainingTime} seconds before trying again.`);
      }
    }

    return {
      isValid: errors.length === 0,
      errors,
      warnings
    };
  }
}