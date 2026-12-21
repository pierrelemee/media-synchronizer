import assert from 'node:assert/strict';
import { mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { ConnectionResolver } from './ConnectionResolver';

const resolver = new ConnectionResolver();

describe('ConnectionResolver', () => {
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

    it('accepts a password in the URL', async () => {
        const source = await resolver.resolve('sftp://me:secret@seed.host/dl');
        assert.ok(source.connection.protocol === 'sftp');
        assert.equal(source.connection.password, 'secret');
    });

    it('resolves a file:// URL', async () => {
        const source = await resolver.resolve('file:///mnt/in');
        assert.equal(source.id, 'file:///mnt/in');
    });

    it('requires credentials for an SSH URL', async () => {
        await assert.rejects(resolver.resolve('sftp://me@other.host/dl'), /No credentials .*--key/);
    });

    it('rejects --key with a file:// source', async () => {
        await assert.rejects(resolver.resolve('file:///mnt/in', { key: '/tmp/key' }), /cannot be used with a file:\/\/ source/);
    });

    it('rejects a source that is not a URL', async () => {
        await assert.rejects(resolver.resolve('seedbox'), /Invalid source "seedbox": expected a URL/);
    });
});
