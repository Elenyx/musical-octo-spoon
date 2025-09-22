import { EmbedBuilder } from 'discord.js';
import { formatCredits } from '../../utils/formatters/number-formatter';

/**
 * Create an adventure embed arranged in a 3-column grid.
 * adventures: Array<{ name, won, lost, deaths, coins, items }>
 */
export function createAdventureEmbed(adventures: Array<any>, page: number = 1, perPage: number = 9): EmbedBuilder {
  const embed = new EmbedBuilder()
    .setTitle(`🧭 Adventure stats`)
    .setColor(0x2f3136) // dark gray theme
    .setDescription('Player adventure run statistics')
    .setFooter({ text: `Page ${page}` });

  if (!Array.isArray(adventures) || adventures.length === 0) {
    embed.setDescription('No adventure data available.');
    return embed;
  }

  const start = (page - 1) * perPage;
  const pageItems = adventures.slice(start, start + perPage);

  // We'll build three columns of text by grouping every three items
  // For Discord embeds, we add them as three inline fields per row
  const fields: Array<{ name: string; value: string; inline?: boolean }> = [];

  for (let i = 0; i < pageItems.length; i += 3) {
    const chunk = pageItems.slice(i, i + 3);
    // For each item in chunk, we generate a compact text
    chunk.forEach((adv: any) => {
      const name = adv.name || adv.title || 'Unknown Adventure';
      const stats = [] as string[];
      if (typeof adv.won === 'number') stats.push(`Won: ${adv.won}`);
      if (typeof adv.lost === 'number') stats.push(`Lost: ${adv.lost}`);
      if (typeof adv.deaths === 'number') stats.push(`Deaths: ${adv.deaths}`);
      if (typeof adv.coins === 'number') stats.push(`Coins: ${formatCredits(adv.coins)}`);
      if (typeof adv.items === 'number') stats.push(`Items: ${adv.items}`);

      fields.push({ name: name, value: stats.join('\n') || 'No data', inline: true });
    });
  }

  // Limit to max 25 fields (Discord limit) - our perPage of 9 is safe
  embed.addFields(fields.slice(0, 25) as any);

  return embed;
}
