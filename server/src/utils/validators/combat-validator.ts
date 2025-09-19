// Combat validation utilities for fair play enforcement
// Ensures balanced and exploit-free combat gameplay

import { logger } from '../../utils/logger';
import { CONFIG } from '../../utils/config';

export interface CombatValidationResult {
  isValid: boolean;
  errors: string[];
  warnings: string[];
  fairnessScore: number; // 0-100, higher is fairer
}

export interface CombatActionValidation {
  playerId: string;
  action: 'attack' | 'defend' | 'use_item' | 'flee' | 'special';
  targetId?: string;
  itemId?: string;
  timestamp: Date;
  playerStats: {
    level: number;
    health: number;
    maxHealth: number;
    energy: number;
    maxEnergy: number;
  };
  targetStats?: {
    level: number;
    health: number;
    maxHealth: number;
  };
}

export interface CombatSetupValidation {
  attackerId: string;
  defenderId: string;
  attackerLevel: number;
  defenderLevel: number;
  attackerShip?: {
    level: number;
    health: number;
    weapons: number;
    shields: number;
  };
  defenderShip?: {
    level: number;
    health: number;
    weapons: number;
    shields: number;
  };
  combatType: 'pvp' | 'pve' | 'guild' | 'tournament';
}

export interface CombatResultValidation {
  winnerId: string;
  loserId: string;
  damageDealt: number;
  duration: number; // in seconds
  actions: CombatActionValidation[];
  finalAttackerHealth: number;
  finalDefenderHealth: number;
}

/**
 * Combat fairness and exploit prevention utilities
 */
export class CombatValidator {
  private static readonly MAX_LEVEL_DIFFERENCE = 10;
  private static readonly MIN_COMBAT_DURATION = 5; // seconds
  private static readonly MAX_COMBAT_DURATION = 300; // 5 minutes
  private static readonly MAX_ACTIONS_PER_SECOND = 2;
  private static readonly SUSPICIOUS_DAMAGE_MULTIPLIER = 5;

  /**
   * Validate combat setup for fairness
   */
  static validateCombatSetup(
    setup: CombatSetupValidation
  ): CombatValidationResult {
    const errors: string[] = [];
    const warnings: string[] = [];
    let fairnessScore = 100;

    // Self-combat prevention
    if (setup.attackerId === setup.defenderId) {
      errors.push('Cannot engage in combat with yourself');
      fairnessScore = 0;
    }

    // Level difference validation
    const levelDifference = Math.abs(setup.attackerLevel - setup.defenderLevel);
    if (levelDifference > this.MAX_LEVEL_DIFFERENCE) {
      warnings.push(`Large level difference detected (${levelDifference} levels)`);
      fairnessScore -= Math.min(30, levelDifference * 2);
    }

    // Ship validation for PvP
    if (setup.combatType === 'pvp') {
      fairnessScore -= this.validateShipBalance(setup, warnings, errors);
    }

    // Guild combat rules
    if (setup.combatType === 'guild') {
      if (!this.validateGuildCombatRules(setup, errors)) {
        fairnessScore -= 20;
      }
    }

    // Tournament validation
    if (setup.combatType === 'tournament') {
      if (!this.validateTournamentRules(setup, errors)) {
        fairnessScore = 0;
      }
    }

    return {
      isValid: errors.length === 0,
      errors,
      warnings,
      fairnessScore: Math.max(0, fairnessScore)
    };
  }

