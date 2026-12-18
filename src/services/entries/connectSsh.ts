import { connect, type ScpClient } from 'node-scp';
import type { SshConnection } from '~/services/servers/ServerConnection';

export function connectSsh(connection: SshConnection): Promise<ScpClient> {
    return connect({
        host: connection.host,
        port: connection.port,
        username: connection.username,
        ...(connection.password !== undefined && { password: connection.password }),
        ...(connection.privateKey !== undefined && { privateKey: connection.privateKey }),
        ...(connection.passphrase !== undefined && { passphrase: connection.passphrase }),
        protocol: connection.protocol,
    });
}
