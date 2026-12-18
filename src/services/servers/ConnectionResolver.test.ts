import assert from 'node:assert/strict';
import { mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { Configuration } from '~/configuration';
import { ConnectionResolver } from './ConnectionResolver';

const resolver = new ConnectionResolver(
    new Configuration({
        MEDIA_SERVER_URLS: JSON.stringify({
            seedbox: { url: 'sftp://me@seed.host/dl', privateKey: 'KEY' },
            local: 'file:///mnt/in',
        }),
    }),
);

describe('ConnectionResolver', () => {
    it('resolves an alias with its credentials', async () => {
        const source = await resolver.resolve('seedbox');
        assert.equal(source.id, 'seedbox');
        assert.equal(source.connection.protocol, 'sftp');
        assert.equal('privateKey' in source.connection && source.connection.privateKey, 'KEY');
    });

    it('reads --key for a URL and identifies it without credentials', async () => {
        const directory = await mkdtemp(join(tmpdir(), 'media-sync-'));
        const key = join(directory, 'id_test');
        await writeFile(key, 'FILE KEY');

        const source = await resolver.resolve('scp://me:secret@nas.local:2200/media', { key, passphrase: 'pp' });
        assert.equal(source.id, 'scp://me@nas.local:2200/media');
        assert.ok(source.connection.protocol === 'scp');
        assert.equal(String(source.connection.privateKey), 'FILE KEY');
        assert.equal(source.connection.passphrase, 'pp');
    });

    it('requires credentials for an SSH URL', async () => {
        await assert.rejects(resolver.resolve('sftp://me@other.host/dl'), /No credentials .*--key/);
    });

    it('rejects --key with a file:// source', async () => {
        await assert.rejects(resolver.resolve('local', { key: '/tmp/key' }), /cannot be used with a file:\/\/ source/);
    });

    it('lists known aliases for an unknown server', async () => {
        await assert.rejects(resolver.resolve('nope'), /Unknown server "nope"\. Known aliases: seedbox, local/);
    });
});
