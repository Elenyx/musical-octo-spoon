// Inventory command
// View and manage player inventory items

import { SlashCommandBuilder, ChatInputCommandInteraction, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, StringSelectMenuBuilder } from 'discord.js';
import { InventoryRepositoryImpl } from '../../database/repositories/inventory-repository';
import { UserRepositoryImpl } from '../../database/repositories/user-repository';
import prisma from '../../database/client';
import { EMBED_COLORS } from '../../utils/formatters/embed-builder';
import { logger } from '../../utils/logger';

const inventoryRepository = new InventoryRepositoryImpl(prisma);
const userRepository = new UserRepositoryImpl(prisma);

export const inventoryCommand = {
  data: new SlashCommandBuilder()
    .setName('inventory')
    .setDescription('View and manage your inventory')
    .addStringOption(option =>
      option.setName('filter')
        .setDescription('Filter items by type')
        .setRequired(false)
        .addChoices(
          { name: 'All Items', value: 'all' },
          { name: 'Resources', value: 'resource' },
          { name: 'Consumables', value: 'consumable' },
          { name: 'Tools', value: 'tool' },
          { name: 'Equipment', value: 'equipment' }
        )
    )
    .addStringOption(option =>
      option.setName('sort')
        .setDescription('Sort items by')
        .setRequired(false)
        .addChoices(
          { name: 'Name (A-Z)', value: 'name_asc' },
          { name: 'Name (Z-A)', value: 'name_desc' },
          { name: 'Quantity (High)', value: 'quantity_desc' },
          { name: 'Quantity (Low)', value: 'quantity_asc' },
          { name: 'Recently Acquired', value: 'recent' },
          { name: 'Rarity', value: 'rarity' }
        )
    ),

  cooldown: 3, // 3 second cooldown

  async execute(interaction: ChatInputCommandInteraction) {
    try {
  const { safeDeferReply } = await import('../../utils/interaction-helpers');
  await safeDeferReply(interaction as any);

      const userId = interaction.user.id;
      const filter = interaction.options.getString('filter') || 'all';
      const sort = interaction.options.getString('sort') || 'recent';

      // Get user data
      const user = await userRepository.findByDiscordId(userId);
      if (!user) {
        await interaction.editReply({
          content: '❌ User not found. Please try again.'
        });
        return;
      }

      // Get inventory items
      let items = await inventoryRepository.findByUserId(userId);

      // Apply filter
      if (filter !== 'all') {
        items = items.filter(item => item.type === filter);
      }

      // Apply sorting
      items = this.sortItems(items, sort);

      if (items.length === 0) {
        const embed = new EmbedBuilder()
          .setTitle('📦 Your Inventory')
          .setDescription('Your inventory is empty!')
          .setColor(EMBED_COLORS.INFO)
          .setFooter({
            text: 'Start exploring and mining to collect items',
            iconURL: interaction.user.displayAvatarURL()
          });

        await interaction.editReply({ embeds: [embed] });
        return;
      }

      // Group items by type for better organization
      const groupedItems = this.groupItemsByType(items);

      // Create inventory embed
      const embed = new EmbedBuilder()
        .setTitle('📦 Your Inventory')
        .setDescription(`**Total Items:** ${items.length}\n**Total Value:** ${this.calculateTotalValue(items).toLocaleString()} credits`)
        .setColor(EMBED_COLORS.ECONOMY)
        .setFooter({
          text: `Filter: ${filter} | Sort: ${sort.replace('_', ' ')}`,
          iconURL: interaction.user.displayAvatarURL()
        });

      // Add item categories
      let itemCount = 0;
      const maxItemsPerCategory = 5;

      for (const [category, categoryItems] of Object.entries(groupedItems)) {
        if (itemCount >= 15) break; // Limit total items shown

        const displayItems = categoryItems.slice(0, maxItemsPerCategory);
        const itemList = displayItems.map(item => {
          const qualityEmoji = this.getQualityEmoji(item.quality);
          const durabilityText = item.durability && item.maxDurability
            ? ` (${item.durability}/${item.maxDurability})`
            : '';
          return `${qualityEmoji} **${item.name}** x${item.quantity}${durabilityText}`;
        }).join('\n');

        if (itemList) {
          embed.addFields({
            name: `${this.getCategoryEmoji(category)} ${category.charAt(0).toUpperCase() + category.slice(1)} (${categoryItems.length})`,
            value: itemList,
            inline: true
          });
          itemCount += displayItems.length;
        }
      }

      // Add summary statistics
      const stats = this.generateInventoryStats(items);
      embed.addFields({
        name: '📊 Inventory Stats',
        value: stats,
        inline: false
      });

      // Create filter/sort options
      const filterOptions = [
        { label: 'All Items', value: 'filter_all', emoji: '📦' },
        { label: 'Resources', value: 'filter_resource', emoji: '⛏️' },
        { label: 'Consumables', value: 'filter_consumable', emoji: '🧪' },
        { label: 'Tools', value: 'filter_tool', emoji: '🔧' },
        { label: 'Equipment', value: 'filter_equipment', emoji: '⚔️' }
      ];

      const sortOptions = [
        { label: 'Name (A-Z)', value: 'sort_name_asc', emoji: '🔤' },
        { label: 'Quantity (High)', value: 'sort_quantity_desc', emoji: '📈' },
        { label: 'Recently Acquired', value: 'sort_recent', emoji: '🕒' },
        { label: 'Rarity', value: 'sort_rarity', emoji: '💎' }
      ];

      // Create select menus
      const filterMenu = new StringSelectMenuBuilder()
        .setCustomId('inventory_filter')
        .setPlaceholder('Filter by type')
        .addOptions(filterOptions);

      const sortMenu = new StringSelectMenuBuilder()
        .setCustomId('inventory_sort')
        .setPlaceholder('Sort by')
        .addOptions(sortOptions);

      const row1 = new ActionRowBuilder<StringSelectMenuBuilder>()
        .addComponents(filterMenu);

      const row2 = new ActionRowBuilder<StringSelectMenuBuilder>()
        .addComponents(sortMenu);

      const row3 = new ActionRowBuilder<ButtonBuilder>()
        .addComponents(
          new ButtonBuilder()
            .setCustomId('inventory_use_item')
            .setLabel('🔧 Use Item')
            .setStyle(ButtonStyle.Primary),
          new ButtonBuilder()
            .setCustomId('inventory_sell_item')
            .setLabel('💰 Sell Item')
            .setStyle(ButtonStyle.Success),
          new ButtonBuilder()
            .setCustomId('inventory_equip_item')
            .setLabel('⚔️ Equip Item')
            .setStyle(ButtonStyle.Secondary)
        );

      await interaction.editReply({
        embeds: [embed],
        components: [row1, row2, row3]
      });

    } catch (error) {
      logger.error('Inventory command error:', error);
      await interaction.editReply({
        content: '❌ Failed to load inventory. Please try again.'
      });
    }
  },

  sortItems(items: any[], sortBy: string): any[] {
    switch (sortBy) {
      case 'name_asc':
        return items.sort((a, b) => a.name.localeCompare(b.name));
      case 'name_desc':
        return items.sort((a, b) => b.name.localeCompare(a.name));
      case 'quantity_desc':
        return items.sort((a, b) => b.quantity - a.quantity);
      case 'quantity_asc':
        return items.sort((a, b) => a.quantity - b.quantity);
      case 'recent':
        return items.sort((a, b) => b.acquiredAt.getTime() - a.acquiredAt.getTime());
      case 'rarity':
        const rarityOrder: Record<string, number> = { 'common': 1, 'uncommon': 2, 'rare': 3, 'epic': 4, 'legendary': 5, 'mythical': 6 };
        return items.sort((a, b) => (rarityOrder[a.quality] || 0) - (rarityOrder[b.quality] || 0));
      default:
        return items;
    }
  },

  groupItemsByType(items: any[]): Record<string, any[]> {
    return items.reduce((groups, item) => {
      const type = item.type || 'misc';
      if (!groups[type]) {
        groups[type] = [];
      }
      groups[type].push(item);
      return groups;
    }, {});
  },

  getQualityEmoji(quality: string): string {
    switch (quality?.toLowerCase()) {
      case 'common': return '⚪';
      case 'uncommon': return '🟢';
      case 'rare': return '🔵';
      case 'epic': return '🟣';
      case 'legendary': return '🟡';
      case 'mythical': return '🔴';
      default: return '⚫';
    }
  },

  getCategoryEmoji(category: string): string {
    switch (category) {
      case 'resource': return '⛏️';
      case 'consumable': return '🧪';
      case 'tool': return '🔧';
      case 'equipment': return '⚔️';
      case 'misc': return '📦';
      default: return '📦';
    }
  },

  calculateTotalValue(items: any[]): number {
    // This would need actual item pricing data
    // For now, return a placeholder calculation
    return items.reduce((total, item) => {
      const baseValue = 10; // Placeholder
      return total + (item.quantity * baseValue);
    }, 0);
  },

  generateInventoryStats(items: any[]): string {
    const totalItems = items.length;
    const totalQuantity = items.reduce((sum, item) => sum + item.quantity, 0);
    const uniqueItems = new Set(items.map(item => item.itemId)).size;

    const qualityCounts = items.reduce((counts, item) => {
      counts[item.quality] = (counts[item.quality] || 0) + 1;
      return counts;
    }, {});

    const mostCommonQuality = Object.entries(qualityCounts)
      .sort(([, a], [, b]) => (b as number) - (a as number))[0]?.[0] || 'none';

    return [
      `**Total Items:** ${totalItems}`,
      `**Unique Items:** ${uniqueItems}`,
      `**Total Quantity:** ${totalQuantity}`,
      `**Most Common:** ${mostCommonQuality}`
    ].join(' • ');
  }
};

export default inventoryCommand;