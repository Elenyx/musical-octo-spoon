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
import { GuildManager } from '../../services/social/guild-manager';
import { GuildRepositoryImpl } from '../../database/repositories/guild-repository';
import { UserRepositoryImpl } from '../../database/repositories/user-repository';
import { prisma } from '../../database/client';
import { createGuildEmbed, EMBED_COLORS } from '../../utils/formatters/embed-builder';
import { GAME_CONSTANTS } from '../../utils/constants';
import { logger } from '../../utils/logger';

const guildRepository = new GuildRepositoryImpl(prisma);
const userRepository = new UserRepositoryImpl(prisma);
const guildManager = new GuildManager(guildRepository, userRepository);

export default {
  data: new SlashCommandBuilder()
    .setName('guild')
    .setDescription('Manage your space corporation')
    .addSubcommand(subcommand =>
      subcommand
        .setName('create')
        .setDescription('Create a new space corporation')
        .addStringOption(option =>
          option.setName('name')
            .setDescription('Corporation name (3-50 characters)')
            .setRequired(true)
            .setMinLength(3)
            .setMaxLength(50))
        .addStringOption(option =>
          option.setName('description')
            .setDescription('Corporation description')
            .setRequired(false)
            .setMaxLength(500)))
    .addSubcommand(subcommand =>
      subcommand
        .setName('info')
        .setDescription('View corporation information')
        .addStringOption(option =>
          option.setName('name')
            .setDescription('Corporation name (leave empty for your own)')
            .setRequired(false)))
    .addSubcommand(subcommand =>
      subcommand
        .setName('join')
        .setDescription('Join a space corporation')
        .addStringOption(option =>
          option.setName('name')
            .setDescription('Corporation name to join')
            .setRequired(true)))
    .addSubcommand(subcommand =>
      subcommand
        .setName('leave')
        .setDescription('Leave your current corporation'))
    .addSubcommand(subcommand =>
      subcommand
        .setName('members')
        .setDescription('View corporation members')
        .addStringOption(option =>
          option.setName('name')
            .setDescription('Corporation name (leave empty for your own)')
            .setRequired(false)))
    .addSubcommand(subcommand =>
      subcommand
        .setName('upgrade')
        .setDescription('Upgrade your corporation (leaders only)'))
    .addSubcommand(subcommand =>
      subcommand
        .setName('contribute')
        .setDescription('Contribute credits to corporation treasury')
        .addIntegerOption(option =>
          option.setName('amount')
            .setDescription('Amount of credits to contribute')
            .setRequired(true)
            .setMinValue(1)))
    .addSubcommand(subcommand =>
      subcommand
        .setName('invite')
        .setDescription('Invite a player to your corporation (officers+)')
        .addUserOption(option =>
          option.setName('user')
            .setDescription('User to invite')
            .setRequired(true)))
    .addSubcommand(subcommand =>
      subcommand
        .setName('kick')
        .setDescription('Remove a member from corporation (officers+)')
        .addUserOption(option =>
          option.setName('user')
            .setDescription('User to remove')
            .setRequired(true))),

  cooldown: 3,

  async execute(interaction: ChatInputCommandInteraction) {
    try {
      const subcommand = interaction.options.getSubcommand();

      switch (subcommand) {
        case 'create':
          await handleCreateGuild(interaction);
          break;
        case 'info':
          await handleGuildInfo(interaction);
          break;
        case 'join':
          await handleJoinGuild(interaction);
          break;
        case 'leave':
          await handleLeaveGuild(interaction);
          break;
        case 'members':
          await handleGuildMembers(interaction);
          break;
        case 'upgrade':
          await handleUpgradeGuild(interaction);
          break;
        case 'contribute':
          await handleContribute(interaction);
          break;
        case 'invite':
          await handleInviteUser(interaction);
          break;
        case 'kick':
          await handleKickUser(interaction);
          break;
        default:
          await interaction.reply({
            content: '❌ Unknown guild subcommand.',
            ephemeral: true
          });
      }
    } catch (error) {
      logger.error('Guild command error:', error);
      const errorMessage = error instanceof Error ? error.message : 'An unexpected error occurred.';

      if (interaction.deferred) {
        await interaction.editReply({
          content: `❌ ${errorMessage}`
        });
      } else {
        await interaction.reply({
          content: `❌ ${errorMessage}`,
          ephemeral: true
        });
      }
    }
  }
};

