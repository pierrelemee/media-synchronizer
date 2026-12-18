import { Command } from 'commander';

export class MediaSynchronizerCommand extends Command {
    constructor(commands: Command[]) {
        super('media-synchronizer');

        this.description('Synchronize media files');

        for (const command of commands) {
            this.addCommand(command);
        }
    }

    async run(argv: readonly string[] = process.argv): Promise<void> {
        await this.parseAsync(argv);
    }
}
