import { Command } from 'commander';

type SyncOptions = {
    dryRun: boolean;
};

export class SyncCommand extends Command {
    constructor() {
        super('sync');

        this.description('Synchronize media from a source to a destination')
            .argument('<source>', 'source directory')
            .argument('<destination>', 'destination directory')
            .option('-n, --dry-run', 'show what would be done', false)
            .action((source: string, destination: string, options: SyncOptions) =>
                this.execute(source, destination, options),
            );
    }

    private async execute(source: string, destination: string, options: SyncOptions): Promise<void> {
        console.log(`Syncing ${source} -> ${destination}`, options.dryRun ? '(dry run)' : '');
    }
}
