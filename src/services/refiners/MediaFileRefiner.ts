import { posix } from 'node:path';
import type { Download } from '~/services/downloads/Download';
import type { RemoteEntry } from '~/services/entries/EntryReader';
import { AbstractFileRefiner } from './AbstractFileRefiner';
import type { EntryNameParser } from './EntryNameParser';

const VIDEO_EXTENSIONS = new Set(['.mkv', '.avi', '.mp4']);
const SUBTITLE_EXTENSIONS = new Set(['.srt', '.sub']);

/**
 * Renames video and subtitle files after the media found in the entry name:
 * - films: `Films/Title (Year)/Title (Year).ext`
 * - TV:    `Series/Show/Season 01/Show - S01E02.ext`
 * Other files of a recognized entry move into that folder, keeping their layout.
 * Unrecognized entries and name clashes keep the planned path.
 */
export class MediaFileRefiner extends AbstractFileRefiner {
    constructor(private readonly parser: EntryNameParser) {
        super();
    }

    refine(entry: RemoteEntry, downloads: Download[]): Download[] {
        const media = this.parser.parse(entry.name);
        if (media.kind === 'unknown') {
            return downloads;
        }

        const used = new Set<string>();
        // Largest files first, so the main video wins over samples.
        const ordered = [...downloads].sort((a, b) => (b.size ?? 0) - (a.size ?? 0));
        const targets = new Map<Download, string>();

        for (const download of ordered) {
            const extension = posix.extname(download.target).toLowerCase();
            const isVideo = VIDEO_EXTENSIONS.has(extension);
            const isSubtitle = SUBTITLE_EXTENSIONS.has(extension);
            if (!isVideo && !isSubtitle) continue;

            const suffix = isSubtitle ? languageSuffix(download.target) + extension : extension;
            let target: string | undefined;

            if (media.kind === 'film') {
                const base = safeName(`${media.title} (${media.year})`);
                target = `Films/${base}/${base}${suffix}`;
            } else {
                const fileMedia = this.parser.parse(posix.basename(download.target));
                const episode =
                    fileMedia.kind === 'tv' && fileMedia.episode !== undefined ? fileMedia.episode : media.episode;
                const season = fileMedia.kind === 'tv' ? fileMedia.season : media.season;
                const show = safeName(media.show);
                const folder = `Series/${show}/Season ${pad(season)}`;
                target =
                    episode === undefined
                        ? `${folder}/${posix.basename(download.target)}`
                        : `${folder}/${show} - S${pad(season)}E${pad(episode)}${suffix}`;
            }

            if (!used.has(target)) {
                used.add(target);
                targets.set(download, target);
            }
        }

        // Other files (nfo, samples, extras…) follow into the media folder, keeping
        // their layout inside the entry.
        const folder =
            media.kind === 'film'
                ? `Films/${safeName(`${media.title} (${media.year})`)}`
                : `Series/${safeName(media.show)}/Season ${pad(media.season)}`;

        return downloads.map((download) => {
            const target = targets.get(download);
            if (target) {
                return { ...download, target };
            }
            const inside = download.target.startsWith(`${entry.name}/`)
                ? download.target.slice(entry.name.length + 1)
                : posix.basename(download.target);
            const extra = `${folder}/${inside}`;
            if (used.has(extra)) {
                return download;
            }
            used.add(extra);
            return { ...download, target: extra };
        });
    }
}

/** `.en` in `movie.en.srt`, empty otherwise. */
function languageSuffix(path: string): string {
    const match = /\.([a-z]{2,3})\.[a-z0-9]+$/i.exec(posix.basename(path));
    return match ? `.${match[1]!.toLowerCase()}` : '';
}

function pad(value: number): string {
    return String(value).padStart(2, '0');
}

function safeName(value: string): string {
    return value.replace(/[/\\:*?"<>|]/g, '').trim();
}
