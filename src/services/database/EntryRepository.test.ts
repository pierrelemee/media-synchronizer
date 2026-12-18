import 'reflect-metadata';
import assert from 'node:assert/strict';
import { after, describe, it } from 'node:test';
import { Configuration } from '~/configuration';
import type { RemoteEntry } from '~/services/entries/EntryReader';
import { Database } from './Database';
import { EntryRepository } from './EntryRepository';

const database = new Database(new Configuration({ DATABASE_URL: 'sqlite::memory:' }));
const repository = new EntryRepository(database);
after(() => database.close());

const entry = (name: string): RemoteEntry => ({ name, path: `/dl/${name}`, type: 'file', size: 3_000_000_000 });

describe('EntryRepository', () => {
    it('detects new entries and remembers downloaded ones', async () => {
        const [a, b, c] = [entry('a'), entry('b'), entry('c')];
        assert.deepEqual(await repository.findNew('seedbox', [a, b, c]), [a, b, c]);

        await repository.markDownloaded('seedbox', a);
        await repository.markDownloading('seedbox', b);
        await repository.markFailed('seedbox', c, new Error('boom'));

        // Interrupted and failed downloads are retried.
        assert.deepEqual(await repository.findNew('seedbox', [a, b, c]), [b, c]);
        // Sources are independent.
        assert.deepEqual(await repository.findNew('other', [a]), [a]);

        const statuses = await repository.statuses('seedbox', [a, b, c]);
        assert.deepEqual([...statuses.entries()].sort(), [
            ['/dl/a', 'downloaded'],
            ['/dl/b', 'downloading'],
            ['/dl/c', 'failed'],
        ]);
    });

    it('updates an existing row instead of duplicating it', async () => {
        const d = entry('d');
        await repository.markFailed('seedbox', d, 'first');
        await repository.markDownloaded('seedbox', d);
        const records = await (await database.getDataSource()).getRepository('Entry').findBy({ path: '/dl/d' });
        assert.equal(records.length, 1);
        assert.equal(records[0]!.status, 'downloaded');
        assert.equal(records[0]!.error, null);
        assert.equal(records[0]!.size, 3_000_000_000);
    });
});