  /**
   * Validate individual combat action
   */
  static validateCombatAction(
    action: CombatActionValidation,
    previousActions: CombatActionValidation[] = []
  ): CombatValidationResult {
    const errors: string[] = [];
    const warnings: string[] = [];
    let fairnessScore = 100;

    // Action frequency validation
    if (this.detectActionSpam(action, previousActions, warnings)) {
      fairnessScore -= 40;
    }

    // State validation
    if (!this.validatePlayerState(action, errors)) {
      fairnessScore -= 50;
    }

    // Target validation
    if (action.targetId && !this.validateTarget(action, errors)) {
      fairnessScore -= 30;
    }

    // Item usage validation
    if (action.action === 'use_item' && action.itemId) {
      if (!this.validateItemUsage(action, errors)) {
        fairnessScore -= 25;
      }
    }

    // Special ability validation
    if (action.action === 'special') {
      if (!this.validateSpecialAbility(action, errors)) {
        fairnessScore -= 35;
      }
    }

    return {
      isValid: errors.length === 0,
      errors,
      warnings,
      fairnessScore: Math.max(0, fairnessScore)
    };
  }

  /**
   * Validate combat result for legitimacy
   */
  static validateCombatResult(
    result: CombatResultValidation
  ): CombatValidationResult {
    const errors: string[] = [];
    const warnings: string[] = [];
    let fairnessScore = 100;

    // Duration validation
    if (result.duration < this.MIN_COMBAT_DURATION) {
      errors.push('Combat duration too short - possible exploit');
      fairnessScore -= 60;
    }

    if (result.duration > this.MAX_COMBAT_DURATION) {
      warnings.push('Combat duration unusually long');
      fairnessScore -= 10;
    }

    // Damage validation
    if (!this.validateDamageDealt(result, errors)) {
      fairnessScore -= 40;
    }

    // Action sequence validation
    if (!this.validateActionSequence(result.actions, errors)) {
      fairnessScore -= 30;
    }

    // Health consistency validation
    if (!this.validateHealthConsistency(result, errors)) {
      fairnessScore -= 50;
    }

    // Winner determination validation
    if (!this.validateWinnerDetermination(result, errors)) {
      fairnessScore -= 70;
    }

    return {
      isValid: errors.length === 0,
      errors,
      warnings,
      fairnessScore: Math.max(0, fairnessScore)
    };
  }

  /**
   * Validate PvP combat balance
   */
  static validatePvpBalance(
    player1: CombatSetupValidation['attackerShip'],
    player2: CombatSetupValidation['defenderShip']
  ): CombatValidationResult {
    const errors: string[] = [];
    const warnings: string[] = [];
    let fairnessScore = 100;

    if (!player1 || !player2) {
      errors.push('Both players must have ships for PvP combat');
      return { isValid: false, errors, warnings, fairnessScore: 0 };
    }

    // Ship level difference
    const levelDiff = Math.abs(player1.level - player2.level);
    if (levelDiff > 5) {
      warnings.push(`Ship level difference: ${levelDiff}`);
      fairnessScore -= levelDiff * 5;
    }

    // Equipment balance
    const weaponDiff = Math.abs(player1.weapons - player2.weapons);
    const shieldDiff = Math.abs(player1.shields - player2.shields);

    if (weaponDiff > 3) {
      warnings.push(`Weapon imbalance detected`);
      fairnessScore -= weaponDiff * 8;
    }

    if (shieldDiff > 3) {
      warnings.push(`Shield imbalance detected`);
      fairnessScore -= shieldDiff * 6;
    }

    // Health validation
    if (player1.health <= 0 || player2.health <= 0) {
      errors.push('Cannot start combat with destroyed ships');
      fairnessScore = 0;
    }

    return {
      isValid: errors.length === 0,
      errors,
      warnings,
      fairnessScore: Math.max(0, fairnessScore)
    };
  }

