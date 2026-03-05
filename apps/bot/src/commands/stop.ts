import { SlashCommandBuilder, type ChatInputCommandInteraction, EmbedBuilder } from 'discord.js';
import { getVoiceConnection } from '@discordjs/voice';
import { endSession, getActiveSession, updateSessionMeta } from '../services/session-manager.js';
import { getRecorder, removeRecorder } from './start.js';
import { invokeWorker } from '../services/worker-bridge.js';
import { upsertSession, indexSession } from '../services/database.js';
import { config } from '../config.js';
import { logger } from '../logger.js';
import type { WorkerRequest } from '@call2docs/shared';

export const data = new SlashCommandBuilder()
  .setName('stop')
  .setDescription('Stop the current Call2Docs recording session and generate minutes');

export async function execute(interaction: ChatInputCommandInteraction): Promise<void> {
  const guildId = interaction.guildId;
  if (!guildId) {
    await interaction.reply({ content: 'This command can only be used in a server.', ephemeral: true });
    return;
  }

  const session = getActiveSession(guildId);
  if (!session) {
    await interaction.reply({
      content: 'No active recording session. Use `/start` first.',
      ephemeral: true,
    });
    return;
  }

  await interaction.deferReply();

  try {
    const recorder = getRecorder(guildId);
    let audioPath = '';
    if (recorder) {
      audioPath = await recorder.stop();
      removeRecorder(guildId);
    }

    const ended = endSession(guildId);
    if (!ended) {
      await interaction.editReply({ content: '❌ Failed to end session.' });
      return;
    }

    const connection = getVoiceConnection(guildId);
    connection?.destroy();

    upsertSession(ended.meta, ended.sessionDir);

    await interaction.editReply({
      embeds: [
        new EmbedBuilder()
          .setTitle('⏳ Aufnahme beendet – Verarbeitung läuft...')
          .setColor(0xffaa00)
          .setDescription(
            `Session \`${ended.meta.sessionId}\` wird transkribiert und strukturiert. Das kann einige Minuten dauern.`,
          )
          .setTimestamp(),
      ],
    });

    const workerRequest: WorkerRequest = {
      audioPath,
      project: ended.meta.project,
      sessionId: ended.meta.sessionId,
      sessionDir: ended.sessionDir,
      markers: ended.meta.tags,
      whisperModel: config.worker.whisperModel,
      whisperDevice: config.worker.whisperDevice,
      whisperComputeType: config.worker.whisperComputeType,
    };

    const result = await invokeWorker(workerRequest);

    if (result.success) {
      updateSessionMeta(ended.sessionDir, {
        status: 'completed',
        transcriptPath: result.transcriptPath,
        summaryPath: result.summaryPath,
        decisionsPath: result.decisionsPath,
        todosPath: result.todosPath,
      });

      upsertSession({ ...ended.meta, status: 'completed' }, ended.sessionDir);

      indexSession({
        sessionId: ended.meta.sessionId,
        project: ended.meta.project,
        date: ended.meta.startedAt.split('T')[0],
        content: result.segments.map((s) => s.text).join(' '),
        keywords: result.keywords.join(', '),
        summary: result.summary?.bulletPoints?.join(' ') ?? '',
      });

      const summaryText = result.summary?.bulletPoints?.length
        ? result.summary.bulletPoints.map((b) => `• ${b}`).join('\n')
        : '_Kein Summary verfügbar_';

      const decisionsText = result.decisions.length
        ? result.decisions.map((d) => `${d.id}. ${d.text}`).join('\n')
        : '_Keine Entscheidungen erkannt_';

      const todosText = result.todos.length
        ? result.todos.map((t) => `- [ ] ${t.text}${t.owner ? ` (@${t.owner})` : ''}`).join('\n')
        : '_Keine Todos erkannt_';

      const embed = new EmbedBuilder()
        .setTitle('✅ Meeting Minutes fertig')
        .setColor(0x00cc00)
        .addFields(
          { name: '📋 Summary', value: summaryText.slice(0, 1024) },
          { name: '🔑 Decisions', value: decisionsText.slice(0, 1024) },
          { name: '✅ Todos', value: todosText.slice(0, 1024) },
          {
            name: '📌 Info',
            value: `Session: \`${ended.meta.sessionId}\`\nKeywords: ${result.keywords.slice(0, 10).join(', ') || 'none'}`,
          },
        )
        .setTimestamp();

      await interaction.followUp({ embeds: [embed] });
    } else {
      updateSessionMeta(ended.sessionDir, { status: 'failed' });
      upsertSession({ ...ended.meta, status: 'failed' }, ended.sessionDir);

      await interaction.followUp({
        content: `❌ Verarbeitung fehlgeschlagen: ${result.error ?? 'Unbekannter Fehler'}`,
      });
    }
  } catch (err) {
    logger.error('Error stopping session', { error: err instanceof Error ? err.message : String(err) });
    await interaction.editReply({ content: '❌ Ein Fehler ist aufgetreten beim Beenden der Session.' });
  }
}
