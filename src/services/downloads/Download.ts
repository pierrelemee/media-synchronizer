/** A file to download. */
export type Download = {
    /** Full path on the source. */
    source: string;
    /** Path relative to the destination directory, using `/`. */
    target: string;
    size?: number;
};
