import { SlashCommandBuilder, type ChatInputCommandInteraction, EmbedBuilder } from 'discord.js';

export const data = new SlashCommandBuilder()
  .setName('privacy')
  .setDescription('Information about data handling and privacy');

export async function execute(interaction: ChatInputCommandInteraction): Promise<void> {
  const embed = new EmbedBuilder()
    .setTitle('🔒 Datenschutz & Consent – Call2Docs')
    .setColor(0x5865f2)
    .setDescription(
      [
        '**Aufnahme & Transkription**',
        '• Aufnahmen starten **nur** nach explizitem `/start` Befehl',
        '• Im Textchannel wird **sichtbar** angezeigt, dass eine Aufnahme aktiv ist',
        '• Es gibt keine heimliche/automatische Aufnahme',
        '',
        '**Gespeicherte Daten**',
        '• Audio-Datei (WAV) der Session',
        '• Transkript (Text)',
        '• Strukturierte Meeting-Minutes (Summary, Decisions, Todos)',
        '• Metadaten (Teilnehmer-IDs, Zeitstempel, Tags)',
        '',
        '**Datenlöschung**',
        '• Nutze `/delete session:<id>` um alle Artefakte einer Session zu löschen',
        '• Alle Daten werden lokal gespeichert (kein Cloud-Upload)',
        '',
        '**Deine Rechte**',
        '• Du kannst jederzeit den Voice-Channel verlassen, um nicht aufgenommen zu werden',
        '• Session-Ersteller können Sessions löschen',
        '• Server-Admins können alle Sessions löschen',
      ].join('\n'),
    )
    .setTimestamp();

  await interaction.reply({ embeds: [embed], ephemeral: true });
}
