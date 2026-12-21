# media-synchronizer

CLI that periodically checks a remote directory, detects new entries, turns each new entry into a set of downloads, renames them according to the media they contain, and downloads them to a local destination. Enriching the media files' metadata comes later.

## Pipeline (one `sync` run)

1. **Source**: a URL given on the command line. `sftp://`, `scp://` and `file://` are supported; SSH sources authenticate with `--key <file>` (optionally `--passphrase`) or a password in the URL. One `EntryReader` per scheme lists the top-level entries; `EntriesReader` picks the reader for a connection's protocol.
2. **Detection**: `EntryRepository` (TypeORM) compares the listed entries with the database. An entry is new if it has no row yet, or its row is `failed` or `downloading` (an interrupted run).
3. **Planning**: `DownloadPlanner` turns a new entry into `Download`s (one per file; a directory entry is listed recursively).
4. **Refining**: an `AbstractFileRefiner` renames download targets from the entry name, which tells whether it's a film (`Films/Title (Year)/…`) or a TV season or episode (`Series/Show/Season 01/Show - S01E02.ext`). The entry's other files move into the same folder; unrecognized entries keep the source layout (`MediaFileRefiner`, or `NoopFileRefiner` with `--no-refine`).
5. **Download**: the entry's reader downloads the files one by one (currently) into the destination, writing each to `<target>.part` and renaming it when complete.
6. **Enrichment (future)**: `MetadataEnricher` will update the downloaded `.mkv` / `.avi` / `.mp4` files with the right title, info and cover art for the film or episode.

## Configuration (env)

Sources and destinations come from the command line (`synchronize <source> <destination>`, `list <source>`); the environment only holds:

- `DATABASE_URL`: `postgres://`, `mysql://` or `sqlite:`. Without it, SQLite at `~/.media-synchronizer/database.sqlite`.
- `src/main.ts` loads `.env` from the current directory when it exists. `.env.example` documents the format.

## Tooling

- pnpm, Node ≥ 24.
- `pnpm start …` / `pnpm dev`: run with tsx. It doesn't check types, so run `pnpm typecheck` too.
- `pnpm test`: Node's built-in test runner through tsx (`src/**/*.test.ts`).
- `pnpm build`: tsdown → `dist/main.mjs`, dependencies kept external. `pnpm start:prod` runs it.
- Docker: `Dockerfile` builds the bundle and installs production dependencies; `docker/run.sh` is the entrypoint, passing `CMD` to the CLI once, or every `$DELAY` (`60s`, `5m`, `3h`, `1d`).
- `pnpm-workspace.yaml` `allowBuilds` are all `false`: better-sqlite3 ships prebuilt binaries and ssh2 works without its native addon.

## Conventions

- **Imports:** no file extensions and no `/index`. `~/` is `src/`.
- **Commands:** classes extending commander's `Command` (in `src/commands/`), registered under `TYPES.Command` and added to `MediaSynchronizerCommand`.
- **Dependency injection:** Inversify, with explicit factory bindings (`toResolvedValue(factory, [deps])`) in `src/services/index.ts`. No `@injectable` / `@inject`: tsx (esbuild) doesn't emit decorator metadata.
- **Database entities:** TypeORM's `EntitySchema`, not decorators, for the same reason.
- **SSH transfers:** the `node-scp` package (not "scp-node"). Listing over `scp://` runs `find`/`ls` through `client.ssh`, because `client.fs` only exists over SFTP.