async function handleCreateGuild(interaction: ChatInputCommandInteraction) {
  const { safeDeferReply } = await import('../../utils/interaction-helpers');
  await safeDeferReply(interaction as any);

  const userId = interaction.user.id;
  const username = interaction.user.username;
  const guildName = interaction.options.getString('name', true);
  const description = interaction.options.getString('description');

  // Check if user already has a guild
  const user = await userRepository.findByDiscordId(userId);
  if (!user) {
    throw new Error('User profile not found. Please use other commands first.');
  }

  // Check if user is already in a guild
  const existingMembership = await guildRepository.findUserMembership(userId);
  if (existingMembership) {
    throw new Error('You are already a member of a corporation. Leave your current one first.');
  }

  // Check if user has enough credits
  if (user.credits < GAME_CONSTANTS.GUILD_CREATION_COST) {
    throw new Error(`You need ${GAME_CONSTANTS.GUILD_CREATION_COST.toLocaleString()} credits to create a corporation. You have ${user.credits.toLocaleString()}.`);
  }

  // Create the guild
  const guildData: any = {
    name: guildName,
    leaderId: user.id
  };
  if (description) {
    guildData.description = description;
  }
  const guild = await guildManager.createGuild(guildData);

  // Deduct creation cost
  await userRepository.update(user.id, {
    credits: user.credits - GAME_CONSTANTS.GUILD_CREATION_COST
  });

  const embed = new EmbedBuilder()
    .setTitle('🏢 Corporation Created!')
    .setColor(EMBED_COLORS.SUCCESS)
    .setDescription(`**${guild.name}** has been established in the galaxy!`)
    .addFields([
      { name: '👑 Leader', value: username, inline: true },
      { name: '👥 Members', value: '1/50', inline: true },
      { name: '⭐ Level', value: '1', inline: true },
      { name: '💰 Treasury', value: '0 credits', inline: true },
      { name: '🏆 Reputation', value: '0', inline: true }
    ])
    .setFooter({ text: 'Use /guild info to view detailed information' });

  if (description) {
    embed.addFields({ name: '📝 Description', value: description, inline: false });
  }

  await interaction.editReply({ embeds: [embed] });
}

async function handleGuildInfo(interaction: ChatInputCommandInteraction) {
  const { safeDeferReply: safeDeferReply2 } = await import('../../utils/interaction-helpers');
  await safeDeferReply2(interaction as any);

  const userId = interaction.user.id;
  const requestedGuildName = interaction.options.getString('name');

  let guild;
  if (requestedGuildName) {
    // Look up specific guild
    guild = await guildRepository.findByName(requestedGuildName);
    if (!guild) {
      throw new Error(`Corporation "${requestedGuildName}" not found.`);
    }
  } else {
    // Get user's guild
    const membership = await guildRepository.findUserMembership(userId);
    if (!membership) {
      throw new Error('You are not a member of any corporation. Use `/guild create` to start one or `/guild join` to join an existing one.');
    }
    guild = membership.guild;
  }

  const leader = await userRepository.findById(guild.leaderId);
  const isMember = await guildRepository.isUserMember(userId, guild.id);
  const memberRole = isMember ? await guildRepository.getUserRole(userId, guild.id) : null;

  const embed = new EmbedBuilder()
    .setTitle(`🏢 ${guild.name}`)
    .setColor(EMBED_COLORS.INFO)
    .setDescription(guild.description || 'A space corporation exploring the galaxy.')
    .addFields([
      { name: '👑 Leader', value: leader?.username || 'Unknown', inline: true },
      { name: '👥 Members', value: `${guild.memberCount}/${guild.maxMembers}`, inline: true },
      { name: '⭐ Level', value: guild.level.toString(), inline: true },
      { name: '💰 Treasury', value: `${guild.treasury.toLocaleString()} credits`, inline: true },
      { name: '🏆 Reputation', value: guild.reputation.toString(), inline: true },
      { name: '📊 Experience', value: `${guild.experience.toLocaleString()} XP`, inline: true }
    ])
    .setFooter({ text: `Created ${guild.createdAt.toLocaleDateString()}` });

  // Add member-specific information
  if (isMember && memberRole) {
    const roleEmoji = {
      LEADER: '👑',
      OFFICER: '⚡',
      MEMBER: '👥',
      RECRUIT: '🎓'
    }[memberRole] || '👤';

    embed.addFields({
      name: '🎭 Your Role',
      value: `${roleEmoji} ${memberRole}`,
      inline: true
    });
  }

  // Add action buttons for members
  if (isMember) {
    const buttons = new ActionRowBuilder<ButtonBuilder>()
      .addComponents(
        new ButtonBuilder()
          .setCustomId(`guild_members_${guild.id}`)
          .setLabel('View Members')
          .setStyle(ButtonStyle.Secondary),
        new ButtonBuilder()
          .setCustomId(`guild_contribute_${guild.id}`)
          .setLabel('Contribute')
          .setStyle(ButtonStyle.Success)
      );

    // Add management buttons for officers and leaders
    if (memberRole === 'LEADER' || memberRole === 'OFFICER') {
      buttons.addComponents(
        new ButtonBuilder()
          .setCustomId(`guild_manage_${guild.id}`)
          .setLabel('Manage')
          .setStyle(ButtonStyle.Primary)
      );
    }

    await interaction.editReply({ embeds: [embed], components: [buttons] });
  } else {
  const { safeEditReply } = await import('../../utils/interaction-helpers');
  await safeEditReply(interaction as any, { embeds: [embed] });
  }
}

