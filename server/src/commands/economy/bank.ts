import { SlashCommandBuilder, ChatInputCommandInteraction, EmbedBuilder } from 'discord.js';
import prisma from '../../database/client';
import { UserRepositoryImpl } from '../../database/repositories/user-repository';
import { logger } from '../../utils/logger';

const userRepository = new UserRepositoryImpl(prisma);

export const bankCommand = {
  data: new SlashCommandBuilder()
    .setName('bank')
    .setDescription('Manage your bank (deposit/withdraw credits)')
    .addSubcommand(cmd =>
      cmd.setName('deposit')
        .setDescription('Deposit credits into your bank')
        .addIntegerOption(opt => opt.setName('amount').setDescription('Amount to deposit').setRequired(true))
    )
    .addSubcommand(cmd =>
      cmd.setName('withdraw')
        .setDescription('Withdraw credits from your bank')
        .addIntegerOption(opt => opt.setName('amount').setDescription('Amount to withdraw').setRequired(true))
    ),

  cooldown: 3,

  async execute(interaction: ChatInputCommandInteraction) {
    try {
      await interaction.deferReply({ ephemeral: true });

      const userId = interaction.user.id;
      const sub = interaction.options.getSubcommand(true);
      const amount = interaction.options.getInteger('amount', true);

      const user = await userRepository.findByDiscordId(userId);
      if (!user) {
        await interaction.editReply('User not found');
        return;
      }

      if (amount <= 0) {
        await interaction.editReply('Amount must be a positive integer');
        return;
      }

      // Prepare a reusable function to build an Embed response
      const buildBankEmbed = (title: string, wallet: number, bank: number, note?: string) => {
        const walletBankCode = `\`\`\`\nWallet: ${wallet.toLocaleString()}\nBank: ${bank.toLocaleString()}\n\`\`\``;

        const embed = new EmbedBuilder()
          .setTitle(title)
          .setColor(0x00AA88)
          .setDescription(walletBankCode);

        if (note && note.trim().length > 0) {
          embed.addFields({ name: '\u200b', value: note, inline: false });
        }

        return embed;
      };

      if (sub === 'deposit') {
        try {
          const updated = await userRepository.depositToBank(user.id, amount);
          const embed = buildBankEmbed('Deposit successful', updated.credits, (updated as any).bank ?? 0, `Deposited: ${amount.toLocaleString()} credits`);

          await interaction.editReply({ embeds: [embed] });
        } catch (err: any) {
          logger.warn('Deposit failed', err);
          await interaction.editReply({ content: 'Deposit failed: ' + (err?.message || 'unknown error') });
        }
      } else if (sub === 'withdraw') {
        try {
          const updated = await userRepository.withdrawFromBank(user.id, amount);
          const embed = buildBankEmbed('Withdraw successful', updated.credits, (updated as any).bank ?? 0, `Withdrew: ${amount.toLocaleString()} credits`);

          await interaction.editReply({ embeds: [embed] });
        } catch (err: any) {
          logger.warn('Withdraw failed', err);
          await interaction.editReply({ content: 'Withdraw failed: ' + (err?.message || 'unknown error') });
        }
      } else {
  await interaction.editReply({ content: 'Unknown bank subcommand' });
      }

    } catch (error) {
      logger.error('Bank command error', error);
      if (interaction.deferred) {
        try {
          await interaction.followUp({
            content: '❌ Bank operation failed. Please try again.',
            ephemeral: true
          }).catch(replyError => {
            logger.error('Failed to send bank error followUp:', replyError);
          });
        } catch (outerError) {
          logger.error('Failed to handle bank command error:', outerError);
        }
      }
    }
  }
};

export default bankCommand;