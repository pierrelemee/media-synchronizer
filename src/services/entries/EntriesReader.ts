import type { ServerConnection } from '~/services/servers/ServerConnection';
import type { EntryReader, EntrySession } from './EntryReader';

/**
 * Opens a session on any source, using the reader that handles its protocol.
 */
export class EntriesReader {
    constructor(private readonly readers: EntryReader[]) {}

    open(connection: ServerConnection): Promise<EntrySession> {
        const reader = this.readers.find((candidate) => candidate.protocols.includes(connection.protocol));
        if (!reader) {
            throw new Error(`No entry reader for ${connection.protocol}://`);
        }
        return reader.open(connection);
    }
}
