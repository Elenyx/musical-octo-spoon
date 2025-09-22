import { StringSelectMenuBuilder, StringSelectMenuOptionBuilder, ActionRowBuilder } from 'discord.js';

export const PROFILE_VIEWS = {
  MAIN: 'main',
  STATS: 'levels',
  COLLECTOR: 'collector',
  ADVENTURE: 'adventures',
};

export function createProfileViewSelect(selectedView: string = PROFILE_VIEWS.MAIN, targetUserId?: string): ActionRowBuilder<StringSelectMenuBuilder> {
  const customId = targetUserId ? `profile_select_${targetUserId}` : 'profile_view_select';
  const selectMenu = new StringSelectMenuBuilder()
    .setCustomId(customId)
    .setPlaceholder('Select a profile view...')
    .addOptions(
      new StringSelectMenuOptionBuilder()
        .setLabel('Main Profile')
        .setDescription('View your main profile summary.')
        .setValue(PROFILE_VIEWS.MAIN)
        .setEmoji('👤')
        .setDefault(selectedView === PROFILE_VIEWS.MAIN),
      new StringSelectMenuOptionBuilder()
        .setLabel('Gameplay Stats')
        .setDescription('View detailed gameplay statistics.')
        .setValue(PROFILE_VIEWS.STATS)
        .setEmoji('📈')
        .setDefault(selectedView === PROFILE_VIEWS.STATS),
      new StringSelectMenuOptionBuilder()
        .setLabel('Collector Stats')
        .setDescription('View your collection progress.')
        .setValue(PROFILE_VIEWS.COLLECTOR)
        .setEmoji('🏆')
        .setDefault(selectedView === PROFILE_VIEWS.COLLECTOR),
      new StringSelectMenuOptionBuilder()
        .setLabel('Adventure Log')
        .setDescription('View your adventure and exploration progress.')
        .setValue(PROFILE_VIEWS.ADVENTURE)
        .setEmoji('🗺️')
        .setDefault(selectedView === PROFILE_VIEWS.ADVENTURE),
    );

  return new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(selectMenu);
}
