/**
 * Application configuration, read from the environment.
 */
export class Configuration {
    constructor(private readonly env: NodeJS.ProcessEnv = process.env) {}

    /** Database connection URL; SQLite in the home directory when missing. */
    get databaseUrl(): string | undefined {
        return this.env.DATABASE_URL || undefined;
    }
}
