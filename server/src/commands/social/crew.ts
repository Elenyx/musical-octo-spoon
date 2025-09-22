import {
  SlashCommandBuilder,
  ChatInputCommandInteraction,
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  StringSelectMenuBuilder,
  ComponentType
} from 'discord.js';
import { logger } from '../../utils/logger';
import { EMBED_COLORS } from '../../utils/formatters/embed-builder';

export default {
  data: new SlashCommandBuilder()
    .setName('crew')
    .setDescription('Manage your ship crew and hire crew members')
    .addSubcommand(subcommand =>
      subcommand
        .setName('hire')
        .setDescription('Hire a new crew member')
        .addStringOption(option =>
          option.setName('role')
            .setDescription('Crew role to hire')
            .setRequired(true)
            .addChoices(
              { name: 'Pilot', value: 'pilot' },
              { name: 'Engineer', value: 'engineer' },
              { name: 'Navigator', value: 'navigator' },
              { name: 'Gunner', value: 'gunner' },
              { name: 'Medic', value: 'medic' },
              { name: 'Scientist', value: 'scientist' }
            ))
        .addIntegerOption(option =>
          option.setName('ship_id')
            .setDescription('Ship ID to assign crew to (optional)')
            .setRequired(false)))
    .addSubcommand(subcommand =>
      subcommand
        .setName('view')
        .setDescription('View your crew members')
        .addIntegerOption(option =>
          option.setName('ship_id')
            .setDescription('View crew for specific ship (optional)')
            .setRequired(false)))
    .addSubcommand(subcommand =>
      subcommand
        .setName('assign')
        .setDescription('Assign crew member to a ship')
        .addIntegerOption(option =>
          option.setName('crew_id')
            .setDescription('Crew member ID')
            .setRequired(true))
        .addIntegerOption(option =>
          option.setName('ship_id')
            .setDescription('Ship ID to assign to')
            .setRequired(true)))
    .addSubcommand(subcommand =>
      subcommand
        .setName('unassign')
        .setDescription('Unassign crew member from ship')
        .addIntegerOption(option =>
          option.setName('crew_id')
            .setDescription('Crew member ID')
            .setRequired(true)))
    .addSubcommand(subcommand =>
      subcommand
        .setName('upgrade')
        .setDescription('Upgrade a crew member\'s skills')
        .addIntegerOption(option =>
          option.setName('crew_id')
            .setDescription('Crew member ID')
            .setRequired(true))
        .addStringOption(option =>
          option.setName('skill')
            .setDescription('Skill to upgrade')
            .setRequired(true)
            .addChoices(
              { name: 'Combat', value: 'combat' },
              { name: 'Engineering', value: 'engineering' },
              { name: 'Navigation', value: 'navigation' },
              { name: 'Medical', value: 'medical' },
              { name: 'Science', value: 'science' }
            )))
    .addSubcommand(subcommand =>
      subcommand
        .setName('fire')
        .setDescription('Fire a crew member')
        .addIntegerOption(option =>
          option.setName('crew_id')
            .setDescription('Crew member ID to fire')
            .setRequired(true))),

  cooldown: 3,

  async execute(interaction: ChatInputCommandInteraction) {
    try {
      const subcommand = interaction.options.getSubcommand();

      switch (subcommand) {
        case 'hire':
          await handleHireCrew(interaction);
          break;
        case 'view':
          await handleViewCrew(interaction);
          break;
        case 'assign':
          await handleAssignCrew(interaction);
          break;
        case 'unassign':
          await handleUnassignCrew(interaction);
          break;
        case 'upgrade':
          await handleUpgradeCrew(interaction);
          break;
        case 'fire':
          await handleFireCrew(interaction);
          break;
        default:
          await interaction.reply({
            content: '❌ Unknown crew subcommand.',
            ephemeral: true
          });
      }
    } catch (error) {
      logger.error('Crew command error:', error);
      const errorMessage = error instanceof Error ? error.message : 'An unexpected error occurred.';

      if (interaction.deferred) {
        const { safeEditReply } = await import('../../utils/interaction-helpers');
        await safeEditReply(interaction as any, { content: `❌ ${errorMessage}` });
      } else {
        await interaction.reply({
          content: `❌ ${errorMessage}`,
          ephemeral: true
        });
      }
    }
  }
};

