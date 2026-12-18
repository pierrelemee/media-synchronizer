/**
 * A known server, as declared in `MEDIA_SERVER_URLS`.
 * `privateKey` is the key content (not a path).
 */
export type ServerDefinition = {
    url: string;
    privateKey?: string;
    passphrase?: string;
    password?: string;
};

export const SERVERS_VARIABLE = 'MEDIA_SERVER_URLS';

/**
 * Application configuration, read from the environment.
 * Values are parsed lazily so that commands that don't need them never fail on them.
 */
export class Configuration {
    #servers: Map<string, ServerDefinition> | undefined;

    constructor(private readonly env: NodeJS.ProcessEnv = process.env) {}

    /** Known servers by alias. */
    get servers(): Map<string, ServerDefinition> {
        this.#servers ??= parseServers(this.env[SERVERS_VARIABLE]);
        return this.#servers;
    }

    /** Default destination of `sync`. */
    get destination(): string | undefined {
        return this.env.MEDIA_SYNCHRONIZER_DESTINATION || undefined;
    }

    /** Database connection URL; SQLite in the home directory when missing. */
    get databaseUrl(): string | undefined {
        return this.env.DATABASE_URL || undefined;
    }
}

export function parseServers(raw: string | undefined): Map<string, ServerDefinition> {
    const servers = new Map<string, ServerDefinition>();
    if (!raw?.trim()) {
        return servers;
    }

    let parsed: unknown;
    try {
        parsed = JSON.parse(raw);
    } catch (error) {
        throw new Error(`${SERVERS_VARIABLE} is not valid JSON: ${(error as Error).message}`);
    }

    if (!isRecord(parsed)) {
        throw new Error(`${SERVERS_VARIABLE} must be a JSON object mapping aliases to servers`);
    }

    for (const [alias, value] of Object.entries(parsed)) {
        servers.set(alias, parseServerDefinition(alias, value));
    }

    return servers;
}

function parseServerDefinition(alias: string, value: unknown): ServerDefinition {
    if (typeof value === 'string') {
        return { url: value };
    }

    const where = `${SERVERS_VARIABLE}.${alias}`;
    if (!isRecord(value)) {
        throw new Error(`${where} must be a URL string or an object with a "url"`);
    }
    if (typeof value.url !== 'string' || !value.url) {
        throw new Error(`${where}.url must be a non-empty string`);
    }

    const definition: ServerDefinition = { url: value.url };
    for (const field of ['privateKey', 'passphrase', 'password'] as const) {
        const fieldValue = value[field];
        if (fieldValue === undefined) {
            continue;
        }
        if (typeof fieldValue !== 'string') {
            throw new Error(`${where}.${field} must be a string`);
        }
        definition[field] = fieldValue;
    }

    return definition;
}

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}
