import { SlashCommandBuilder, type ChatInputCommandInteraction, PermissionFlagsBits } from 'discord.js';
import { rmSync, existsSync } from 'fs';
import { deleteSessionFromDb, getSessionById } from '../services/database.js';
import { logger } from '../logger.js';

export const data = new SlashCommandBuilder()
  .setName('delete')
  .setDescription('Delete all artifacts of a session')
  .addStringOption((opt) =>
    opt.setName('session').setDescription('Session ID to delete').setRequired(true),
  );

export async function execute(interaction: ChatInputCommandInteraction): Promise<void> {
  const sessionId = interaction.options.getString('session', true);

  const found = getSessionById(sessionId);
  if (!found) {
    await interaction.reply({
      content: `Session \`${sessionId}\` nicht gefunden.`,
      ephemeral: true,
    });
    return;
  }

  const isOwner = found.meta.startedBy === interaction.user.id;
  const isAdmin = interaction.memberPermissions?.has(PermissionFlagsBits.Administrator) ?? false;

  if (!isOwner && !isAdmin) {
    await interaction.reply({
      content: 'Nur der Session-Ersteller oder ein Admin kann Sessions löschen.',
      ephemeral: true,
    });
    return;
  }

  try {
    if (existsSync(found.sessionDir)) {
      rmSync(found.sessionDir, { recursive: true, force: true });
    }
    deleteSessionFromDb(sessionId);

    await interaction.reply({
      content: `🗑️ Session \`${sessionId}\` und alle Artefakte wurden gelöscht.`,
    });
    logger.info('Session deleted', { sessionId, deletedBy: interaction.user.id });
  } catch (err) {
    logger.error('Failed to delete session', {
      sessionId,
      error: err instanceof Error ? err.message : String(err),
    });
    await interaction.reply({
      content: `❌ Fehler beim Löschen der Session: ${err instanceof Error ? err.message : 'Unbekannter Fehler'}`,
      ephemeral: true,
    });
  }
}
