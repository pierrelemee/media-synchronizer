import { posix } from 'node:path';
import type { EntryType, RemoteEntry, RemoteFile } from './EntryReader';

/** `find -printf` format parsed by {@link parseFindOutput}: type, size, mtime, name. */
export const FIND_FORMAT = String.raw`%y\t%s\t%T@\t%P\n`;

/** Quotes a value for a POSIX shell. */
export function shellQuote(value: string): string {
    return `'${value.replaceAll("'", `'\\''`)}'`;
}

function toEntryType(code: string): EntryType {
    switch (code) {
        case 'f':
            return 'file';
        case 'd':
            return 'directory';
        case 'l':
            return 'symlink';
        default:
            return 'other';
    }
}

type FindLine = { type: EntryType; size: number; modifiedAt: Date; relativePath: string };

function parseFindLines(output: string): FindLine[] {
    const lines: FindLine[] = [];
    for (const line of output.split('\n')) {
        if (!line) continue;
        const [type = '', size = '', mtime = '', ...rest] = line.split('\t');
        const relativePath = rest.join('\t');
        if (!relativePath) continue;
        lines.push({
            type: toEntryType(type),
            size: Number(size),
            modifiedAt: new Date(Number(mtime) * 1000),
            relativePath,
        });
    }
    return lines;
}

/** Parses the output of `find <dir> -mindepth 1 -maxdepth 1 -printf FIND_FORMAT`. */
export function parseFindOutput(directory: string, output: string): RemoteEntry[] {
    return parseFindLines(output).map((line) => ({
        name: line.relativePath,
        path: posix.join(directory, line.relativePath),
        type: line.type,
        size: line.size,
        modifiedAt: line.modifiedAt,
    }));
}

/** Parses the output of `find <dir> -mindepth 1 -type f -printf FIND_FORMAT`. */
export function parseFindFilesOutput(directory: string, output: string): RemoteFile[] {
    return parseFindLines(output)
        .filter((line) => line.type === 'file')
        .map((line) => ({
            path: posix.join(directory, line.relativePath),
            relativePath: line.relativePath,
            size: line.size,
        }));
}

/** Parses the output of `ls -1Ap <dir>` (directories end with `/`). */
export function parseLsOutput(directory: string, output: string): RemoteEntry[] {
    return output
        .split('\n')
        .filter((line) => line && line !== './' && line !== '../')
        .map((line) => {
            const isDirectory = line.endsWith('/');
            const name = isDirectory ? line.slice(0, -1) : line;
            return { name, path: posix.join(directory, name), type: isDirectory ? 'directory' : 'file' };
        });
}

/** Parses the output of `find <dir> -type f` (one full path per line). */
export function parseFindPathsOutput(directory: string, output: string): RemoteFile[] {
    return output
        .split('\n')
        .filter(Boolean)
        .map((path) => ({ path, relativePath: posix.relative(directory, path) }));
}
