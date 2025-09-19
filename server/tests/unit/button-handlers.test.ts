// Unit tests for button handler functions
// Tests individual button handlers in isolation

import { ButtonInteraction } from 'discord.js';
import { handleScanButton, handleMineButton } from '../../src/components/buttons/exploration-buttons';
import { handleMarketBuyButton, handleMarketViewButton } from '../../src/components/buttons/market-buttons';

// Mock dependencies
jest.mock('../../src/database/repositories/user-repository');
jest.mock('../../src/database/repositories/ship-repository');
jest.mock('../../src/database/repositories/market-repository');
jest.mock('../../src/services/exploration/sector-manager');
jest.mock('../../src/services/exploration/discovery-engine');
jest.mock('../../src/cache/button-cache');

describe('Button Handler Unit Tests', () => {
  let mockInteraction: ButtonInteraction;

  beforeEach(() => {
    mockInteraction = {
      customId: 'test_button',
      user: { id: '123456789', username: 'TestUser' },
      deferUpdate: jest.fn().mockResolvedValue(undefined),
      editReply: jest.fn().mockResolvedValue(undefined),
      reply: jest.fn().mockResolvedValue(undefined),
      followUp: jest.fn().mockResolvedValue(undefined)
    } as any;
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('Exploration Button Handlers', () => {
    describe('handleScanButton', () => {
      test('should handle invalid sector ID', async () => {
        const params: string[] = [];

        await handleScanButton(mockInteraction, params);

        expect(mockInteraction.reply).toHaveBeenCalledWith(
          expect.objectContaining({
            content: expect.stringContaining('Invalid sector ID'),
            flags: 64
          })
        );
      });

      test('should handle sector not found', async () => {
        // Mock sector manager to return null
        const { SectorManager } = require('../../src/services/exploration/sector-manager');
        SectorManager.getSectorById.mockResolvedValue(null);

        const params = ['invalid-sector'];

        await handleScanButton(mockInteraction, params);

        expect(mockInteraction.editReply).toHaveBeenCalledWith(
          expect.objectContaining({
            content: expect.stringContaining('Sector not found')
          })
        );
      });
    });

    describe('handleMineButton', () => {
      test('should handle invalid sector ID', async () => {
        const params: string[] = [];

        await handleMineButton(mockInteraction, params);

        expect(mockInteraction.reply).toHaveBeenCalledWith(
          expect.objectContaining({
            content: expect.stringContaining('Invalid sector ID'),
            flags: 64
          })
        );
      });
    });
  });

  describe('Market Button Handlers', () => {
    describe('handleMarketViewButton', () => {
      test('should handle invalid listing ID', async () => {
        const params: string[] = [];

        await handleMarketViewButton(mockInteraction, params);

        expect(mockInteraction.reply).toHaveBeenCalledWith(
          expect.objectContaining({
            content: expect.stringContaining('Invalid listing ID'),
            flags: 64
          })
        );
      });
    });

    describe('handleMarketBuyButton', () => {
      test('should handle invalid listing ID', async () => {
        const params: string[] = [];

        await handleMarketBuyButton(mockInteraction, params);

        expect(mockInteraction.reply).toHaveBeenCalledWith(
          expect.objectContaining({
            content: expect.stringContaining('Invalid listing ID'),
            flags: 64
          })
        );
      });
    });
  });
});