// Placeholder implementations - will be implemented when services are ready
async function handleHireCrew(interaction: ChatInputCommandInteraction) {
  const { safeDeferReply } = await import('../../utils/interaction-helpers');
  await safeDeferReply(interaction as any);

  const role = interaction.options.getString('role', true);

  const embed = new EmbedBuilder()
    .setTitle(`👥 Hire ${role.charAt(0).toUpperCase() + role.slice(1)}`)
    .setColor(EMBED_COLORS.SUCCESS)
    .setDescription('🏗️ Crew management system is currently under development!')
    .addFields([
      { name: '📊 Coming Soon', value: 'Crew hiring and management will be available soon!', inline: false }
    ]);

  const { safeEditReply: safeEditReply2 } = await import('../../utils/interaction-helpers');
  await safeEditReply2(interaction as any, { embeds: [embed] });
}

async function handleViewCrew(interaction: ChatInputCommandInteraction) {
  const { safeDeferReply: safeDeferReply2 } = await import('../../utils/interaction-helpers');
  await safeDeferReply2(interaction as any);

  const embed = new EmbedBuilder()
    .setTitle('👥 Your Crew')
    .setColor(EMBED_COLORS.INFO)
    .setDescription('🏗️ Crew management system is currently under development!')
    .addFields([
      { name: '📊 Coming Soon', value: 'Crew viewing and management will be available soon!', inline: false }
    ]);

  await interaction.editReply({ embeds: [embed] });
}

async function handleAssignCrew(interaction: ChatInputCommandInteraction) {
  const { safeDeferReply: safeDeferReply3 } = await import('../../utils/interaction-helpers');
  await safeDeferReply3(interaction as any);

  const embed = new EmbedBuilder()
    .setTitle('👥 Assign Crew')
    .setColor(EMBED_COLORS.SUCCESS)
    .setDescription('🏗️ Crew management system is currently under development!')
    .addFields([
      { name: '📊 Coming Soon', value: 'Crew assignment will be available soon!', inline: false }
    ]);

  await interaction.editReply({ embeds: [embed] });
}

async function handleUnassignCrew(interaction: ChatInputCommandInteraction) {
  const { safeDeferReply: safeDeferReply4 } = await import('../../utils/interaction-helpers');
  await safeDeferReply4(interaction as any);

  const embed = new EmbedBuilder()
    .setTitle('👥 Unassign Crew')
    .setColor(EMBED_COLORS.WARNING)
    .setDescription('🏗️ Crew management system is currently under development!')
    .addFields([
      { name: '📊 Coming Soon', value: 'Crew unassignment will be available soon!', inline: false }
    ]);

  await interaction.editReply({ embeds: [embed] });
}

async function handleUpgradeCrew(interaction: ChatInputCommandInteraction) {
  const { safeDeferReply: safeDeferReply5 } = await import('../../utils/interaction-helpers');
  await safeDeferReply5(interaction as any);

  const embed = new EmbedBuilder()
    .setTitle('⬆️ Upgrade Crew')
    .setColor(EMBED_COLORS.EXPLORATION)
    .setDescription('🏗️ Crew management system is currently under development!')
    .addFields([
      { name: '📊 Coming Soon', value: 'Crew upgrades will be available soon!', inline: false }
    ]);

  await interaction.editReply({ embeds: [embed] });
}

async function handleFireCrew(interaction: ChatInputCommandInteraction) {
  const { safeDeferReply: safeDeferReply6 } = await import('../../utils/interaction-helpers');
  await safeDeferReply6(interaction as any);

  const embed = new EmbedBuilder()
    .setTitle('👢 Fire Crew Member')
    .setColor(EMBED_COLORS.ERROR)
    .setDescription('🏗️ Crew management system is currently under development!')
    .addFields([
      { name: '📊 Coming Soon', value: 'Crew firing will be available soon!', inline: false }
    ]);

  await interaction.editReply({ embeds: [embed] });
}