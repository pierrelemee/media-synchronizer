import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { parseFindFilesOutput, parseFindOutput, parseLsOutput, shellQuote } from './parseListing';

describe('parseListing', () => {
    it('parses find -printf output', () => {
        const output = 'd\t4096\t1700000000.5\tShow.S01\nf\t1234\t1700000100\tMovie 2021.mkv\nl\t9\t1700000200\tlink\n';
        assert.deepEqual(parseFindOutput('/dl', output), [
            { name: 'Show.S01', path: '/dl/Show.S01', type: 'directory', size: 4096, modifiedAt: new Date(1700000000500) },
            { name: 'Movie 2021.mkv', path: '/dl/Movie 2021.mkv', type: 'file', size: 1234, modifiedAt: new Date(1700000100000) },
            { name: 'link', path: '/dl/link', type: 'symlink', size: 9, modifiedAt: new Date(1700000200000) },
        ]);
    });

    it('keeps only files from a recursive find', () => {
        const output = 'd\t0\t0\tSub\nf\t10\t0\tSub/a.mkv\nf\t20\t0\tb.srt\n';
        assert.deepEqual(parseFindFilesOutput('/dl/Show', output), [
            { path: '/dl/Show/Sub/a.mkv', relativePath: 'Sub/a.mkv', size: 10 },
            { path: '/dl/Show/b.srt', relativePath: 'b.srt', size: 20 },
        ]);
    });

    it('parses ls -1Ap output', () => {
        assert.deepEqual(parseLsOutput('/dl', 'Show.S01/\nmovie.mkv\n'), [
            { name: 'Show.S01', path: '/dl/Show.S01', type: 'directory' },
            { name: 'movie.mkv', path: '/dl/movie.mkv', type: 'file' },
        ]);
    });

    it('quotes for the shell', () => {
        assert.equal(shellQuote("it's here"), `'it'\\''s here'`);
    });
});
