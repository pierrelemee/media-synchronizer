import { userInfo } from 'node:os';
import { fileURLToPath } from 'node:url';
import type { ServerConnection } from './ServerConnection';

export const SUPPORTED_SCHEMES = ['sftp://', 'scp://', 'file://'] as const;

/** Whether the value looks like a URL (`scheme://…`) rather than an alias. */
export function looksLikeUrl(value: string): boolean {
    return /^[a-z][a-z0-9+.-]*:\/\//i.test(value);
}

/**
 * Parses `sftp://[user[:password]@]host[:port]/path`, `scp://…` (same shape)
 * or `file:///absolute/path`.
 */
export function parseServerUrl(value: string): ServerConnection {
    let url: URL;
    try {
        url = new URL(value);
    } catch {
        throw new Error(`Invalid URL: ${value}`);
    }

    switch (url.protocol) {
        case 'file:':
            if (url.username || url.password) {
                throw new Error(`file:// URLs cannot hold credentials: ${value}`);
            }
            return { protocol: 'file', path: fileURLToPath(url) };

        case 'sftp:':
        case 'scp:': {
            if (!url.hostname) {
                throw new Error(`Missing host in ${value}`);
            }
            const password = url.password ? decodeURIComponent(url.password) : undefined;
            return {
                protocol: url.protocol === 'sftp:' ? 'sftp' : 'scp',
                host: url.hostname,
                port: url.port ? Number(url.port) : 22,
                username: url.username ? decodeURIComponent(url.username) : userInfo().username,
                ...(password !== undefined && { password }),
                path: decodeURIComponent(url.pathname) || '/',
            };
        }

        default:
            throw new Error(
                `Unsupported scheme "${url.protocol}//" in ${value}. Supported: ${SUPPORTED_SCHEMES.join(', ')}`,
            );
    }
}
