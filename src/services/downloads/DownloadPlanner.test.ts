import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { EntrySession } from '~/services/entries/EntryReader';
import { DownloadPlanner } from './DownloadPlanner';

const session: EntrySession = {
    list: async () => [],
    listFiles: async (path) => [
        { path: `${path}/b/2.mkv`, relativePath: 'b/2.mkv', size: 2 },
        { path: `${path}/1.mkv`, relativePath: '1.mkv' },
    ],
    download: async () => {},
    [Symbol.asyncDispose]: async () => {},
};

describe('DownloadPlanner', () => {
    const planner = new DownloadPlanner();

    it('plans one download for a file', async () => {
        assert.deepEqual(await planner.plan(session, { name: 'a.mkv', path: '/dl/a.mkv', type: 'file', size: 5 }), [
            { source: '/dl/a.mkv', target: 'a.mkv', size: 5 },
        ]);
    });

    it('plans every file of a directory, keeping its layout', async () => {
        assert.deepEqual(await planner.plan(session, { name: 'Dir', path: '/dl/Dir', type: 'directory' }), [
            { source: '/dl/Dir/1.mkv', target: 'Dir/1.mkv' },
            { source: '/dl/Dir/b/2.mkv', target: 'Dir/b/2.mkv', size: 2 },
        ]);
    });

    it('skips other entry types', async () => {
        assert.deepEqual(await planner.plan(session, { name: 'fifo', path: '/dl/fifo', type: 'other' }), []);
    });
});
