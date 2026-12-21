# media-synchronizer

Command-line tool to synchronize remote media files to a local directory

## Docker

```sh
docker build -t media-synchronizer .
```

The container's arguments (`CMD`) are passed to the CLI. Set `DELAY` (a number and a unit: `60s`, `5m`, `3h`, `1d`) to run the command again every `DELAY`; without it, the command runs once.

```sh
docker run -d --name media-synchronizer \
  -e DELAY=15m \
  -v media-synchronizer-db:/home/node/.media-synchronizer \
  -v /srv/media:/media \
  -v ~/.ssh/id_ed25519:/run/secrets/key:ro \
  media-synchronizer synchronize sftp://me@seed.example.com/downloads /media --key /run/secrets/key
```

`DELAY` is the time between two starts: a run that lasts longer than `DELAY` is followed at once by the next one, and runs never overlap. The SQLite database lives in `/home/node/.media-synchronizer` (or set `DATABASE_URL`). The container runs as `node` (uid 1000), so the destination and the key must be readable (and the destination writable) by that user.
