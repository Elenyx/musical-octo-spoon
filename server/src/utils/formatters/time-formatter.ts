// Time formatting utilities for consistent time display across the bot
// Handles relative time, durations, cooldowns, and timestamps

import { EMOJIS } from '../constants/emojis';

/**
 * Format relative time (e.g., "2 hours ago", "in 5 minutes")
 * @param date - The date to format relative to now
 * @param includePrefix - Whether to include "ago" or "in" prefix
 * @returns Formatted relative time string
 */
export function formatRelativeTime(date: Date, includePrefix: boolean = true): string {
  const now = new Date();
  const diffMs = date.getTime() - now.getTime();
  const isPast = diffMs < 0;
  const absDiffMs = Math.abs(diffMs);

  const units = [
    { name: 'year', ms: 365 * 24 * 60 * 60 * 1000 },
    { name: 'month', ms: 30 * 24 * 60 * 60 * 1000 },
    { name: 'week', ms: 7 * 24 * 60 * 60 * 1000 },
    { name: 'day', ms: 24 * 60 * 60 * 1000 },
    { name: 'hour', ms: 60 * 60 * 1000 },
    { name: 'minute', ms: 60 * 1000 },
    { name: 'second', ms: 1000 }
  ];

  for (const unit of units) {
    const value = Math.floor(absDiffMs / unit.ms);
    if (value >= 1) {
      const prefix = includePrefix ? (isPast ? ' ago' : 'in ') : '';
      const suffix = value === 1 ? unit.name : unit.name + 's';
      return `${value} ${suffix}${prefix}`;
    }
  }

  return includePrefix ? 'just now' : 'now';
}

/**
 * Format duration in milliseconds to human readable format
 * @param ms - Duration in milliseconds
 * @param compact - Whether to use compact format (1h 30m vs 1 hour 30 minutes)
 * @returns Formatted duration string
 */
export function formatDuration(ms: number, compact: boolean = false): string {
  if (ms < 1000) {
    return compact ? '<1s' : 'less than a second';
  }

  const units = [
    { name: 'day', short: 'd', ms: 24 * 60 * 60 * 1000 },
    { name: 'hour', short: 'h', ms: 60 * 60 * 1000 },
    { name: 'minute', short: 'm', ms: 60 * 1000 },
    { name: 'second', short: 's', ms: 1000 }
  ];

  const parts: string[] = [];
  let remaining = ms;

  for (const unit of units) {
    const value = Math.floor(remaining / unit.ms);
    if (value > 0) {
      if (compact) {
        parts.push(`${value}${unit.short}`);
      } else {
        const suffix = value === 1 ? unit.name : unit.name + 's';
        parts.push(`${value} ${suffix}`);
      }
      remaining %= unit.ms;
    }
  }

  if (parts.length === 0) {
    return compact ? '<1s' : 'less than a second';
  }

  return parts.join(compact ? ' ' : ', ');
}

/**
 * Format cooldown time remaining
 * @param remainingMs - Milliseconds remaining on cooldown
 * @param totalMs - Total cooldown duration in milliseconds
 * @returns Formatted cooldown string
 */
export function formatCooldown(remainingMs: number, totalMs: number): string {
  if (remainingMs <= 0) {
    return 'Ready';
  }

  const percentage = ((totalMs - remainingMs) / totalMs) * 100;
  const duration = formatDuration(remainingMs, true);

  return `${duration} (${percentage.toFixed(0)}%)`;
}

/**
 * Format timestamp for Discord (relative time with full date on hover)
 * @param date - The date to format
 * @returns Discord timestamp format
 */
export function formatDiscordTimestamp(date: Date): string {
  const timestamp = Math.floor(date.getTime() / 1000);
  return `<t:${timestamp}:R>`; // Relative time format
}

/**
 * Format date and time in a readable format
 * @param date - The date to format
 * @param includeTime - Whether to include time
 * @returns Formatted date/time string
 */
export function formatDateTime(date: Date, includeTime: boolean = true): string {
  const options: Intl.DateTimeFormatOptions = {
    year: 'numeric',
    month: 'short',
    day: 'numeric'
  };

  if (includeTime) {
    (options as any).hour = '2-digit';
    (options as any).minute = '2-digit';
  }

  return new Intl.DateTimeFormat('en-US', options).format(date);
}

/**
 * Calculate and format time until next reset (daily/weekly)
 * @param resetType - Type of reset ('daily' or 'weekly')
 * @param resetHour - Hour of day for reset (0-23, default: 0 for midnight)
 * @returns Formatted time until reset
 */
