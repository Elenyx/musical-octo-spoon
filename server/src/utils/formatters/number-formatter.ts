// Number formatting utilities for consistent display across the bot
// Handles credits, experience, percentages, and other numeric values

/**
 * Format credits with appropriate suffixes and localization
 * @param credits - The credit amount to format
 * @param compact - Whether to use compact notation (1.2M instead of 1,200,000)
 * @returns Formatted credit string
 */
export function formatCredits(credits: number, compact: boolean = false): string {
  if (compact) {
    return formatCompactNumber(credits) + ' credits';
  }

  return new Intl.NumberFormat('en-US').format(credits) + ' credits';
}

/**
 * Format experience points with appropriate suffixes
 * @param exp - The experience amount to format
 * @param compact - Whether to use compact notation
 * @returns Formatted experience string
 */
export function formatExperience(exp: number, compact: boolean = false): string {
  if (compact) {
    return formatCompactNumber(exp) + ' XP';
  }

  return new Intl.NumberFormat('en-US').format(exp) + ' XP';
}

/**
 * Format percentages with proper decimal places
 * @param value - The decimal value (0.15 for 15%)
 * @param decimals - Number of decimal places (default: 1)
 * @returns Formatted percentage string
 */
export function formatPercentage(value: number, decimals: number = 1): string {
  const percentage = value * 100;
  return `${percentage.toFixed(decimals)}%`;
}

/**
 * Format large numbers using compact notation (K, M, B, T)
 * @param num - The number to format
 * @returns Compact formatted string
 */
export function formatCompactNumber(num: number): string {
  if (num < 1000) {
    return num.toString();
  }

  const units = ['', 'K', 'M', 'B', 'T'];
  let unitIndex = 0;
  let value = num;

  while (value >= 1000 && unitIndex < units.length - 1) {
    value /= 1000;
    unitIndex++;
  }

  // Round to 1 decimal place, but remove .0
  const rounded = Math.round(value * 10) / 10;
  const formatted = rounded % 1 === 0 ? rounded.toFixed(0) : rounded.toFixed(1);

  return formatted + units[unitIndex];
}

/**
 * Format fuel amounts with appropriate precision
 * @param fuel - Current fuel amount
 * @param maxFuel - Maximum fuel capacity
 * @param showPercentage - Whether to include percentage
 * @returns Formatted fuel string
 */
export function formatFuel(fuel: number, maxFuel: number, showPercentage: boolean = true): string {
  const percentage = showPercentage ? ` (${formatPercentage(fuel / maxFuel, 0)})` : '';
  return `${Math.round(fuel)}/${maxFuel}${percentage}`;
}

/**
 * Format cargo capacity with current load
 * @param current - Current cargo amount
 * @param max - Maximum cargo capacity
 * @param showPercentage - Whether to include percentage
 * @returns Formatted cargo string
 */
export function formatCargo(current: number, max: number, showPercentage: boolean = true): string {
  const percentage = showPercentage ? ` (${formatPercentage(current / max, 0)})` : '';
  return `${formatCompactNumber(current)}/${formatCompactNumber(max)}${percentage}`;
}

/**
 * Format health values for ships and creatures
 * @param current - Current health
 * @param max - Maximum health
 * @param showPercentage - Whether to include percentage
 * @returns Formatted health string
 */
export function formatHealth(current: number, max: number, showPercentage: boolean = true): string {
  const percentage = showPercentage ? ` (${formatPercentage(current / max, 0)})` : '';
  return `${Math.round(current)}/${max}${percentage}`;
}

/**
 * Format level with optional experience progress
 * @param level - Current level
 * @param currentExp - Current experience in this level
 * @param expToNext - Experience needed for next level
 * @returns Formatted level string
 */
export function formatLevel(level: number, currentExp?: number, expToNext?: number): string {
  let result = `Level ${level}`;

  if (currentExp !== undefined && expToNext !== undefined) {
    const progress = formatPercentage(currentExp / expToNext, 0);
    result += ` (${progress})`;
  }

  return result;
}

/**
 * Format rarity/quality levels with appropriate colors/symbols
 * @param quality - Quality level (COMMON, UNCOMMON, RARE, EPIC, LEGENDARY, MYTHICAL)
 * @param useEmoji - Whether to include emoji indicators
 * @returns Formatted quality string
 */
export function formatQuality(quality: string, useEmoji: boolean = true): string {
  const qualityConfig: Record<string, { emoji: string; color: string }> = {
    COMMON: { emoji: '⚪', color: 'White' },
    UNCOMMON: { emoji: '🟢', color: 'Green' },
    RARE: { emoji: '🔵', color: 'Blue' },
    EPIC: { emoji: '🟣', color: 'Purple' },
    LEGENDARY: { emoji: '🟡', color: 'Gold' },
    MYTHICAL: { emoji: '🔴', color: 'Red' }
  };

  const normalizedQuality = quality.toUpperCase();
  const config = qualityConfig[normalizedQuality];

  if (!config) {
    // Default to COMMON if quality not found
    const emoji = useEmoji ? '⚪ ' : '';
    return `${emoji}${quality.charAt(0).toUpperCase() + quality.slice(1).toLowerCase()}`;
  }

  const emoji = useEmoji ? config.emoji + ' ' : '';
  return `${emoji}${quality.charAt(0).toUpperCase() + quality.slice(1).toLowerCase()}`;
}

/**
 * Format coordinates for sector display
 * @param coords - Coordinate object with x, y, z properties
 * @returns Formatted coordinate string
 */
export function formatCoordinates(coords: { x: number; y: number; z: number }): string {
  return `(${coords.x}, ${coords.y}, ${coords.z})`;
}

/**
 * Format distance between two points
 * @param distance - Distance value
 * @param unit - Unit of measurement (default: 'ly' for light years)
 * @returns Formatted distance string
 */
export function formatDistance(distance: number, unit: string = 'ly'): string {
  if (distance < 1) {
    return `${(distance * 10).toFixed(1)} ${unit}`;
  }

  return `${Math.round(distance)} ${unit}`;
}