  /**
   * Validate bot/AI combat fairness
   */
  static validateAiCombat(
    playerStats: CombatActionValidation['playerStats'],
    aiDifficulty: 'easy' | 'normal' | 'hard' | 'expert'
  ): CombatValidationResult {
    const errors: string[] = [];
    const warnings: string[] = [];
    let fairnessScore = 100;

    // AI difficulty scaling validation
    const expectedLevel = this.getExpectedAiLevel(playerStats.level, aiDifficulty);

    if (Math.abs(playerStats.level - expectedLevel) > 3) {
      warnings.push(`AI difficulty ${aiDifficulty} may not be balanced for player level ${playerStats.level}`);
      fairnessScore -= 20;
    }

    // Player state validation
    if (playerStats.health <= 0) {
      errors.push('Cannot engage AI combat while defeated');
      fairnessScore = 0;
    }

    if (playerStats.energy < 10) {
      warnings.push('Low energy may affect combat performance');
      fairnessScore -= 10;
    }

    return {
      isValid: errors.length === 0,
      errors,
      warnings,
      fairnessScore: Math.max(0, fairnessScore)
    };
  }

  /**
   * Validate combat replay for anti-cheat
   */
  static validateCombatReplay(
    actions: CombatActionValidation[],
    expectedDuration: number
  ): CombatValidationResult {
    const errors: string[] = [];
    const warnings: string[] = [];
    let fairnessScore = 100;

    // Action timing validation
    if (!this.validateActionTiming(actions, expectedDuration, errors)) {
      fairnessScore -= 25;
    }

    // Action legitimacy validation
    if (!this.validateActionLegitimacy(actions, errors)) {
      fairnessScore -= 40;
    }

    // Pattern analysis
    if (this.detectExploitativePatterns(actions, warnings)) {
      fairnessScore -= 30;
    }

    return {
      isValid: errors.length === 0,
      errors,
      warnings,
      fairnessScore: Math.max(0, fairnessScore)
    };
  }

  // Private helper methods

  private static validateShipBalance(
    setup: CombatSetupValidation,
    warnings: string[],
    errors: string[]
  ): number {
    if (!setup.attackerShip || !setup.defenderShip) {
      errors.push('Ship information required for PvP validation');
      return 50;
    }

    let imbalancePenalty = 0;

    const levelDiff = Math.abs(setup.attackerShip.level - setup.defenderShip.level);
    if (levelDiff > 3) {
      warnings.push(`Ship level imbalance: ${levelDiff} levels`);
      imbalancePenalty += levelDiff * 5;
    }

    const weaponDiff = Math.abs(setup.attackerShip.weapons - setup.defenderShip.weapons);
    if (weaponDiff > 2) {
      warnings.push(`Weapon imbalance: ${weaponDiff} difference`);
      imbalancePenalty += weaponDiff * 8;
    }

    return imbalancePenalty;
  }

  private static validateGuildCombatRules(
    setup: CombatSetupValidation,
    errors: string[]
  ): boolean {
    // Guild combat specific rules would go here
    // For example, checking if players are in declared war, etc.
    return true;
  }

  private static validateTournamentRules(
    setup: CombatSetupValidation,
    errors: string[]
  ): boolean {
    // Tournament bracket validation, seeding checks, etc.
    const levelDiff = Math.abs(setup.attackerLevel - setup.defenderLevel);
    if (levelDiff > 5) {
      errors.push('Tournament combatants have too large level difference');
      return false;
    }
    return true;
  }

  private static detectActionSpam(
    action: CombatActionValidation,
    previousActions: CombatActionValidation[],
    warnings: string[]
  ): boolean {
    const recentActions = previousActions.filter(prev =>
      prev.playerId === action.playerId &&
      (action.timestamp.getTime() - prev.timestamp.getTime()) < 1000 // Last second
    );

    if (recentActions.length >= this.MAX_ACTIONS_PER_SECOND) {
      warnings.push('High action frequency detected - possible automation');
      return true;
    }

    return false;
  }

  private static validatePlayerState(
    action: CombatActionValidation,
    errors: string[]
  ): boolean {
    if (action.playerStats.health <= 0) {
      errors.push('Cannot perform actions while defeated');
      return false;
    }

    if (action.playerStats.energy < 0) {
      errors.push('Invalid energy state');
      return false;
    }

    return true;
  }

  private static validateTarget(
    action: CombatActionValidation,
    errors: string[]
  ): boolean {
    if (!action.targetId) {
      errors.push('Action requires a valid target');
      return false;
    }

    // Additional target validation logic would go here
    return true;
  }

