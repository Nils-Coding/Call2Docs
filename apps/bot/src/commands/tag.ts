import { SlashCommandBuilder, type ChatInputCommandInteraction } from 'discord.js';
import { addTag, hasActiveSession } from '../services/session-manager.js';

export const data = new SlashCommandBuilder()
  .setName('tag')
  .setDescription('Add a timestamped marker/tag to the current recording session')
  .addStringOption((opt) =>
    opt.setName('text').setDescription('Tag text (e.g. "Decision: use Postgres")').setRequired(true),
  );

export async function execute(interaction: ChatInputCommandInteraction): Promise<void> {
  const guildId = interaction.guildId;
  if (!guildId || !hasActiveSession(guildId)) {
    await interaction.reply({
      content: 'No active recording session. Use `/start` first.',
      ephemeral: true,
    });
    return;
  }

  const text = interaction.options.getString('text', true);
  const tag = addTag(guildId, text, interaction.user.id);

  if (tag) {
    await interaction.reply({
      content: `🏷️ Tag gesetzt: **${text}** (bei ${formatMs(tag.offsetMs)})`,
    });
  } else {
    await interaction.reply({ content: '❌ Konnte Tag nicht setzen.', ephemeral: true });
  }
}

function formatMs(ms: number): string {
  const secs = Math.floor(ms / 1000);
  const mins = Math.floor(secs / 60);
  const remainSecs = secs % 60;
  return `${mins}:${remainSecs.toString().padStart(2, '0')}`;
}
