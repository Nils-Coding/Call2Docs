import {
  SlashCommandBuilder,
  type ChatInputCommandInteraction,
  EmbedBuilder,
} from 'discord.js';
import { searchSessions } from '../services/database.js';

export const data = new SlashCommandBuilder()
  .setName('search')
  .setDescription('Search past sessions by keyword')
  .addStringOption((opt) =>
    opt.setName('query').setDescription('Search query').setRequired(true),
  )
  .addStringOption((opt) =>
    opt.setName('project').setDescription('Filter by project').setRequired(false),
  )
  .addStringOption((opt) =>
    opt.setName('from').setDescription('Start date (YYYY-MM-DD)').setRequired(false),
  )
  .addStringOption((opt) =>
    opt.setName('to').setDescription('End date (YYYY-MM-DD)').setRequired(false),
  );

export async function execute(interaction: ChatInputCommandInteraction): Promise<void> {
  const query = interaction.options.getString('query', true);
  const project = interaction.options.getString('project') ?? undefined;
  const from = interaction.options.getString('from') ?? undefined;
  const to = interaction.options.getString('to') ?? undefined;

  try {
    const results = searchSessions(query, project, from, to);

    if (results.length === 0) {
      await interaction.reply({
        content: `Keine Ergebnisse für "${query}" gefunden.`,
        ephemeral: true,
      });
      return;
    }

    const embed = new EmbedBuilder()
      .setTitle(`🔍 Suchergebnisse für "${query}"`)
      .setColor(0x5865f2)
      .setDescription(
        results
          .map(
            (r, i) =>
              `**${i + 1}.** \`${r.sessionId}\` (${r.date})\n${r.snippet}`,
          )
          .join('\n\n')
          .slice(0, 4000),
      )
      .setFooter({ text: `${results.length} Ergebnis(se)` })
      .setTimestamp();

    await interaction.reply({ embeds: [embed] });
  } catch {
    await interaction.reply({
      content: `Suche fehlgeschlagen. Bitte überprüfe die Suchsyntax.`,
      ephemeral: true,
    });
  }
}
