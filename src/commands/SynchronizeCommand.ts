import { resolve } from 'node:path';
import { Command } from 'commander';
import type { Configuration } from '~/configuration';
import type { AbstractFileRefiner } from '~/services/refiners/AbstractFileRefiner';
import type { NoopFileRefiner } from '~/services/refiners/NoopFileRefiner';
import type { ConnectionResolver } from '~/services/servers/ConnectionResolver';
import type { SyncReporter, Synchronizer } from '~/services/sync/Synchronizer';
import { formatSize } from './format';

type SyncCommandOptions = {
    key?: string;
    passphrase?: string;
    dryRun?: boolean;
    refine: boolean;
};

/**
 * Downloads the new entries of a source into a destination directory.
 */
export class SynchronizeCommand extends Command {
    constructor(
        private readonly configuration: Configuration,
        private readonly resolver: ConnectionResolver,
        private readonly synchronizer: Synchronizer,
        private readonly refiner: AbstractFileRefiner,
        private readonly noopRefiner: NoopFileRefiner,
    ) {
        super('sync');

        this.description('Download the new entries of a source into a destination')
            .argument('<server>', 'alias from MEDIA_SERVER_URLS, or a sftp://, scp:// or file:// URL')
            .argument('[destination]', 'destination directory (default: $MEDIA_SYNCHRONIZER_DESTINATION)')
            .option('-k, --key <file>', 'private key file for a URL source')
            .option('--passphrase <passphrase>', 'passphrase of the private key')
            .option('-n, --dry-run', 'show the downloads without performing them')
            .option('--no-refine', 'keep the source file names and layout')
            .action((server: string, destination: string | undefined, options: SyncCommandOptions) =>
                this.execute(server, destination, options),
            );
    }

    private async execute(server: string, destination: string | undefined, options: SyncCommandOptions) {
        const target = destination ?? this.configuration.destination;
        if (!target) {
            throw new Error('No destination: pass one or set MEDIA_SYNCHRONIZER_DESTINATION');
        }

        const source = await this.resolver.resolve(server, options);
        const summary = await this.synchronizer.synchronize(
            source,
            {
                destination: resolve(target),
                refiner: options.refine ? this.refiner : this.noopRefiner,
                dryRun: options.dryRun ?? false,
            },
            consoleReporter(options.dryRun ?? false),
        );

        console.log(
            options.dryRun
                ? `\n${summary.new} new of ${summary.listed} entries (dry run, nothing downloaded)`
                : `\n${summary.new} new of ${summary.listed} entries: ${summary.downloaded} downloaded, ${summary.failed} failed`,
        );
        if (summary.failed > 0) {
            process.exitCode = 1;
        }
    }
}

function consoleReporter(dryRun: boolean): SyncReporter {
    const interactive = process.stdout.isTTY;
    return {
        listed(entries, newEntries) {
            console.log(`${entries.length} entries, ${newEntries.length} new`);
        },
        planned(entry, downloads) {
            console.log(`\n${entry.name}`);
            if (dryRun) {
                for (const download of downloads) {
                    console.log(`  ${download.source} -> ${download.target}`);
                }
            }
        },
        progress(download, { transferred, total }) {
            if (!interactive) return;
            const size = total ?? download.size;
            const percent = size ? ` ${Math.floor((transferred / size) * 100)}%` : '';
            process.stdout.write(`\r\x1b[K  ${download.target}${percent} (${formatSize(transferred)})`);
        },
        downloaded(download) {
            if (interactive) process.stdout.write('\r\x1b[K');
            console.log(`  ✓ ${download.target}`);
        },
        completed() {},
        failed(entry, error) {
            if (interactive) process.stdout.write('\r\x1b[K');
            console.error(`  ✗ ${entry.name}: ${error instanceof Error ? error.message : String(error)}`);
        },
    };
}
