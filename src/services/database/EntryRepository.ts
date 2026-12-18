import { In, type Repository } from 'typeorm';
import type { RemoteEntry } from '~/services/entries/EntryReader';
import type { Database } from './Database';
import { type EntryRecord, EntrySchema, type EntryStatus } from './EntrySchema';

/** Statuses that make an already known entry eligible again. */
const RETRY_STATUSES: readonly EntryStatus[] = ['failed', 'downloading', 'detected'];

export class EntryRepository {
    constructor(private readonly database: Database) {}

    async #repository(): Promise<Repository<EntryRecord>> {
        return (await this.database.getDataSource()).getRepository(EntrySchema);
    }

    /** Status of each listed entry that is already known. */
    async statuses(source: string, entries: RemoteEntry[]): Promise<Map<string, EntryStatus>> {
        if (entries.length === 0) {
            return new Map();
        }
        const records = await (await this.#repository()).find({
            where: { source, path: In(entries.map((entry) => entry.path)) },
            select: { path: true, status: true },
        });
        return new Map(records.map((record) => [record.path, record.status]));
    }

    /** Entries never seen, or whose previous download didn't complete. */
    async findNew(source: string, entries: RemoteEntry[]): Promise<RemoteEntry[]> {
        const statuses = await this.statuses(source, entries);
        return entries.filter((entry) => {
            const status = statuses.get(entry.path);
            return status === undefined || RETRY_STATUSES.includes(status);
        });
    }

    markDownloading(source: string, entry: RemoteEntry): Promise<void> {
        return this.#save(source, entry, { status: 'downloading', error: null });
    }

    markDownloaded(source: string, entry: RemoteEntry): Promise<void> {
        return this.#save(source, entry, { status: 'downloaded', error: null, downloadedAt: new Date() });
    }

    markFailed(source: string, entry: RemoteEntry, error: unknown): Promise<void> {
        const message = error instanceof Error ? error.message : String(error);
        return this.#save(source, entry, { status: 'failed', error: message });
    }

    async #save(source: string, entry: RemoteEntry, patch: Partial<EntryRecord>): Promise<void> {
        const repository = await this.#repository();
        const existing = await repository.findOneBy({ source, path: entry.path });
        await repository.save({
            ...(existing ?? { source, path: entry.path, detectedAt: new Date(), downloadedAt: null }),
            name: entry.name,
            type: entry.type,
            size: entry.size ?? null,
            modifiedAt: entry.modifiedAt ?? null,
            ...patch,
        } as EntryRecord);
    }
}
