import type { ChatInputCommandInteraction, SharedSlashCommand } from 'discord.js';

import * as start from './start.js';
import * as stop from './stop.js';
import * as tag from './tag.js';
import * as summary from './summary.js';
import * as search from './search.js';
import * as privacy from './privacy.js';
import * as deleteCmd from './delete.js';

export interface Command {
  data: SharedSlashCommand;
  execute: (interaction: ChatInputCommandInteraction) => Promise<void>;
}

export const commands: Command[] = [start, stop, tag, summary, search, privacy, deleteCmd];
