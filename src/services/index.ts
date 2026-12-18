import { Container, type ServiceIdentifier } from 'inversify';
import type { Command } from 'commander';
import { MediaSynchronizerCommand } from './MediaSynchronizerCommand';
import { SyncCommand } from '~/commands/sync';

/**
 * Node runs these .ts files with type stripping, which does not support
 * decorators, so @injectable/@inject are not used. Every service is bound
 * with an explicit factory (`toResolvedValue`) that lists its dependencies.
 */

export const TYPES = {
    Command: Symbol.for('Command') as ServiceIdentifier<Command>,
} as const;

export const container = new Container({ defaultScope: 'Singleton' });

// Commands: one binding per command, all under the same identifier.
container.bind(TYPES.Command).toResolvedValue(() => new SyncCommand());

// Program: receives every bound command.
container
    .bind(MediaSynchronizerCommand)
    .toResolvedValue(
        (commands: Command[]) => new MediaSynchronizerCommand(commands),
        [{ serviceIdentifier: TYPES.Command, isMultiple: true }],
    );

