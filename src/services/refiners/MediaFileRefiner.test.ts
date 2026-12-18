import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { RemoteEntry } from '~/services/entries/EntryReader';
import { EntryNameParser } from './EntryNameParser';
import { MediaFileRefiner } from './MediaFileRefiner';

const refiner = new MediaFileRefiner(new EntryNameParser());
const directory = (name: string): RemoteEntry => ({ name, path: `/dl/${name}`, type: 'directory' });
const targets = (entry: RemoteEntry, files: { target: string; size?: number }[]) =>
    refiner.refine(entry, files.map((file) => ({ source: `/dl/${file.target}`, ...file }))).map((d) => d.target);

describe('MediaFileRefiner', () => {
    it('renames a film and moves its extras', () => {
        const name = 'Some.Movie.2021.1080p-GRP';
        assert.deepEqual(
            targets(directory(name), [
                { target: `${name}/movie.mkv`, size: 1000 },
                { target: `${name}/sample.mkv`, size: 10 },
                { target: `${name}/movie.en.srt`, size: 1 },
                { target: `${name}/info.nfo`, size: 1 },
            ]),
            [
                'Films/Some Movie (2021)/Some Movie (2021).mkv',
                'Films/Some Movie (2021)/sample.mkv',
                'Films/Some Movie (2021)/Some Movie (2021).en.srt',
                'Films/Some Movie (2021)/info.nfo',
            ],
        );
    });

    it('renames the episodes of a season pack', () => {
        const name = 'Show.S01.1080p';
        assert.deepEqual(
            targets(directory(name), [{ target: `${name}/Show.S01E01.mkv` }, { target: `${name}/Show.S01E02.mkv` }]),
            ['Series/Show/Season 01/Show - S01E01.mkv', 'Series/Show/Season 01/Show - S01E02.mkv'],
        );
    });

    it('renames a single episode file', () => {
        const entry: RemoteEntry = { name: 'Show.Name.S03E04.720p.mp4', path: '/dl/x', type: 'file' };
        assert.deepEqual(targets(entry, [{ target: entry.name }]), ['Series/Show Name/Season 03/Show Name - S03E04.mp4']);
    });

    it('keeps unrecognized entries as they are', () => {
        assert.deepEqual(targets(directory('stuff'), [{ target: 'stuff/a.mkv' }]), ['stuff/a.mkv']);
    });
});
