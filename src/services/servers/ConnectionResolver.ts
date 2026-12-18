import { readFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { type Configuration, SERVERS_VARIABLE } from '~/configuration';
import { looksLikeUrl, parseServerUrl, SUPPORTED_SCHEMES } from './parseServerUrl';
import { describeConnection, isSsh, type Source } from './ServerConnection';

export type CredentialOptions = {
    /** Path to a local private key file. */
    key?: string;
    passphrase?: string;
};

/**
 * Turns a command-line `<server>` argument (a known alias or a URL) into a
 * connection with its credentials.
 */
export class ConnectionResolver {
    constructor(private readonly configuration: Configuration) {}

    async resolve(server: string, options: CredentialOptions = {}): Promise<Source> {
        const definition = this.configuration.servers.get(server);

        if (definition) {
            const connection = parseServerUrl(definition.url);
            if (isSsh(connection)) {
                if (definition.password !== undefined) connection.password = definition.password;
                if (definition.privateKey !== undefined) connection.privateKey = definition.privateKey;
                if (definition.passphrase !== undefined) connection.passphrase = definition.passphrase;
            }
            await this.#applyOptions(server, connection, options);
            return { id: server, connection };
        }

        if (!looksLikeUrl(server)) {
            const aliases = [...this.configuration.servers.keys()];
            throw new Error(
                `Unknown server "${server}". ` +
                    (aliases.length
                        ? `Known aliases: ${aliases.join(', ')}. `
                        : `No alias defined in ${SERVERS_VARIABLE}. `) +
                    `Or pass a URL (${SUPPORTED_SCHEMES.join(', ')}).`,
            );
        }

        const connection = parseServerUrl(server);
        await this.#applyOptions(server, connection, options);

        if (isSsh(connection) && connection.password === undefined && connection.privateKey === undefined) {
            throw new Error(`No credentials for ${describeConnection(connection)}: pass --key <file>`);
        }

        return { id: describeConnection(connection), connection };
    }

    async #applyOptions(server: string, connection: Source['connection'], options: CredentialOptions) {
        if (!isSsh(connection)) {
            if (options.key !== undefined || options.passphrase !== undefined) {
                throw new Error(`--key and --passphrase cannot be used with a file:// source (${server})`);
            }
            return;
        }

        if (options.key !== undefined) {
            const path = expandHome(options.key);
            try {
                connection.privateKey = await readFile(path);
            } catch (error) {
                throw new Error(`Cannot read private key ${path}: ${(error as Error).message}`);
            }
        }
        if (options.passphrase !== undefined) {
            connection.passphrase = options.passphrase;
        }
    }
}

export function expandHome(path: string): string {
    if (path === '~') return homedir();
    if (path.startsWith('~/')) return join(homedir(), path.slice(2));
    return path;
}
