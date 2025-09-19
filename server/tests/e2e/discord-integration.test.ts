// End-to-end Discord interaction tests
// Tests complete user journeys through the Discord bot interface

import { ButtonInteraction, StringSelectMenuInteraction } from 'discord.js';
import { handleButtonInteraction, handleSelectMenuInteraction } from '../../src/utils/interaction-handler';

// Access testUtils from global scope
const { testUtils } = global as any;

describe('End-to-End Discord Integration Tests', () => {
  describe('Complete User Journey: Exploration Flow', () => {
    test('should complete full exploration workflow from scan to mine', async () => {
      // Step 1: User initiates scan
      const scanInteraction = testUtils.createMockInteraction('button', 'scan_sector-123') as ButtonInteraction;

      await handleButtonInteraction(scanInteraction);

      expect(scanInteraction.deferUpdate).toHaveBeenCalled();
      expect(scanInteraction.editReply).toHaveBeenCalledWith(
        expect.objectContaining({
          embeds: expect.arrayContaining([
            expect.objectContaining({
              title: expect.stringContaining('Sector Scan')
            })
          ])
        })
      );

      // Step 2: User mines discovered resources
      const mineInteraction = testUtils.createMockInteraction('button', 'mine_sector-123') as ButtonInteraction;

      await handleButtonInteraction(mineInteraction);

      expect(mineInteraction.deferUpdate).toHaveBeenCalled();
      expect(mineInteraction.editReply).toHaveBeenCalledWith(
        expect.objectContaining({
          embeds: expect.arrayContaining([
            expect.objectContaining({
              title: expect.stringContaining('Mining Results')
            })
          ])
        })
      );
    });
  });

  describe('Complete User Journey: Economy Flow', () => {
    test('should complete full shop purchase workflow', async () => {
      // Step 1: User browses shop
      const shopBrowseInteraction = testUtils.createMockInteraction('selectMenu', 'shop_category') as StringSelectMenuInteraction;
      shopBrowseInteraction.values = ['fuel'];

      await handleSelectMenuInteraction(shopBrowseInteraction);

      expect(shopBrowseInteraction.deferUpdate).toHaveBeenCalled();

      // Step 2: User purchases item
      const purchaseInteraction = testUtils.createMockInteraction('button', 'shop_purchase_fuel-cell') as ButtonInteraction;

      await handleButtonInteraction(purchaseInteraction);

      expect(purchaseInteraction.deferUpdate).toHaveBeenCalled();
    });
  });

  describe('Error Recovery and Resilience', () => {
    test('should handle invalid button interactions gracefully', async () => {
      const invalidInteraction = testUtils.createMockInteraction('button', 'invalid_action') as ButtonInteraction;

      await handleButtonInteraction(invalidInteraction);

      expect(invalidInteraction.deferUpdate).toHaveBeenCalled();
      expect(invalidInteraction.editReply).toHaveBeenCalledWith(
        expect.objectContaining({
          embeds: expect.arrayContaining([
            expect.objectContaining({
              description: expect.stringContaining('Unknown')
            })
          ])
        })
      );
    });
  });
});
