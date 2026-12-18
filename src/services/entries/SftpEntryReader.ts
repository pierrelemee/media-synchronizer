import { posix } from 'node:path';
import type { ServerConnection } from '~/services/servers/ServerConnection';
import { connectSsh } from './connectSsh';
import type { EntryReader, EntrySession, RemoteEntry, RemoteFile } from './EntryReader';

export class SftpEntryReader implements EntryReader {
    readonly protocols = ['sftp'] as const;

    async open(connection: ServerConnection): Promise<EntrySession> {
        if (connection.protocol !== 'sftp') {
            throw new Error(`SftpEntryReader cannot open ${connection.protocol}://`);
        }

        const client = await connectSsh(connection);
        const fs = client.fs;
        if (!fs) {
            await client.close();
            throw new Error(`${connection.host} does not offer SFTP; try scp:// instead`);
        }

        const list = async (path: string): Promise<RemoteEntry[]> =>
            (await fs.list(path))
                .filter((entry) => entry.name !== '.' && entry.name !== '..')
                .map((entry) => ({
                    name: entry.name,
                    path: posix.join(path, entry.name),
                    type: entry.type,
                    size: entry.size,
                    modifiedAt: entry.mtime,
                }));

        const listFiles = async (root: string): Promise<RemoteFile[]> => {
            const files: RemoteFile[] = [];
            const walk = async (directory: string): Promise<void> => {
                for (const entry of await list(directory)) {
                    if (entry.type === 'directory') {
                        await walk(entry.path);
                    } else if (entry.type === 'file') {
                        files.push({
                            path: entry.path,
                            relativePath: posix.relative(root, entry.path),
                            ...(entry.size !== undefined && { size: entry.size }),
                        });
                    }
                }
            };
            await walk(root);
            return files;
        };

        return {
            list,
            listFiles,
            async download(source, target, onProgress) {
                await client.download(source, target, {
                    ...(onProgress && {
                        onProgress: (progress) =>
                            onProgress({
                                transferred: progress.transferred,
                                ...(progress.total !== undefined && { total: progress.total }),
                            }),
                    }),
                });
            },
            [Symbol.asyncDispose]: () => client.close(),
        };
    }
}
