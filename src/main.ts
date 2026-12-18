import { Command } from 'commander';
import { SyncCommand } from './commands/sync.ts';

const program = new Command();

program
    .name('media-synchronizer')
    .addCommand(new SyncCommand());

await program.parseAsync(process.argv);
