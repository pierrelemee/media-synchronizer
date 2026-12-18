import { posix } from 'node:path';
import type { EntrySession, RemoteEntry } from '~/services/entries/EntryReader';
import type { Download } from './Download';

/**
 * Turns an entry into the files to download, keeping the source layout:
 * a file entry is one download, a directory entry is one download per file in it.
 */
export class DownloadPlanner {
    async plan(session: EntrySession, entry: RemoteEntry): Promise<Download[]> {
        switch (entry.type) {
            case 'file':
            case 'symlink':
                return [{ source: entry.path, target: entry.name, ...(entry.size !== undefined && { size: entry.size }) }];

            case 'directory': {
                const files = await session.listFiles(entry.path);
                return files
                    .map((file) => ({
                        source: file.path,
                        target: posix.join(entry.name, file.relativePath),
                        ...(file.size !== undefined && { size: file.size }),
                    }))
                    .sort((a, b) => a.target.localeCompare(b.target));
            }

            default:
                return [];
        }
    }
}