  private static validateItemUsage(
    action: CombatActionValidation,
    errors: string[]
  ): boolean {
    if (!action.itemId) {
      errors.push('Item usage requires valid item ID');
      return false;
    }

    // Item cooldown, availability, etc. validation
    return true;
  }

  private static validateSpecialAbility(
    action: CombatActionValidation,
    errors: string[]
  ): boolean {
    // Special ability cooldown, requirements, etc.
    return true;
  }

  private static validateDamageDealt(
    result: CombatResultValidation,
    errors: string[]
  ): boolean {
    const maxPossibleDamage = 1000; // Based on game balance

    if (result.damageDealt > maxPossibleDamage) {
      errors.push(`Damage dealt (${result.damageDealt}) exceeds maximum possible (${maxPossibleDamage})`);
      return false;
    }

    if (result.damageDealt < 0) {
      errors.push('Damage cannot be negative');
      return false;
    }

    return true;
  }

  private static validateActionSequence(
    actions: CombatActionValidation[],
    errors: string[]
  ): boolean {
    // Check for logical action sequences
    for (let i = 1; i < actions.length; i++) {
      const prevAction = actions[i - 1];
      const currentAction = actions[i];

      if (!prevAction || !currentAction) continue;

      // Time ordering validation
      if (currentAction.timestamp < prevAction.timestamp) {
        errors.push('Action timestamps are not in chronological order');
        return false;
      }
    }

    return true;
  }

  private static validateHealthConsistency(
    result: CombatResultValidation,
    errors: string[]
  ): boolean {
    // Health should decrease logically based on damage
    // This is a simplified check
    if (result.finalAttackerHealth < 0 || result.finalDefenderHealth < 0) {
      errors.push('Invalid final health values');
      return false;
    }

    return true;
  }

  private static validateWinnerDetermination(
    result: CombatResultValidation,
    errors: string[]
  ): boolean {
    const attackerDead = result.finalAttackerHealth <= 0;
    const defenderDead = result.finalDefenderHealth <= 0;

    if (attackerDead && defenderDead) {
      errors.push('Both combatants cannot be defeated');
      return false;
    }

    if (!attackerDead && !defenderDead) {
      errors.push('Combat must have a winner');
      return false;
    }

    const expectedWinner = attackerDead ? result.loserId : result.winnerId;
    const expectedLoser = defenderDead ? result.loserId : result.winnerId;

    if (result.winnerId !== expectedWinner || result.loserId !== expectedLoser) {
      errors.push('Winner determination does not match final health states');
      return false;
    }

    return true;
  }

  private static getExpectedAiLevel(playerLevel: number, difficulty: 'easy' | 'normal' | 'hard' | 'expert'): number {
    const adjustments = { easy: -2, normal: 0, hard: 2, expert: 4 };
    return playerLevel + adjustments[difficulty];
  }

  private static validateActionTiming(
    actions: CombatActionValidation[],
    expectedDuration: number,
    errors: string[]
  ): boolean {
    if (actions.length === 0) return true;

    const firstAction = actions[0];
    const lastAction = actions[actions.length - 1];

    if (!firstAction || !lastAction) return true;

    const actualDuration = (lastAction.timestamp.getTime() - firstAction.timestamp.getTime()) / 1000;

    if (Math.abs(actualDuration - expectedDuration) > 10) { // 10 second tolerance
      errors.push('Action timing does not match expected combat duration');
      return false;
    }

    return true;
  }

  private static validateActionLegitimacy(
    actions: CombatActionValidation[],
    errors: string[]
  ): boolean {
    // Check for impossible action sequences
    return true;
  }

  private static detectExploitativePatterns(
    actions: CombatActionValidation[],
    warnings: string[]
  ): boolean {
    // Pattern recognition for exploits like rapid item usage, etc.
    return false;
  }
}