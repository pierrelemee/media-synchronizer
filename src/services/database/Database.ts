import { mkdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { DataSource, type DataSourceOptions } from 'typeorm';
import type { Configuration } from '~/configuration';
import { EntrySchema } from './EntrySchema';

export const DEFAULT_DATABASE_PATH = join(homedir(), '.media-synchronizer', 'database.sqlite');

/**
 * Lazily initialized data source: commands that never query the database
 * (e.g. `--help`) never open it.
 */
export class Database {
    #dataSource: Promise<DataSource> | undefined;

    constructor(private readonly configuration: Configuration) {}

    getDataSource(): Promise<DataSource> {
        this.#dataSource ??= new DataSource(dataSourceOptions(this.configuration.databaseUrl)).initialize();
        return this.#dataSource;
    }

    async close(): Promise<void> {
        const dataSource = await this.#dataSource?.catch(() => undefined);
        this.#dataSource = undefined;
        if (dataSource?.isInitialized) {
            await dataSource.destroy();
        }
    }
}

/**
 * - `postgres://…` / `postgresql://…` → pg
 * - `mysql://…` / `mariadb://…` → mysql2
 * - `sqlite:/path/to/file`, `sqlite:///path`, `sqlite::memory:` or nothing → better-sqlite3
 */
export function dataSourceOptions(url: string | undefined): DataSourceOptions {
    const common = { entities: [EntrySchema], synchronize: true, logging: false };

    if (!url) {
        mkdirSync(dirname(DEFAULT_DATABASE_PATH), { recursive: true });
        return { ...common, type: 'better-sqlite3', database: DEFAULT_DATABASE_PATH };
    }

    const scheme = url.slice(0, url.indexOf(':')).toLowerCase();
    switch (scheme) {
        case 'postgres':
        case 'postgresql':
            return { ...common, type: 'postgres', url };
        case 'mysql':
            return { ...common, type: 'mysql', url };
        case 'mariadb':
            return { ...common, type: 'mariadb', url };
        case 'sqlite': {
            const database = url.slice('sqlite:'.length).replace(/^\/\/(?=\/)/, '');
            if (database !== ':memory:') {
                mkdirSync(dirname(database), { recursive: true });
            }
            return { ...common, type: 'better-sqlite3', database };
        }
        default:
            throw new Error(`Unsupported DATABASE_URL scheme "${scheme}:" (use postgres://, mysql://, mariadb:// or sqlite:)`);
    }
}
