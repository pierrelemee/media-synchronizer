import type { Download } from '~/services/downloads/Download';
import type { RemoteEntry } from '~/services/entries/EntryReader';

/**
 * Decides where the files of an entry land in the destination,
 * e.g. by renaming them after the media the entry contains.
 */
export abstract class AbstractFileRefiner {
    abstract refine(entry: RemoteEntry, downloads: Download[]): Download[];
}
