import { REST, Routes } from 'discord.js';
import { config } from './config.js';
import { commands } from './commands/index.js';
import { logger } from './logger.js';

async function registerCommands(): Promise<void> {
  const rest = new REST({ version: '10' }).setToken(config.discord.token);
  const commandData = commands.map((c) => c.data.toJSON());

  try {
    if (config.discord.guildId) {
      logger.info('Registering guild commands...', { guildId: config.discord.guildId });
      await rest.put(
        Routes.applicationGuildCommands(config.discord.clientId, config.discord.guildId),
        { body: commandData },
      );
    } else {
      logger.info('Registering global commands...');
      await rest.put(Routes.applicationCommands(config.discord.clientId), {
        body: commandData,
      });
    }
    logger.info('Commands registered successfully', { count: commandData.length });
  } catch (err) {
    logger.error('Failed to register commands', { error: err });
    process.exit(1);
  }
}

registerCommands();