export function formatTimeUntilReset(resetType: 'daily' | 'weekly', resetHour: number = 0): string {
  const now = new Date();
  let nextReset = new Date(now);

  if (resetType === 'daily') {
    nextReset.setDate(now.getDate() + 1);
  } else if (resetType === 'weekly') {
    const daysUntilMonday = (8 - now.getDay()) % 7 || 7;
    nextReset.setDate(now.getDate() + daysUntilMonday);
  }

  nextReset.setHours(resetHour, 0, 0, 0);

  const diffMs = nextReset.getTime() - now.getTime();
  return formatDuration(diffMs, false);
}

/**
 * Format energy regeneration time
 * @param currentEnergy - Current energy amount
 * @param maxEnergy - Maximum energy amount
 * @param regenRate - Energy regenerated per minute
 * @returns Formatted regeneration time
 */
export function formatEnergyRegen(currentEnergy: number, maxEnergy: number, regenRate: number): string {
  if (currentEnergy >= maxEnergy) {
    return 'Full';
  }

  const energyNeeded = maxEnergy - currentEnergy;
  const minutesNeeded = energyNeeded / regenRate;
  const msNeeded = minutesNeeded * 60 * 1000;

  return formatDuration(msNeeded, true);
}

/**
 * Format time until next energy regeneration
 * @param lastEnergyRegen - Timestamp of last energy regeneration
 * @param regenIntervalMs - Regeneration interval in milliseconds (default: 1 hour)
 * @returns Formatted time until next regeneration
 */
export function formatTimeUntilEnergyRegen(lastEnergyRegen: Date, regenIntervalMs: number = 3600000): string {
  const now = new Date();
  const lastMs = lastEnergyRegen.getTime();

  // If lastEnergyRegen is in the future, treat the next regen as that timestamp
  if (lastMs > now.getTime()) {
    return formatDuration(lastMs - now.getTime(), true);
  }

  // Calculate how many full intervals have passed since last regen and pick the next one
  const elapsed = now.getTime() - lastMs;
  const intervalsPassed = Math.floor(elapsed / regenIntervalMs) + 1;
  const nextMs = lastMs + intervalsPassed * regenIntervalMs;
  const timeUntilNextRegen = nextMs - now.getTime();

  if (timeUntilNextRegen <= 0) return 'Now';
  return formatDuration(timeUntilNextRegen, true);
}

/**
 * Generate a text progress bar for resource levels
 * @param current - Current value
 * @param max - Maximum value
 * @param length - Length of the bar in characters
 * @returns Progress bar string like [█████-----] 50/100
 */
export function generateProgressBar(
  current: number,
  max: number,
  length: number = 12,
  filledChar?: string,
  emptyChar?: string
): string {
  const ratio = Math.max(0, Math.min(1, max === 0 ? 0 : current / max));
  const filled = Math.round(ratio * length);
  const empty = length - filled;

  const defaultFilled = filledChar || EMOJIS.BAR_FILLED || '█';
  const defaultEmpty = emptyChar || EMOJIS.BAR_EMPTY || '░';

  // If using emoji placeholders like '<:id:123>', show shorter bar to avoid overflow
  const useEmoji = (defaultFilled && (defaultFilled as string).startsWith && (defaultFilled as string).startsWith('<')) ||
    (defaultEmpty && (defaultEmpty as string).startsWith && (defaultEmpty as string).startsWith('<'));
  if (useEmoji) {
    // show small emoji-based bar (shorter length, caller should pass a smaller length)
    const f = defaultFilled;
    const e = defaultEmpty;
    return `${(f as string).repeat(filled)}${(e as string).repeat(empty)} ${current}/${max}`;
  }

  return `${(defaultFilled as string).repeat(filled)}${(defaultEmpty as string).repeat(empty)} ${current}/${max}`;
}

/**
 * Build a markdown-style energy timer block for embeds
 * @param currentEnergy - Current energy amount
 * @param maxEnergy - Maximum energy amount
 * @param lastEnergyRegen - Timestamp of last energy regeneration
 * @param regenPerHour - Energy regained per hour (defaults to 10)
 * @param regenIntervalMs - Interval between regen ticks in ms (defaults to 1 hour)
 * @returns A markdown string (code block) showing regen info, progress bar and ETA
 */