async function handleJoinGuild(interaction: ChatInputCommandInteraction) {
  const { safeDeferReply: safeDeferReply3 } = await import('../../utils/interaction-helpers');
  await safeDeferReply3(interaction as any);

  const userId = interaction.user.id;
  const guildName = interaction.options.getString('name', true);

  // Check if user is already in a guild
  const existingMembership = await guildRepository.findUserMembership(userId);
  if (existingMembership) {
    throw new Error('You are already a member of a corporation. Leave your current one first.');
  }

  // Find the guild
  const guild = await guildRepository.findByName(guildName);
  if (!guild) {
    throw new Error(`Corporation "${guildName}" not found.`);
  }

  // Check if guild is full
  if (guild.memberCount >= guild.maxMembers) {
    throw new Error(`Corporation "${guildName}" is full (${guild.maxMembers} members maximum).`);
  }

  // Join the guild
  await guildManager.joinGuild(userId, guild.id);

  const embed = new EmbedBuilder()
    .setTitle('🎉 Welcome to the Corporation!')
    .setColor(EMBED_COLORS.SUCCESS)
    .setDescription(`You have successfully joined **${guild.name}**!`)
    .addFields([
      { name: '🎭 Your Role', value: '🎓 Recruit', inline: true },
      { name: '👥 Corporation Size', value: `${guild.memberCount + 1}/${guild.maxMembers}`, inline: true }
    ])
    .setFooter({ text: 'Use /guild info to learn more about your new corporation' });

  await interaction.editReply({ embeds: [embed] });
}

async function handleLeaveGuild(interaction: ChatInputCommandInteraction) {
  const { safeDeferReply: safeDeferReply4 } = await import('../../utils/interaction-helpers');
  await safeDeferReply4(interaction as any);

  const userId = interaction.user.id;

  // Check if user is in a guild
  const membership = await guildRepository.findUserMembership(userId);
  if (!membership) {
    throw new Error('You are not a member of any corporation.');
  }

  // Check if user is the leader
  if (membership.guild.leaderId === membership.user.id) {
    throw new Error('As the corporation leader, you cannot leave. Transfer leadership first or disband the corporation.');
  }

  // Leave the guild
  await guildManager.leaveGuild(membership.guild.id, userId);

  const embed = new EmbedBuilder()
    .setTitle('👋 Left Corporation')
    .setColor(EMBED_COLORS.WARNING)
    .setDescription(`You have left **${membership.guild.name}**.`)
    .setFooter({ text: 'You can join another corporation anytime with /guild join' });

  await interaction.editReply({ embeds: [embed] });
}

