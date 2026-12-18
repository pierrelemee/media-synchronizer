export type SshConnection = {
    protocol: 'sftp' | 'scp';
    host: string;
    port: number;
    username: string;
    password?: string;
    privateKey?: string | Buffer;
    passphrase?: string;
    path: string;
};

export type LocalConnection = {
    protocol: 'file';
    path: string;
};

export type ServerConnection = SshConnection | LocalConnection;

export type Protocol = ServerConnection['protocol'];

/**
 * A connection together with a stable identifier of the source, used to
 * remember entries in the database. The identifier never holds credentials.
 */
export type Source = {
    id: string;
    connection: ServerConnection;
};

export function isSsh(connection: ServerConnection): connection is SshConnection {
    return connection.protocol === 'sftp' || connection.protocol === 'scp';
}

/** URL of the connection without credentials. */
export function describeConnection(connection: ServerConnection): string {
    if (!isSsh(connection)) {
        return `file://${connection.path}`;
    }
    const port = connection.port === 22 ? '' : `:${connection.port}`;
    return `${connection.protocol}://${connection.username}@${connection.host}${port}${connection.path}`;
}
