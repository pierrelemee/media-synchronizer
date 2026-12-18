import type { Protocol, ServerConnection } from '~/services/servers/ServerConnection';

export type EntryType = 'file' | 'directory' | 'symlink' | 'other';

/** An entry of a source directory. */
export type RemoteEntry = {
    name: string;
    /** Full path on the source. */
    path: string;
    type: EntryType;
    /** Unknown when the listing can't tell (e.g. `ls` fallback over SCP). */
    size?: number;
    modifiedAt?: Date;
};

/** A file found under a directory entry. */
export type RemoteFile = {
    /** Full path on the source. */
    path: string;
    /** Path relative to the listed directory, using `/`. */
    relativePath: string;
    size?: number;
};

export type DownloadProgress = {
    transferred: number;
    total?: number;
};

/** An open connection to a source. Close it with `await using`. */
export interface EntrySession extends AsyncDisposable {
    /** Entries directly inside `path`, without `.` and `..`. */
    list(path: string): Promise<RemoteEntry[]>;
    /** Every regular file under `path`, recursively. */
    listFiles(path: string): Promise<RemoteFile[]>;
    /** Downloads one file to a local path; parent directories are created. */
    download(source: string, target: string, onProgress?: (progress: DownloadProgress) => void): Promise<void>;
}

export interface EntryReader {
    readonly protocols: readonly Protocol[];
    open(connection: ServerConnection): Promise<EntrySession>;
}
