// Shared user helper utilities
// Ensures we always work with the internal database user id (cuid) rather than the Discord snowflake

import { User } from '../../types/database-types';
import { UserRepositoryImpl } from '../../database/repositories/user-repository';
import prisma from '../../database/client';
import { logger } from '../logger';

const userRepository = new UserRepositoryImpl(prisma);

/**
 * Get (and lazily create) a user record by Discord info, returning the full user row.
 * Always prefer this when you need the internal user.id for FK relations.
 */
export async function getOrCreateUser(discordId: string, username: string): Promise<User> {
  let user = await userRepository.findByDiscordId(discordId);
  if (!user) {
    user = await userRepository.create({ discordId, username });
    logger.info(`Created new user record for ${username} (${discordId})`);
  }
  return user;
}

/**
 * Fetch user by Discord ID. Returns null if not existing (no auto-create).
 */
export function findUserByDiscordId(discordId: string) {
  return userRepository.findByDiscordId(discordId);
}
