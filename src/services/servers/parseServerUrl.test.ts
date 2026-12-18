import assert from 'node:assert/strict';
import { userInfo } from 'node:os';
import { describe, it } from 'node:test';
import { looksLikeUrl, parseServerUrl } from './parseServerUrl';

describe('parseServerUrl', () => {
    it('parses a full sftp URL', () => {
        assert.deepEqual(parseServerUrl('sftp://me:p%40ss@host.com:2222/media/My%20Shows'), {
            protocol: 'sftp',
            host: 'host.com',
            port: 2222,
            username: 'me',
            password: 'p@ss',
            path: '/media/My Shows',
        });
    });

    it('applies defaults to an scp URL', () => {
        assert.deepEqual(parseServerUrl('scp://host.com'), {
            protocol: 'scp',
            host: 'host.com',
            port: 22,
            username: userInfo().username,
            path: '/',
        });
    });

    it('parses a file URL', () => {
        assert.deepEqual(parseServerUrl('file:///mnt/in%20coming'), { protocol: 'file', path: '/mnt/in coming' });
    });

    it('rejects unsupported schemes and invalid URLs', () => {
        assert.throws(() => parseServerUrl('ftp://host/path'), /Unsupported scheme "ftp:\/\/"/);
        assert.throws(() => parseServerUrl('sftp://'), /Invalid URL|Missing host/);
    });

    it('tells URLs from aliases', () => {
        assert.equal(looksLikeUrl('sftp://host'), true);
        assert.equal(looksLikeUrl('seedbox'), false);
    });
});
