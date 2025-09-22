// Ship AI command
// Interact with your ship's AI companion

import {
  SlashCommandBuilder,
  ChatInputCommandInteraction,
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle
} from 'discord.js';
import { ShipRepositoryImpl } from '../../database/repositories/ship-repository';
import { AIPersonalityService } from '../../services/ship/ai-personality';
import { logger } from '../../utils/logger';

export const aiCommand = {
  data: new SlashCommandBuilder()
    .setName('ai')
    .setDescription('Interact with your ship\'s AI companion')
    .addStringOption(option =>
      option.setName('action')
        .setDescription('What to ask the AI')
        .setRequired(false)
        .addChoices(
          { name: 'Status Report', value: 'status' },
          { name: 'Navigation Help', value: 'navigation' },
          { name: 'Combat Analysis', value: 'combat' },
          { name: 'Maintenance Check', value: 'maintenance' },
          { name: 'Random Chat', value: 'chat' }
        ))
    .addStringOption(option =>
      option.setName('message')
        .setDescription('Custom message to the AI')
        .setRequired(false)),

  async execute(interaction: ChatInputCommandInteraction): Promise<any> {
    try {
      const userId = interaction.user.id;
      const action = interaction.options.getString('action');
      const customMessage = interaction.options.getString('message');

      // Get user's active ship
      const shipRepository = new ShipRepositoryImpl(await import('../../database/client').then(m => m.prisma));
      const ship = await shipRepository.getUserActiveShip(userId);

      if (!ship) {
        return await interaction.reply({
          content: '❌ You don\'t have an active ship. Use `/ship` commands to manage your fleet.',
          ephemeral: true
        });
      }

      const aiService = new AIPersonalityService(shipRepository);
      const personality = await aiService.getShipAI(ship.id);

      if (!personality) {
        return await interaction.reply({
          content: '❌ Your ship doesn\'t have an AI companion yet.',
          ephemeral: true
        });
      }

      let context: 'greeting' | 'battle' | 'discovery' | 'maintenance' | 'idle' = 'idle';
      let responseMessage = '';

      if (customMessage) {
        // Custom interaction
        responseMessage = await aiService.getReaction(ship.id, customMessage);
        context = 'idle'; // Default context for custom messages
      } else if (action) {
        // Predefined actions
        switch (action) {
          case 'status':
            context = 'idle';
            responseMessage = `Ship status: ${ship.health}/${ship.maxHealth} HP, ${ship.fuel}/${ship.maxFuel} fuel, ${ship.currentCargo}/${ship.cargoCapacity} cargo capacity.`;
            break;
          case 'navigation':
            context = 'discovery';
            break;
          case 'combat':
            context = 'battle';
            break;
          case 'maintenance':
            context = 'maintenance';
            break;
          case 'chat':
            context = 'idle';
            break;
          default:
            context = 'idle';
        }

        if (!customMessage) {
          const aiResponse = await aiService.generateResponse(ship.id, context);
          responseMessage = aiResponse?.response || 'The AI seems quiet right now.';
        }
      } else {
        // Default greeting
        context = 'greeting';
        const aiResponse = await aiService.generateResponse(ship.id, context);
        responseMessage = aiResponse?.response || 'Greetings, Captain.';
      }

      // Create embed
      const embed = new EmbedBuilder()
        .setTitle(`🤖 ${personality.name} - ${ship.name}'s AI`)
        .setDescription(responseMessage)
        .addFields(
          { name: 'AI Personality', value: personality.personality.charAt(0).toUpperCase() + personality.personality.slice(1), inline: true },
          { name: 'Traits', value: personality.traits.join(', '), inline: true },
          { name: 'Mood', value: getMoodEmoji(context), inline: true }
        )
        .setColor(getMoodColor(context))
        .setFooter({ text: `Ship: ${ship.name} (${ship.type})` });

      // Create interaction buttons
      const buttons = new ActionRowBuilder<ButtonBuilder>()
        .addComponents(
          new ButtonBuilder()
            .setCustomId('ai_status')
            .setLabel('Status')
            .setStyle(ButtonStyle.Secondary)
            .setEmoji('📊'),
          new ButtonBuilder()
            .setCustomId('ai_chat')
            .setLabel('Chat')
            .setStyle(ButtonStyle.Primary)
            .setEmoji('💬'),
          new ButtonBuilder()
            .setCustomId('ai_help')
            .setLabel('Help')
            .setStyle(ButtonStyle.Secondary)
            .setEmoji('❓')
        );

      return await interaction.reply({
        embeds: [embed],
        components: [buttons]
      });

    } catch (error) {
      logger.error('Error in AI command', { error, userId: interaction.user.id });
      await interaction.reply({
        content: '❌ An error occurred while communicating with your ship\'s AI.',
        ephemeral: true
      });
    }
  }
};

function getMoodEmoji(context: string): string {
  switch (context) {
    case 'greeting': return '😊';
    case 'battle': return '😠';
    case 'discovery': return '🤔';
    case 'maintenance': return '🛠️';
    case 'idle': return '😴';
    default: return '😐';
  }
}

function getMoodColor(context: string): number {
  switch (context) {
    case 'greeting': return 0x00ff00;
    case 'battle': return 0xff0000;
    case 'discovery': return 0x3498db;
    case 'maintenance': return 0xffa500;
    case 'idle': return 0x666666;
    default: return 0x9b59b6;
  }
}