// Shop command
// Browse and purchase items from NPC shops

import { SlashCommandBuilder, ChatInputCommandInteraction, EmbedBuilder, ActionRowBuilder, StringSelectMenuBuilder, ButtonBuilder, ButtonStyle } from 'discord.js';
import { ShopManager } from '../../services/economy/shop-manager';
import { UserRepositoryImpl } from '../../database/repositories/user-repository';
import prisma from '../../database/client';
import { EMBED_COLORS } from '../../utils/formatters/embed-builder';
import { EMOJIS } from '../../utils/constants/emojis';
import { logger } from '../../utils/logger';

const shopManager = new ShopManager();
const userRepository = new UserRepositoryImpl(prisma);

export const shopCommand = {
  data: new SlashCommandBuilder()
    .setName('shop')
    .setDescription('Browse and purchase items from NPC shops')
    .addStringOption(option =>
      option.setName('shop')
        .setDescription('Which shop to browse')
        .setRequired(false)
        .addChoices(
          { name: 'General Store', value: 'general_store' },
          { name: 'Mining Supplies', value: 'mining_shop' },
          { name: 'Fuel Station', value: 'fuel_station' }
        )
    ),

  cooldown: 3, // 3 second cooldown

  async execute(interaction: ChatInputCommandInteraction) {
    try {
  const { safeDeferReply } = await import('../../utils/interaction-helpers');
  await safeDeferReply(interaction as any);

      const userId = interaction.user.id;
      const selectedShop = interaction.options.getString('shop') || 'general_store';

      // Get user data for balance check
      let user = await userRepository.findByDiscordId(userId);
      if (!user) {
        user = await userRepository.create({
          discordId: userId,
          username: interaction.user.username
        });
      }

      const shop = shopManager.getShop(selectedShop);
      if (!shop) {
        await interaction.editReply({
          content: '❌ Shop not found. Please try again.'
        });
        return;
      }

      const shopItems = shopManager.getShopItems(selectedShop);
      if (!shopItems || shopItems.length === 0) {
        await interaction.editReply({
          content: `❌ ${shop.name} is currently out of stock.`
        });
        return;
      }

      // Create shop embed
      const embed = new EmbedBuilder()
        .setTitle(`${EMOJIS.shopProfile} ${shop.name}`)
        .setDescription(`${shop.location}\n\n${EMOJIS.nexiumCredits} Your Credits: ${user.credits.toLocaleString()}`)
        .setColor(EMBED_COLORS.ECONOMY)
        .setFooter({ text: 'Select an item to purchase' });

      // Add items to embed
      const itemFields = shopItems.slice(0, 8).map(item => {
        let emoji = '';
        if (item.name.toLowerCase().includes('fuel cell')) emoji = EMOJIS.fuelCell;
        else if (item.name.toLowerCase().includes('repair kit')) emoji = EMOJIS.repairKit;
        else if (item.name.toLowerCase().includes('iron ore')) emoji = EMOJIS.ironOre;
        else if (item.name.toLowerCase().includes('fuel')) emoji = EMOJIS.fuel;
        else if (item.name.toLowerCase().includes('energy')) emoji = EMOJIS.energy;
        else if (item.name.toLowerCase().includes('credit')) emoji = EMOJIS.nexiumCredits;
        // Add more as needed
        return {
          name: `${emoji} ${item.name} (${item.stock} in stock)`,
          value: `Buy: ${item.buyPrice.toLocaleString()} credits\n${item.description}`,
          inline: true
        };
      });

      embed.addFields(itemFields);

      // Create select menu for items
      const itemOptions = shopItems.slice(0, 25).map(item => ({
        label: `${item.name} - ${item.buyPrice.toLocaleString()} credits`,
        description: `${item.description} (${item.stock} available)`,
        value: `buy_${item.id}_${item.buyPrice}`
      }));

      const selectMenu = new StringSelectMenuBuilder()
        .setCustomId(`shop_purchase_${selectedShop}`)
        .setPlaceholder('Choose an item to purchase')
        .addOptions(itemOptions);

      const row = new ActionRowBuilder<StringSelectMenuBuilder>()
        .addComponents(selectMenu);

      await interaction.editReply({
        embeds: [embed],
        components: [row]
      });

    } catch (error) {
      logger.error('Shop command error:', error);
      await interaction.editReply({
        content: '❌ Failed to load shop. Please try again.'
      });
    }
  }
};

export default shopCommand;