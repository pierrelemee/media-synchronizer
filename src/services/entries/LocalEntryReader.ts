import { copyFile, lstat, mkdir, readdir, stat } from 'node:fs/promises';
import { dirname, join, relative, sep } from 'node:path';
import type { ServerConnection } from '~/services/servers/ServerConnection';
import type { EntryReader, EntrySession, EntryType, RemoteEntry, RemoteFile } from './EntryReader';

/** Reads a local directory (`file://` sources). */
export class LocalEntryReader implements EntryReader {
    readonly protocols = ['file'] as const;

    async open(connection: ServerConnection): Promise<EntrySession> {
        if (connection.protocol !== 'file') {
            throw new Error(`LocalEntryReader cannot open ${connection.protocol}://`);
        }

        return {
            async list(path) {
                const entries: RemoteEntry[] = [];
                for (const name of await readdir(path)) {
                    const fullPath = join(path, name);
                    const stats = await lstat(fullPath);
                    const type: EntryType = stats.isFile()
                        ? 'file'
                        : stats.isDirectory()
                          ? 'directory'
                          : stats.isSymbolicLink()
                            ? 'symlink'
                            : 'other';
                    entries.push({ name, path: fullPath, type, size: stats.size, modifiedAt: stats.mtime });
                }
                return entries;
            },
            async listFiles(path) {
                const files: RemoteFile[] = [];
                for (const dirent of await readdir(path, { recursive: true, withFileTypes: true })) {
                    if (!dirent.isFile()) continue;
                    const fullPath = join(dirent.parentPath, dirent.name);
                    files.push({
                        path: fullPath,
                        relativePath: relative(path, fullPath).split(sep).join('/'),
                        size: (await stat(fullPath)).size,
                    });
                }
                return files;
            },
            async download(source, target, onProgress) {
                await mkdir(dirname(target), { recursive: true });
                await copyFile(source, target);
                if (onProgress) {
                    const { size } = await stat(target);
                    onProgress({ transferred: size, total: size });
                }
            },
            async [Symbol.asyncDispose]() {},
        };
    }
}
