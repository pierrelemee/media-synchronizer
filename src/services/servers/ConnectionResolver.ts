import { readFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { looksLikeUrl, parseServerUrl, SUPPORTED_SCHEMES } from './parseServerUrl';
import { describeConnection, isSsh, type Source } from './ServerConnection';

export type CredentialOptions = {
    /** Path to a local private key file. */
    key?: string;
    passphrase?: string;
};

/**
 * Turns a command-line source URL into a connection with its credentials.
 */
export class ConnectionResolver {
    async resolve(url: string, options: CredentialOptions = {}): Promise<Source> {
        if (!looksLikeUrl(url)) {
            throw new Error(`Invalid source "${url}": expected a URL (${SUPPORTED_SCHEMES.join(', ')})`);
        }

        const connection = parseServerUrl(url);
        await this.#applyOptions(url, connection, options);

        if (isSsh(connection) && connection.password === undefined && connection.privateKey === undefined) {
            throw new Error(`No credentials for ${describeConnection(connection)}: pass --key <file>`);
        }

        return { id: describeConnection(connection), connection };
    }

    async #applyOptions(url: string, connection: Source['connection'], options: CredentialOptions) {
        if (!isSsh(connection)) {
            if (options.key !== undefined || options.passphrase !== undefined) {
                throw new Error(`--key and --passphrase cannot be used with a file:// source (${url})`);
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
