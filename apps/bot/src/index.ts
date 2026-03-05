import { Client, GatewayIntentBits, Events, type ChatInputCommandInteraction } from 'discord.js';
import { config } from './config.js';
import { commands } from './commands/index.js';
import { logger } from './logger.js';
import { getDb } from './services/database.js';

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildVoiceStates,
  ],
});

const commandMap = new Map(commands.map((c) => [c.data.name, c]));

client.once(Events.ClientReady, (readyClient) => {
  logger.info('Bot is ready', { user: readyClient.user.tag });
  getDb(); // initialize DB on startup
});

client.on(Events.InteractionCreate, async (interaction) => {
  if (!interaction.isChatInputCommand()) return;

  const command = commandMap.get(interaction.commandName);
  if (!command) {
    logger.warn('Unknown command', { name: interaction.commandName });
    return;
  }

  try {
    await command.execute(interaction as ChatInputCommandInteraction);
  } catch (err) {
    logger.error('Command execution error', {
      command: interaction.commandName,
      error: err instanceof Error ? err.message : String(err),
    });

    const reply = {
      content: '❌ Ein interner Fehler ist aufgetreten.',
      ephemeral: true,
    };

    if (interaction.replied || interaction.deferred) {
      await interaction.followUp(reply);
    } else {
      await interaction.reply(reply);
    }
  }
});

client.login(config.discord.token).catch((err) => {
  logger.error('Failed to login', { error: err });
  process.exit(1);
});

process.on('unhandledRejection', (err) => {
  logger.error('Unhandled rejection', { error: err });
});

process.on('SIGINT', () => {
  logger.info('Shutting down...');
  client.destroy();
  process.exit(0);
});
