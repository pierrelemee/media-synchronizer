# media-synchronizer

CLI that periodically checks a remote directory, detects new entries, turns each new entry into a set of downloads, renames them according to the media they contain, and downloads them to a local destination. Enriching the media files' metadata comes later.

## Pipeline (one `sync` run)

1. **Source**: a known server alias or a URL. `sftp://`, `scp://` and `file://` are supported. One `EntryReader` per scheme lists the top-level entries; `EntriesReader` picks the reader for a connection's protocol.
2. **Detection**: `EntryRepository` (TypeORM) compares the listed entries with the database. An entry is new if it has no row yet, or its row is `failed` or `downloading` (an interrupted run).
3. **Planning**: `DownloadPlanner` turns a new entry into `Download`s (one per file; a directory entry is listed recursively).
4. **Refining**: an `AbstractFileRefiner` renames download targets from the entry name, which tells whether it's a film (`Films/Title (Year)/…`) or a TV season or episode (`Series/Show/Season 01/Show - S01E02.ext`). The entry's other files move into the same folder; unrecognized entries keep the source layout (`MediaFileRefiner`, or `NoopFileRefiner` with `--no-refine`).
5. **Download**: the entry's reader downloads the files one by one (currently) into the destination, writing each to `<target>.part` and renaming it when complete.
6. **Enrichment (future)**: `MetadataEnricher` will update the downloaded `.mkv` / `.avi` / `.mp4` files with the right title, info and cover art for the film or episode.

## Configuration (env)

- `MEDIA_SERVER_URLS`: JSON object of the **only** known servers. Each alias maps to a URL string or `{ url, privateKey?, passphrase?, password? }`, where `privateKey` is the key content.
  Any other source is a URL on the command line plus `--key <file>` (and optionally `--passphrase`).
- `DATABASE_URL`: `postgres://`, `mysql://` or `sqlite:`. Without it, SQLite at `~/.media-synchronizer/database.sqlite`.
- `MEDIA_SYNCHRONIZER_DESTINATION`: default destination for `sync`.
- `src/main.ts` loads `.env` from the current directory when it exists. `.env.example` documents the format.

## Tooling

- pnpm, Node ≥ 24.
- `pnpm start …` / `pnpm dev`: run with tsx. It doesn't check types, so run `pnpm typecheck` too.
- `pnpm test`: Node's built-in test runner through tsx (`src/**/*.test.ts`).
- `pnpm build`: tsdown → `dist/main.mjs`, dependencies kept external. `pnpm start:prod` runs it.

## Conventions

- **Imports:** no file extensions and no `/index`. `~/` is `src/`.
- **Commands:** classes extending commander's `Command` (in `src/commands/`), registered under `TYPES.Command` and added to `MediaSynchronizerCommand`.
- **Dependency injection:** Inversify, with explicit factory bindings (`toResolvedValue(factory, [deps])`) in `src/services/index.ts`. No `@injectable` / `@inject`: tsx (esbuild) doesn't emit decorator metadata.
- **Database entities:** TypeORM's `EntitySchema`, not decorators, for the same reason.
- **SSH transfers:** the `node-scp` package (not "scp-node"). Listing over `scp://` runs `find`/`ls` through `client.ssh`, because `client.fs` only exists over SFTP.
