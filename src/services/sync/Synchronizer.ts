import { mkdir, rename, rm } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import type { EntryRepository } from '~/services/database/EntryRepository';
import type { Download } from '~/services/downloads/Download';
import type { DownloadPlanner } from '~/services/downloads/DownloadPlanner';
import type { EntriesReader } from '~/services/entries/EntriesReader';
import type { DownloadProgress, RemoteEntry } from '~/services/entries/EntryReader';
import type { AbstractFileRefiner } from '~/services/refiners/AbstractFileRefiner';
import type { Source } from '~/services/servers/ServerConnection';

export type SyncOptions = {
    destination: string;
    refiner: AbstractFileRefiner;
    /** Plan only: no download, no database write. */
    dryRun: boolean;
};

/** Receives what happens during a sync, to report it. */
export interface SyncReporter {
    listed(entries: RemoteEntry[], newEntries: RemoteEntry[]): void;
    planned(entry: RemoteEntry, downloads: Download[]): void;
    progress(download: Download, progress: DownloadProgress): void;
    downloaded(download: Download): void;
    completed(entry: RemoteEntry): void;
    failed(entry: RemoteEntry, error: unknown): void;
}

export type SyncSummary = {
    listed: number;
    new: number;
    downloaded: number;
    failed: number;
};

export class Synchronizer {
    constructor(
        private readonly entriesReader: EntriesReader,
        private readonly repository: EntryRepository,
        private readonly planner: DownloadPlanner,
    ) {}

    async synchronize(source: Source, options: SyncOptions, reporter: SyncReporter): Promise<SyncSummary> {
        await using session = await this.entriesReader.open(source.connection);

        const entries = await session.list(source.connection.path);
        const newEntries = await this.repository.findNew(source.id, entries);
        reporter.listed(entries, newEntries);

        const summary: SyncSummary = { listed: entries.length, new: newEntries.length, downloaded: 0, failed: 0 };

        for (const entry of newEntries) {
            try {
                const downloads = options.refiner.refine(entry, await this.planner.plan(session, entry));
                reporter.planned(entry, downloads);
                if (options.dryRun) continue;

                await this.repository.markDownloading(source.id, entry);
                for (const download of downloads) {
                    const target = join(options.destination, ...download.target.split('/'));
                    const partial = `${target}.part`;
                    await mkdir(dirname(target), { recursive: true });
                    try {
                        await session.download(download.source, partial, (progress) =>
                            reporter.progress(download, progress),
                        );
                    } catch (error) {
                        await rm(partial, { force: true });
                        throw error;
                    }
                    await rename(partial, target);
                    reporter.downloaded(download);
                    // Later: hand the downloaded media file to the MetadataEnricher.
                }
                await this.repository.markDownloaded(source.id, entry);
                summary.downloaded++;
                reporter.completed(entry);
            } catch (error) {
                summary.failed++;
                reporter.failed(entry, error);
                if (!options.dryRun) {
                    await this.repository.markFailed(source.id, entry, error);
                }
            }
        }

        return summary;
    }
}