export function formatEnergyTimerMarkdown(
  currentEnergy: number,
  maxEnergy: number,
  lastEnergyRegen: Date,
  regenPerHour: number = 10,
  regenIntervalMs: number = 3600000
): string {
  // Determine the next regen tick (always in the future or 'Now')
  const now = new Date();
  const lastMs = lastEnergyRegen.getTime();

  let nextRegenMs: number;
  if (lastMs > now.getTime()) {
    nextRegenMs = lastMs;
  } else {
    const elapsed = now.getTime() - lastMs;
    const intervalsPassed = Math.floor(elapsed / regenIntervalMs) + 1;
    nextRegenMs = lastMs + intervalsPassed * regenIntervalMs;
  }

  // Human-friendly next-in text (use formatTimeUntilEnergyRegen, but ensure it returns a future-oriented value)
  const nextInRaw = formatTimeUntilEnergyRegen(lastEnergyRegen, regenIntervalMs);
  const nextInText = nextInRaw === 'Now' ? 'Now' : `${nextInRaw}`; // formatTimeUntilEnergyRegen already returns compact like '30m'

  // ETA to full energy
  const regenPerMinute = regenPerHour / 60;
  const energyNeeded = Math.max(0, maxEnergy - currentEnergy);
  let fullEta = '—';
  if (energyNeeded === 0) {
    fullEta = 'Full';
  } else if (regenPerMinute > 0) {
    const minutesToFull = energyNeeded / regenPerMinute;
    const msToFull = Math.ceil(minutesToFull * 60 * 1000);
    fullEta = formatDuration(msToFull, true);
  }

  // Progress bar (5 segments)
  const segments = 5;
  const ratio = maxEnergy === 0 ? 0 : Math.max(0, Math.min(1, currentEnergy / maxEnergy));
  const filledSegments = Math.round(ratio * segments);
  const emptySegments = segments - filledSegments;
  const filledChar = (EMOJIS.BAR_FILLED && !EMOJIS.BAR_FILLED.includes('REPLACE_WITH_ID')) ? EMOJIS.BAR_FILLED : '█';
  const emptyChar = (EMOJIS.BAR_EMPTY && !EMOJIS.BAR_EMPTY.includes('REPLACE_WITH_ID')) ? EMOJIS.BAR_EMPTY : '░';
  const bar = `${(filledChar as string).repeat(filledSegments)}${(emptyChar as string).repeat(emptySegments)}`;

  const perText = `${regenPerHour} per hour`;
  const line1 = `**Energy** • ${currentEnergy}/${maxEnergy} • ${bar}`;
  // Next should be a plain human-readable duration like 'in 30m' wrapped in inline code
  const nextInline = nextInRaw === 'Now' ? 'Now' : `in ${nextInText}`;
  const line2 = `Regen: ${perText} — Full ETA: ${fullEta} — Next: \`${nextInline}\``;

  return [line1, line2].join('\n');
}

/**
 * Format last seen/active time
 * @param lastActive - Date of last activity
 * @returns Formatted last active string
 */
export function formatLastActive(lastActive: Date): string {
  const now = new Date();
  const diffMs = now.getTime() - lastActive.getTime();
  const diffDays = Math.floor(diffMs / (24 * 60 * 60 * 1000));

  if (diffDays === 0) {
    return 'Today';
  } else if (diffDays === 1) {
    return 'Yesterday';
  } else if (diffDays < 7) {
    return `${diffDays} days ago`;
  } else if (diffDays < 30) {
    const weeks = Math.floor(diffDays / 7);
    return `${weeks} week${weeks === 1 ? '' : 's'} ago`;
  } else {
    return formatDateTime(lastActive, false);
  }
}

/**
 * Format quest/mission time remaining
 * @param endTime - When the quest/mission ends
 * @param showPrecise - Whether to show precise time or rounded
 * @returns Formatted time remaining
 */
export function formatQuestTimeRemaining(endTime: Date, showPrecise: boolean = false): string {
  const now = new Date();
  const remainingMs = endTime.getTime() - now.getTime();

  if (remainingMs <= 0) {
    return 'Expired';
  }

  if (showPrecise) {
    return formatDuration(remainingMs, false);
  }

  // Show rounded time for quests
  const hours = Math.floor(remainingMs / (60 * 60 * 1000));
  const minutes = Math.floor((remainingMs % (60 * 60 * 1000)) / (60 * 1000));

  if (hours > 0) {
    return `${hours}h ${minutes}m`;
  } else if (minutes > 0) {
    return `${minutes}m`;
  } else {
    return '<1m';
  }
}