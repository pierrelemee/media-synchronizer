export type ParsedMedia =
    | { kind: 'film'; title: string; year: number }
    | { kind: 'tv'; show: string; season: number; episode?: number }
    | { kind: 'unknown' };

const EXTENSION = /\.(mkv|avi|mp4|m4v|mov|wmv|ts|srt|sub|idx|ass|nfo)$/i;

const TV_PATTERNS = [
    // Show.Name.S01E02, Show Name - S01, Show.Name.S01.E02
    /^(?<show>.*?)[\s-]*\bS(?<season>\d{1,2})[\s.]?(?:E(?<episode>\d{1,3}))?\b/i,
    // Show Name Season 1
    /^(?<show>.*?)[\s-]*\bSeason\s*(?<season>\d{1,2})\b/i,
    // Show Name 1x02
    /^(?<show>.*?)[\s-]*\b(?<season>\d{1,2})x(?<episode>\d{2,3})\b/i,
];

const YEAR = /[([]?\b((?:19|20)\d{2})\b[)\]]?/g;

/**
 * Guesses what a release name holds: a film (`Title.2021.1080p.WEB-DL-GRP`)
 * or a TV season / episode (`Show.S01E02.720p`). Everything after the year or
 * the season marker (quality, codec, release group…) is dropped.
 */
export class EntryNameParser {
    parse(name: string): ParsedMedia {
        const normalized = name.replace(EXTENSION, '').replace(/[._]+/g, ' ').trim();

        for (const pattern of TV_PATTERNS) {
            const match = pattern.exec(normalized);
            const show = cleanTitle(match?.groups?.show ?? '');
            if (match?.groups && show) {
                const episode = match.groups.episode;
                return {
                    kind: 'tv',
                    show,
                    season: Number(match.groups.season),
                    ...(episode !== undefined && { episode: Number(episode) }),
                };
            }
        }

        // The last year that isn't at the very start is the release year:
        // "Blade Runner 2049 2017 1080p" → "Blade Runner 2049" (2017).
        const years = [...normalized.matchAll(YEAR)].filter((match) => match.index > 0);
        const last = years.at(-1);
        if (last) {
            const title = cleanTitle(normalized.slice(0, last.index));
            if (title) {
                return { kind: 'film', title, year: Number(last[1]) };
            }
        }

        return { kind: 'unknown' };
    }
}

function cleanTitle(value: string): string {
    return value
        .replace(/[\s\-([]+$/, '')
        .replace(/\s+/g, ' ')
        .trim();
}
