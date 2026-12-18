import { Container, type ServiceIdentifier } from 'inversify';
import type { Command } from 'commander';
import { ListCommand } from '~/commands/ListCommand';
import { SynchronizeCommand } from '~/commands/SynchronizeCommand';
import { Configuration } from '~/configuration';
import { Database } from './database/Database';
import { EntryRepository } from './database/EntryRepository';
import { DownloadPlanner } from './downloads/DownloadPlanner';
import { EntriesReader } from './entries/EntriesReader';
import type { EntryReader } from './entries/EntryReader';
import { LocalEntryReader } from './entries/LocalEntryReader';
import { ScpEntryReader } from './entries/ScpEntryReader';
import { SftpEntryReader } from './entries/SftpEntryReader';
import { MediaSynchronizerCommand } from './MediaSynchronizerCommand';
import { AbstractFileRefiner } from './refiners/AbstractFileRefiner';
import { EntryNameParser } from './refiners/EntryNameParser';
import { MediaFileRefiner } from './refiners/MediaFileRefiner';
import { NoopFileRefiner } from './refiners/NoopFileRefiner';
import { ConnectionResolver } from './servers/ConnectionResolver';
import { Synchronizer } from './sync/Synchronizer';

/**
 * Services are bound with explicit factories (`toResolvedValue`) listing their
 * dependencies, rather than @injectable/@inject: tsx (esbuild) does not emit
 * the decorator metadata Inversify would need to infer them.
 */

export const TYPES = {
    Command: Symbol.for('Command') as ServiceIdentifier<Command>,
    EntryReader: Symbol.for('EntryReader') as ServiceIdentifier<EntryReader>,
} as const;

export const container = new Container({ defaultScope: 'Singleton' });

// Configuration and storage
container.bind(Configuration).toResolvedValue(() => new Configuration(process.env));
container.bind(Database).toResolvedValue((configuration: Configuration) => new Database(configuration), [Configuration]);
container
    .bind(EntryRepository)
    .toResolvedValue((database: Database) => new EntryRepository(database), [Database]);

// Sources
container
    .bind(ConnectionResolver)
    .toResolvedValue((configuration: Configuration) => new ConnectionResolver(configuration), [Configuration]);
container.bind(TYPES.EntryReader).toResolvedValue(() => new SftpEntryReader());
container.bind(TYPES.EntryReader).toResolvedValue(() => new ScpEntryReader());
container.bind(TYPES.EntryReader).toResolvedValue(() => new LocalEntryReader());
container
    .bind(EntriesReader)
    .toResolvedValue(
        (readers: EntryReader[]) => new EntriesReader(readers),
        [{ serviceIdentifier: TYPES.EntryReader, isMultiple: true }],
    );

// Pipeline
container.bind(DownloadPlanner).toResolvedValue(() => new DownloadPlanner());
container.bind(EntryNameParser).toResolvedValue(() => new EntryNameParser());
container
    .bind(AbstractFileRefiner)
    .toResolvedValue((parser: EntryNameParser) => new MediaFileRefiner(parser), [EntryNameParser]);
container.bind(NoopFileRefiner).toResolvedValue(() => new NoopFileRefiner());
container
    .bind(Synchronizer)
    .toResolvedValue(
        (reader: EntriesReader, repository: EntryRepository, planner: DownloadPlanner) =>
            new Synchronizer(reader, repository, planner),
        [EntriesReader, EntryRepository, DownloadPlanner],
    );

// Commands: one binding per command, all under the same identifier.
container
    .bind(TYPES.Command)
    .toResolvedValue(
        (
            configuration: Configuration,
            resolver: ConnectionResolver,
            synchronizer: Synchronizer,
            refiner: AbstractFileRefiner,
            noopRefiner: NoopFileRefiner,
        ) => new SynchronizeCommand(configuration, resolver, synchronizer, refiner, noopRefiner),
        [Configuration, ConnectionResolver, Synchronizer, AbstractFileRefiner, NoopFileRefiner],
    );
container
    .bind(TYPES.Command)
    .toResolvedValue(
        (resolver: ConnectionResolver, reader: EntriesReader, repository: EntryRepository) =>
            new ListCommand(resolver, reader, repository),
        [ConnectionResolver, EntriesReader, EntryRepository],
    );

// Program: receives every bound command.
container
    .bind(MediaSynchronizerCommand)
    .toResolvedValue(
        (commands: Command[]) => new MediaSynchronizerCommand(commands),
        [{ serviceIdentifier: TYPES.Command, isMultiple: true }],
    );
