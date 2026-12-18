import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { EntryNameParser } from './EntryNameParser';

const parser = new EntryNameParser();

describe('EntryNameParser', () => {
    it('recognizes films', () => {
        assert.deepEqual(parser.parse('Some.Movie.2021.1080p.WEB-DL.x264-GRP'), { kind: 'film', title: 'Some Movie', year: 2021 });
        assert.deepEqual(parser.parse('Blade Runner 2049 (2017) 2160p.mkv'), { kind: 'film', title: 'Blade Runner 2049', year: 2017 });
        assert.deepEqual(parser.parse('2001.A.Space.Odyssey.1968.BluRay'), { kind: 'film', title: '2001 A Space Odyssey', year: 1968 });
    });

    it('recognizes season packs and episodes', () => {
        assert.deepEqual(parser.parse('Show.Name.S02.1080p.WEB-DL-GRP'), { kind: 'tv', show: 'Show Name', season: 2 });
        assert.deepEqual(parser.parse('Show.Name.S01E05.720p.mkv'), { kind: 'tv', show: 'Show Name', season: 1, episode: 5 });
        assert.deepEqual(parser.parse('Show Name - Season 3'), { kind: 'tv', show: 'Show Name', season: 3 });
        assert.deepEqual(parser.parse('Show Name 4x07 HDTV'), { kind: 'tv', show: 'Show Name', season: 4, episode: 7 });
    });

    it('returns unknown otherwise', () => {
        assert.deepEqual(parser.parse('random-file.txt'), { kind: 'unknown' });
        assert.deepEqual(parser.parse('1080p.mkv'), { kind: 'unknown' });
    });
});
