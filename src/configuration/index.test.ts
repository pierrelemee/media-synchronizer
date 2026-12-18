import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { Configuration, parseServers } from '~/configuration';

describe('parseServers', () => {
    it('accepts URL strings and objects', () => {
        const servers = parseServers(
            JSON.stringify({
                local: 'file:///mnt/in',
                seedbox: { url: 'sftp://me@host/dl', privateKey: 'KEY', passphrase: 'pp' },
            }),
        );
        assert.deepEqual(servers.get('local'), { url: 'file:///mnt/in' });
        assert.deepEqual(servers.get('seedbox'), { url: 'sftp://me@host/dl', privateKey: 'KEY', passphrase: 'pp' });
    });

    it('is empty when the variable is missing', () => {
        assert.equal(parseServers(undefined).size, 0);
    });

    it('rejects invalid values', () => {
        assert.throws(() => parseServers('{oops'), /MEDIA_SERVER_URLS is not valid JSON/);
        assert.throws(() => parseServers('["a"]'), /must be a JSON object/);
        assert.throws(() => parseServers('{"a":{"password":"x"}}'), /MEDIA_SERVER_URLS\.a\.url/);
        assert.throws(() => parseServers('{"a":{"url":"sftp://h","password":1}}'), /MEDIA_SERVER_URLS\.a\.password/);
    });
});

describe('Configuration', () => {
    it('reads values lazily from the environment', () => {
        const configuration = new Configuration({ MEDIA_SERVER_URLS: '{oops', DATABASE_URL: 'sqlite::memory:' });
        assert.equal(configuration.databaseUrl, 'sqlite::memory:');
        assert.equal(configuration.destination, undefined);
        assert.throws(() => configuration.servers);
    });
});
