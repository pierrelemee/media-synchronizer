import { Command } from 'commander';
import type { EntryRepository } from '~/services/database/EntryRepository';
import type { EntriesReader } from '~/services/entries/EntriesReader';
import type { ConnectionResolver } from '~/services/servers/ConnectionResolver';
import { formatDate, formatSize, formatTable } from './format';

type ListOptions = {
    key?: string;
    passphrase?: string;
    json?: boolean;
    db: boolean;
};

/**
 * Lists the entries of a source, telling which ones are new.
 */
export class ListCommand extends Command {
    constructor(
        private readonly resolver: ConnectionResolver,
        private readonly entriesReader: EntriesReader,
        private readonly repository: EntryRepository,
    ) {
        super('list');

        this.alias('ls')
            .description('List the entries of a source')
            .argument('<server>', 'alias from MEDIA_SERVER_URLS, or a sftp://, scp:// or file:// URL')
            .option('-k, --key <file>', 'private key file for a URL source')
            .option('--passphrase <passphrase>', 'passphrase of the private key')
            .option('--json', 'print entries as JSON')
            .option('--no-db', 'do not check entries against the database')
            .action((server: string, options: ListOptions) => this.execute(server, options));
    }

    private async execute(server: string, options: ListOptions): Promise<void> {
        const source = await this.resolver.resolve(server, options);

        const entries = await (async () => {
            await using session = await this.entriesReader.open(source.connection);
            return session.list(source.connection.path);
        })();
        entries.sort((a, b) => (b.modifiedAt?.getTime() ?? 0) - (a.modifiedAt?.getTime() ?? 0));

        const statuses = options.db ? await this.repository.statuses(source.id, entries) : undefined;
        const stateOf = (path: string) => (statuses ? (statuses.get(path) ?? 'new') : undefined);

        if (options.json) {
            const output = entries.map((entry) => ({ ...entry, ...(statuses && { state: stateOf(entry.path) }) }));
            console.log(JSON.stringify(output, null, 2));
            return;
        }

        if (entries.length === 0) {
            console.log(`No entries in ${source.id}`);
            return;
        }

        const header = ['TYPE', 'SIZE', 'MODIFIED', ...(statuses ? ['STATE'] : []), 'NAME'];
        const rows = entries.map((entry) => [
            entry.type,
            formatSize(entry.size),
            formatDate(entry.modifiedAt),
            ...(statuses ? [stateOf(entry.path)!] : []),
            entry.name,
        ]);
        console.log(formatTable([header, ...rows]));
    }
}
