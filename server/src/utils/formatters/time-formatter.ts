// Time formatting utilities for consistent time display across the bot
// Handles relative time, durations, cooldowns, and timestamps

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
    options.hour = '2-digit';
    options.minute = '2-digit';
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