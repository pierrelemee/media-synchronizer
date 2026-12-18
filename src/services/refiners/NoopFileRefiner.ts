import type { Download } from '~/services/downloads/Download';
import type { RemoteEntry } from '~/services/entries/EntryReader';
import { AbstractFileRefiner } from './AbstractFileRefiner';

/** Keeps the source layout. */
export class NoopFileRefiner extends AbstractFileRefiner {
    refine(_entry: RemoteEntry, downloads: Download[]): Download[] {
        return downloads;
    }
}
