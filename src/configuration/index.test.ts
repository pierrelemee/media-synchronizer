import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { Configuration } from '~/configuration';

describe('Configuration', () => {
    it('reads the database URL from the environment', () => {
        assert.equal(new Configuration({ DATABASE_URL: 'sqlite::memory:' }).databaseUrl, 'sqlite::memory:');
        assert.equal(new Configuration({ DATABASE_URL: '' }).databaseUrl, undefined);
    });
});
