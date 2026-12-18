import 'reflect-metadata';
import { existsSync } from 'node:fs';
import { container } from './services';
import { Database } from './services/database/Database';
import { MediaSynchronizerCommand } from './services/MediaSynchronizerCommand';

if (existsSync('.env')) {
    process.loadEnvFile('.env');
}

try {
    await container.get(MediaSynchronizerCommand).run();
} catch (error) {
    console.error(`error: ${error instanceof Error ? error.message : String(error)}`);
    if (process.env.DEBUG && error instanceof Error) {
        console.error(error.stack);
    }
    process.exitCode = 1;
} finally {
    await container.get(Database).close();
}
