import {
  SlashCommandBuilder,
  type ChatInputCommandInteraction,
  EmbedBuilder,
} from 'discord.js';
import { readFileSync, existsSync } from 'fs';
import { resolve } from 'path';
import { getLastSession, getSessionById } from '../services/database.js';
import { logger } from '../logger.js';

export const data = new SlashCommandBuilder()
  .setName('summary')
  .setDescription('Get the summary of the last (or specified) session')
  .addStringOption((opt) =>
    opt.setName('project').setDescription('Filter by project name').setRequired(false),
  )
  .addStringOption((opt) =>
    opt.setName('session').setDescription('Specific session ID').setRequired(false),
  );

function safeReadFile(filePath: string, fallback: string): string {
  try {
    if (!existsSync(filePath)) return fallback;
    return readFileSync(filePath, 'utf-8').slice(0, 1024) || fallback;
  } catch (err) {
    logger.warn('Failed to read file', { path: filePath, error: String(err) });
    return fallback;
  }
}

export async function execute(interaction: ChatInputCommandInteraction): Promise<void> {
  const project = interaction.options.getString('project') ?? undefined;
  const sessionId = interaction.options.getString('session') ?? undefined;

  let sessionDir: string | undefined;
  let meta;

  if (sessionId) {
    const found = getSessionById(sessionId);
    if (!found) {
      await interaction.reply({
        content: `Session \`${sessionId}\` nicht gefunden.`,
        ephemeral: true,
      });
      return;
    }
    meta = found.meta;
    sessionDir = found.sessionDir;
  } else {
    const found = getLastSession(project);
    if (!found) {
      await interaction.reply({
        content: 'Keine abgeschlossene Session gefunden.',
        ephemeral: true,
      });
      return;
    }
    meta = found.meta;
    sessionDir = found.sessionDir;
  }

  if (!sessionDir) {
    await interaction.reply({ content: 'Session-Verzeichnis nicht gefunden.', ephemeral: true });
    return;
  }

  const summaryText = safeReadFile(resolve(sessionDir, 'summary.md'), '_Kein Summary verfügbar_');
  const decisionsText = safeReadFile(
    resolve(sessionDir, 'decisions.md'),
    '_Keine Entscheidungen_',
  );
  const todosText = safeReadFile(resolve(sessionDir, 'todos.md'), '_Keine Todos_');

  const embed = new EmbedBuilder()
    .setTitle(`📋 Meeting Minutes: ${meta.sessionId}`)
    .setColor(0x5865f2)
    .addFields(
      { name: 'Summary', value: summaryText },
      { name: 'Decisions', value: decisionsText },
      { name: 'Todos', value: todosText },
      {
        name: 'Info',
        value: `Projekt: ${meta.project}\nDatum: ${meta.startedAt.split('T')[0]}\nStatus: ${meta.status}`,
      },
    )
    .setTimestamp();

  await interaction.reply({ embeds: [embed] });
}
