import { EntitySchema } from 'typeorm';
import type { EntryType } from '~/services/entries/EntryReader';

export type EntryStatus = 'detected' | 'downloading' | 'downloaded' | 'failed';

export type EntryRecord = {
    id: number;
    /** Server alias, or source URL without credentials. */
    source: string;
    path: string;
    name: string;
    type: EntryType;
    size: number | null;
    modifiedAt: Date | null;
    status: EntryStatus;
    error: string | null;
    detectedAt: Date;
    downloadedAt: Date | null;
};

/** `bigint` columns come back as strings with some drivers (pg). */
const bigintAsNumber = {
    to: (value: number | null) => value,
    from: (value: string | number | null) => (value === null ? null : Number(value)),
};

export const EntrySchema = new EntitySchema<EntryRecord>({
    name: 'Entry',
    tableName: 'entries',
    columns: {
        id: { type: Number, primary: true, generated: true },
        source: { type: String, length: 255 },
        path: { type: String, length: 512 },
        name: { type: String, length: 512 },
        type: { type: String, length: 16 },
        size: { type: 'bigint', nullable: true, transformer: bigintAsNumber },
        modifiedAt: { type: Date, nullable: true },
        status: { type: String, length: 16 },
        error: { type: 'text', nullable: true },
        detectedAt: { type: Date },
        downloadedAt: { type: Date, nullable: true },
    },
    uniques: [{ name: 'UQ_entries_source_path', columns: ['source', 'path'] }],
});