async function handleGuildMembers(interaction: ChatInputCommandInteraction) {
  const { safeDeferReply: safeDeferReply5 } = await import('../../utils/interaction-helpers');
  await safeDeferReply5(interaction as any);

  const userId = interaction.user.id;
  const requestedGuildName = interaction.options.getString('name');

  let guild;
  if (requestedGuildName) {
    guild = await guildRepository.findByName(requestedGuildName);
    if (!guild) {
      throw new Error(`Corporation "${requestedGuildName}" not found.`);
    }
  } else {
    const membership = await guildRepository.findUserMembership(userId);
    if (!membership) {
      throw new Error('You are not a member of any corporation.');
    }
    guild = membership.guild;
  }

  // Get guild members
  const members = await guildRepository.getGuildMembers(guild.id);

  if (members.length === 0) {
    const embed = new EmbedBuilder()
      .setTitle(`👥 ${guild.name} - Members`)
      .setColor(EMBED_COLORS.INFO)
      .setDescription('This corporation has no members.');

    await interaction.editReply({ embeds: [embed] });
    return;
  }

  // Group members by role
  const roleGroups = {
    LEADER: members.filter(m => m.role === 'LEADER'),
    OFFICER: members.filter(m => m.role === 'OFFICER'),
    MEMBER: members.filter(m => m.role === 'MEMBER'),
    RECRUIT: members.filter(m => m.role === 'RECRUIT')
  };

  const embed = new EmbedBuilder()
    .setTitle(`👥 ${guild.name} - Members (${members.length}/${guild.maxMembers})`)
    .setColor(EMBED_COLORS.INFO)
    .setDescription('Corporation members organized by rank');

  // Add role sections
  const roleEmojis = {
    LEADER: '👑',
    OFFICER: '⚡',
    MEMBER: '👥',
    RECRUIT: '🎓'
  };

  Object.entries(roleGroups).forEach(([role, roleMembers]) => {
    if (roleMembers.length > 0) {
      const memberList = roleMembers
        .map(member => `${member.user.username} (${member.contribution.toLocaleString()} contrib)`)
        .join('\n');

      embed.addFields({
        name: `${roleEmojis[role as keyof typeof roleEmojis]} ${role} (${roleMembers.length})`,
        value: memberList.length > 1024 ? memberList.substring(0, 1021) + '...' : memberList,
        inline: false
      });
    }
  });

  await interaction.editReply({ embeds: [embed] });
}

async function handleUpgradeGuild(interaction: ChatInputCommandInteraction) {
  const { safeDeferReply: safeDeferReply6 } = await import('../../utils/interaction-helpers');
  await safeDeferReply6(interaction as any);

  const userId = interaction.user.id;

  // Check if user is in a guild and is leader
  const membership = await guildRepository.findUserMembership(userId);
  if (!membership) {
    throw new Error('You are not a member of any corporation.');
  }

  if (membership.role !== 'LEADER') {
    throw new Error('Only corporation leaders can upgrade the corporation.');
  }

  // Attempt upgrade
  const result = await guildManager.upgradeGuild(membership.guild.id);

  if (!result.success) {
    throw new Error('Upgrade failed. Check treasury and requirements.');
  }

  const embed = new EmbedBuilder()
    .setTitle('⬆️ Corporation Upgraded!')
    .setColor(EMBED_COLORS.SUCCESS)
    .setDescription(`**${membership.guild.name}** has been upgraded to level ${result.newLevel}!`)
    .addFields([
      { name: '💰 Cost', value: `${result.cost.toLocaleString()} credits`, inline: true },
      { name: '🏦 Treasury Remaining', value: `${result.treasuryRemaining.toLocaleString()} credits`, inline: true },
      { name: '👥 Max Members', value: `${Math.min(50, 10 + (result.newLevel - 1) * 5)}`, inline: true }
    ]);

  await interaction.editReply({ embeds: [embed] });
}

