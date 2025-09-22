import { handleButtonInteraction, handleSelectMenuInteraction } from '../../src/utils/interaction-handler';
import { logger } from '../../src/utils/logger';

// Mock the logger
jest.mock('../../src/utils/logger');

describe('Interaction Handler Error Scenarios', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('Button Interaction Error Handling', () => {
    test('should handle unknown button customId gracefully', async () => {
      const mockInteraction = global.testUtils.createMockInteraction('button', 'unknown_button_123');

      await handleButtonInteraction(mockInteraction);

      expect(mockInteraction.reply).toHaveBeenCalledWith({
        content: '❌ Unknown button interaction.',
        flags: 64
      });
      expect(logger.error).not.toHaveBeenCalled();
    });

    test('should handle malformed customId gracefully', async () => {
      const mockInteraction = global.testUtils.createMockInteraction('button', '');

      await handleButtonInteraction(mockInteraction);

      expect(mockInteraction.reply).toHaveBeenCalledWith({
        content: '❌ Unknown button interaction.',
        flags: 64
      });
    });

    test('should handle scan button with invalid coordinates', async () => {
      const mockInteraction = global.testUtils.createMockInteraction('button', 'scan_invalid_coords');

      await handleButtonInteraction(mockInteraction);

      expect(mockInteraction.reply).toHaveBeenCalledWith({
        content: '❌ Invalid sector coordinates.',
        flags: 64
      });
    });

    test('should handle map navigation with missing direction', async () => {
      const mockInteraction = global.testUtils.createMockInteraction('button', 'map_nav__0_0_0');

      await handleButtonInteraction(mockInteraction);

      expect(mockInteraction.reply).toHaveBeenCalled();
      // Should handle undefined direction gracefully
    });

    test('should handle inventory button with invalid user ID', async () => {
      const mockInteraction = global.testUtils.createMockInteraction('button', 'inventory__invalid_action');

      await handleButtonInteraction(mockInteraction);

      expect(mockInteraction.reply).toHaveBeenCalled();
    });

    test('should handle achievements button with unknown action', async () => {
      const mockInteraction = global.testUtils.createMockInteraction('button', 'achievements_unknown_123');

      await handleButtonInteraction(mockInteraction);

      expect(mockInteraction.reply).toHaveBeenCalled();
    });

    test('should handle shop button with malformed parameters', async () => {
      const mockInteraction = global.testUtils.createMockInteraction('button', 'shop_malformed_params');

      await handleButtonInteraction(mockInteraction);

      expect(mockInteraction.reply).toHaveBeenCalled();
    });

    test('should handle market button with invalid parameters', async () => {
      const mockInteraction = global.testUtils.createMockInteraction('button', 'market_invalid_params');

      await handleButtonInteraction(mockInteraction);

      expect(mockInteraction.reply).toHaveBeenCalled();
    });

    test('should handle trade button with missing data', async () => {
      const mockInteraction = global.testUtils.createMockInteraction('button', 'trade_missing_data');

      await handleButtonInteraction(mockInteraction);

      expect(mockInteraction.reply).toHaveBeenCalled();
    });
  });

  describe('Select Menu Interaction Error Handling', () => {
    test('should handle unknown select menu customId gracefully', async () => {
      const mockInteraction = global.testUtils.createMockInteraction('selectMenu', 'unknown_menu_123');

      await handleSelectMenuInteraction(mockInteraction);

      expect(mockInteraction.reply).toHaveBeenCalledWith({
        content: '❌ Unknown select menu interaction.',
        flags: 64
      });
    });

    test('should handle shop select menu with no selection', async () => {
      const mockInteraction = global.testUtils.createMockInteraction('selectMenu', 'shop_purchase_item');
      mockInteraction.values = []; // No selection

      await handleSelectMenuInteraction(mockInteraction);

      expect(mockInteraction.reply).toHaveBeenCalledWith({
        content: '❌ No item selected.',
        flags: 64
      });
    });

    test('should handle market select menu with no selection', async () => {
      const mockInteraction = global.testUtils.createMockInteraction('selectMenu', 'market_browse');
      mockInteraction.values = []; // No selection

      await handleSelectMenuInteraction(mockInteraction);

      expect(mockInteraction.reply).toHaveBeenCalledWith({
        content: '❌ No item selected.',
        flags: 64
      });
    });

    test('should handle inventory select menu with no selection', async () => {
      const mockInteraction = global.testUtils.createMockInteraction('selectMenu', 'inventory_filter');
      mockInteraction.values = []; // No selection

      await handleSelectMenuInteraction(mockInteraction);

      expect(mockInteraction.reply).toHaveBeenCalledWith({
        content: '❌ No option selected.',
        flags: 64
      });
    });

    test('should handle achievements select menu with no selection', async () => {
      const mockInteraction = global.testUtils.createMockInteraction('selectMenu', 'achievements_category');
      mockInteraction.values = []; // No selection

      await handleSelectMenuInteraction(mockInteraction);

      expect(mockInteraction.reply).toHaveBeenCalledWith({
        content: '❌ No category selected.',
        flags: 64
      });
    });

    test('should handle malformed select menu values', async () => {
      const mockInteraction = global.testUtils.createMockInteraction('selectMenu', 'shop_purchase_item');
      mockInteraction.values = ['malformed_value'];

      await handleSelectMenuInteraction(mockInteraction);

      // Should handle gracefully without throwing
      expect(mockInteraction.reply).toHaveBeenCalled();
    });
  });

  describe('General Error Handling', () => {
    test('should handle interaction reply failures gracefully', async () => {
      const mockInteraction = global.testUtils.createMockInteraction('button', 'scan_1_2_3');
      mockInteraction.reply.mockRejectedValue(new Error('Discord API Error'));

      await handleButtonInteraction(mockInteraction);
      expect(logger.error).toHaveBeenCalledWith('Button interaction error:', expect.any(Error));
    });

    test('should handle select menu reply failures gracefully', async () => {
      const mockInteraction = global.testUtils.createMockInteraction('selectMenu', 'shop_purchase_item');
      mockInteraction.values = ['buy_item1_100'];
      mockInteraction.reply.mockRejectedValue(new Error('Discord API Error'));

      await handleSelectMenuInteraction(mockInteraction);
      expect(logger.error).toHaveBeenCalledWith('Select menu interaction error:', expect.any(Error));
    });

    test('should handle non-repliable interactions', async () => {
      const mockInteraction = global.testUtils.createMockInteraction('button', 'scan_1_2_3');
      mockInteraction.isRepliable = () => false;

      await handleButtonInteraction(mockInteraction);

      expect(mockInteraction.reply).not.toHaveBeenCalled();
    });
  });

  describe('Parameter Parsing Edge Cases', () => {
    test('should handle empty parameter arrays', async () => {
      const mockInteraction = global.testUtils.createMockInteraction('button', 'scan');

      await handleButtonInteraction(mockInteraction);

      expect(mockInteraction.reply).toHaveBeenCalledWith({
        content: '❌ Invalid sector coordinates.',
        flags: 64
      });
    });

    test('should handle parameters with special characters', async () => {
      const mockInteraction = global.testUtils.createMockInteraction('button', 'scan_special_@_chars');

      await handleButtonInteraction(mockInteraction);

      expect(mockInteraction.reply).toHaveBeenCalled();
    });

    test('should handle extremely long customIds', async () => {
      const longCustomId = 'scan_' + 'x'.repeat(100);
      const mockInteraction = global.testUtils.createMockInteraction('button', longCustomId);

      await handleButtonInteraction(mockInteraction);

      expect(mockInteraction.reply).toHaveBeenCalled();
    });

    test('should handle numeric parameters that are not valid coordinates', async () => {
      const mockInteraction = global.testUtils.createMockInteraction('button', 'scan_abc_def_ghi');

      await handleButtonInteraction(mockInteraction);

      expect(mockInteraction.reply).toHaveBeenCalledWith({
        content: '❌ Invalid sector coordinates.',
        flags: 64
      });
    });
  });
});
