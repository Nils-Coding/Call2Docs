import {
  SlashCommandBuilder,
  type ChatInputCommandInteraction,
  GuildMember,
  ChannelType,
  EmbedBuilder,
} from 'discord.js';
import { joinVoiceChannel, VoiceConnectionStatus, entersState } from '@discordjs/voice';
import { createSession, hasActiveSession } from '../services/session-manager.js';
import { AudioRecorder } from '../services/audio-recorder.js';
import { logger } from '../logger.js';

const recorders = new Map<string, AudioRecorder>();

export function getRecorder(guildId: string): AudioRecorder | undefined {
  return recorders.get(guildId);
}

export function removeRecorder(guildId: string): void {
  recorders.delete(guildId);
}

export const data = new SlashCommandBuilder()
  .setName('start')
  .setDescription('Start a Call2Docs recording session in your current voice channel')
  .addStringOption((opt) =>
    opt.setName('project').setDescription('Project name for this session').setRequired(true),
  );

export async function execute(interaction: ChatInputCommandInteraction): Promise<void> {
  const guildId = interaction.guildId;
  if (!guildId) {
    await interaction.reply({ content: 'This command can only be used in a server.', ephemeral: true });
    return;
  }

  if (hasActiveSession(guildId)) {
    await interaction.reply({
      content: '⚠️ A recording session is already active. Use `/stop` first.',
      ephemeral: true,
    });
    return;
  }

  const member = interaction.member as GuildMember;
  const voiceChannel = member.voice.channel;

  if (!voiceChannel || voiceChannel.type !== ChannelType.GuildVoice) {
    await interaction.reply({
      content: 'You must be in a voice channel to start a recording session.',
      ephemeral: true,
    });
    return;
  }

  const project = interaction.options.getString('project', true).toLowerCase().replace(/[^a-z0-9_-]/g, '-');

  await interaction.deferReply();

  try {
    const connection = joinVoiceChannel({
      channelId: voiceChannel.id,
      guildId,
      adapterCreator: interaction.guild!.voiceAdapterCreator,
      selfDeaf: false,
      selfMute: true,
    });

    await entersState(connection, VoiceConnectionStatus.Ready, 10_000);

    const session = createSession(guildId, voiceChannel.id, project, interaction.user.id, connection);
    const recorder = new AudioRecorder(session, connection);
    await recorder.start();
    recorders.set(guildId, recorder);

    const embed = new EmbedBuilder()
      .setTitle('🔴 Transkription aktiv')
      .setColor(0xff0000)
      .setDescription(
        [
          `**Projekt:** ${project}`,
          `**Channel:** ${voiceChannel.name}`,
          `**Gestartet von:** <@${interaction.user.id}>`,
          `**Session-ID:** \`${session.meta.sessionId}\``,
          '',
          '> Alle Gespräche in diesem Voice-Channel werden aufgezeichnet und transkribiert.',
          '> Nutze `/tag <text>` um Marker zu setzen.',
          '> Nutze `/stop` um die Aufnahme zu beenden.',
          '> Nutze `/privacy` für Informationen zum Datenschutz.',
        ].join('\n'),
      )
      .setTimestamp();

    await interaction.editReply({ embeds: [embed] });
    logger.info('Recording session started via command', { sessionId: session.meta.sessionId });
  } catch (err) {
    logger.error('Failed to start session', { error: err instanceof Error ? err.message : String(err) });
    await interaction.editReply({
      content: '❌ Failed to start recording session. Make sure the bot has voice permissions.',
    });
  }
}