async function handleContribute(interaction: ChatInputCommandInteraction) {
  const { safeDeferReply: safeDeferReply7 } = await import('../../utils/interaction-helpers');
  await safeDeferReply7(interaction as any);

  const userId = interaction.user.id;
  const amount = interaction.options.getInteger('amount', true);

  // Check if user is in a guild
  const membership = await guildRepository.findUserMembership(userId);
  if (!membership) {
    throw new Error('You are not a member of any corporation.');
  }

  // Check if user has enough credits
  const user = await userRepository.findById(membership.user.id);
  if (!user || user.credits < amount) {
    throw new Error(`You don't have enough credits. You have ${user?.credits.toLocaleString() || 0}.`);
  }

  // Make contribution
  const result = await guildManager.addContribution(membership.guild.id, userId, amount);

  if (!result.success) {
    throw new Error('Contribution failed.');
  }

  const embed = new EmbedBuilder()
    .setTitle('💰 Contribution Made!')
    .setColor(EMBED_COLORS.SUCCESS)
    .setDescription(`You contributed ${amount.toLocaleString()} credits to **${membership.guild.name}**!`)
    .addFields([
      { name: '➕ Contribution', value: `+${result.contributionAdded.toLocaleString()}`, inline: true },
      { name: '⭐ Experience Gained', value: `+${result.experienceGained.toLocaleString()} XP`, inline: true },
      { name: '🏆 Level Up', value: result.levelUp ? 'Yes!' : 'No', inline: true }
    ]);

  await interaction.editReply({ embeds: [embed] });
}

async function handleInviteUser(interaction: ChatInputCommandInteraction) {
  const { safeDeferReply: safeDeferReply8 } = await import('../../utils/interaction-helpers');
  await safeDeferReply8(interaction as any);

  const userId = interaction.user.id;
  const targetUser = interaction.options.getUser('user', true);

  // Check permissions
  const membership = await guildRepository.findUserMembership(userId);
  if (!membership) {
    throw new Error('You are not a member of any corporation.');
  }

  if (membership.role !== 'LEADER' && membership.role !== 'OFFICER') {
    throw new Error('You need to be a leader or officer to invite members.');
  }

  // Check if target user exists in our database
  const targetUserData = await userRepository.findByDiscordId(targetUser.id);
  if (!targetUserData) {
    throw new Error('Target user has not interacted with the bot yet.');
  }

  // Check if target user is already in a guild
  const targetMembership = await guildRepository.findUserMembership(targetUser.id);
  if (targetMembership) {
    throw new Error('Target user is already a member of a corporation.');
  }

  // Check if guild is full
  if (membership.guild.memberCount >= membership.guild.maxMembers) {
    throw new Error(`Your corporation is full (${membership.guild.maxMembers} members maximum).`);
  }

  // Send invitation (simplified - in real implementation, this would send a DM with accept/decline buttons)
  const embed = new EmbedBuilder()
    .setTitle('📨 Invitation Sent!')
    .setColor(EMBED_COLORS.INFO)
    .setDescription(`An invitation has been sent to **${targetUser.username}** to join **${membership.guild.name}**.`)
    .setFooter({ text: 'They can use /guild join to accept the invitation' });

  await interaction.editReply({ embeds: [embed] });
}

async function handleKickUser(interaction: ChatInputCommandInteraction) {
  const { safeDeferReply } = await import('../../utils/interaction-helpers');
  await safeDeferReply(interaction as any);

  const userId = interaction.user.id;
  const targetUser = interaction.options.getUser('user', true);

  // Check permissions
  const membership = await guildRepository.findUserMembership(userId);
  if (!membership) {
    throw new Error('You are not a member of any corporation.');
  }

  if (membership.role !== 'LEADER' && membership.role !== 'OFFICER') {
    throw new Error('You need to be a leader or officer to remove members.');
  }

  // Cannot kick yourself
  if (targetUser.id === userId) {
    throw new Error('You cannot kick yourself from the corporation.');
  }

  // Cannot kick the leader
  if (targetUser.id === membership.guild.leaderId) {
    throw new Error('You cannot kick the corporation leader.');
  }

  // Check if target user is in the same guild
  const targetMembership = await guildRepository.findUserMembership(targetUser.id);
  if (!targetMembership || targetMembership.guild.id !== membership.guild.id) {
    throw new Error('Target user is not a member of your corporation.');
  }

  // Officers cannot kick other officers (only leaders can)
  if (membership.role === 'OFFICER' && targetMembership.role === 'OFFICER') {
    throw new Error('Officers cannot kick other officers.');
  }

  // Remove the user
  await guildManager.leaveGuild(membership.guild.id, targetUser.id);

  const embed = new EmbedBuilder()
    .setTitle('👢 Member Removed')
    .setColor(EMBED_COLORS.WARNING)
    .setDescription(`**${targetUser.username}** has been removed from **${membership.guild.name}**.`);

  await interaction.editReply({ embeds: [embed] });
}