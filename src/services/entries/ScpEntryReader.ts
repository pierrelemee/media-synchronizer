import type { ScpClient } from 'node-scp';
import type { ServerConnection } from '~/services/servers/ServerConnection';
import { connectSsh } from './connectSsh';
import type { EntryReader, EntrySession } from './EntryReader';
import {
    FIND_FORMAT,
    parseFindFilesOutput,
    parseFindOutput,
    parseFindPathsOutput,
    parseLsOutput,
    shellQuote,
} from './parseListing';

type ExecResult = { code: number | null; stdout: string; stderr: string };

/**
 * Lists through shell commands (the SCP protocol itself cannot list) and
 * downloads over SCP. `find -printf` (GNU) gives sizes and dates; when it's
 * missing (e.g. BusyBox), plain `ls` / `find` give names only.
 */
export class ScpEntryReader implements EntryReader {
    readonly protocols = ['scp'] as const;

    async open(connection: ServerConnection): Promise<EntrySession> {
        if (connection.protocol !== 'scp') {
            throw new Error(`ScpEntryReader cannot open ${connection.protocol}://`);
        }

        const client = await connectSsh(connection);
        const run = async (command: string): Promise<string> => {
            const result = await exec(client.ssh, command);
            if (result.code !== 0) {
                throw new Error(`"${command}" failed (exit ${result.code}): ${result.stderr.trim()}`);
            }
            return result.stdout;
        };
        const runWithFallback = async (command: string, fallback: string) => {
            const result = await exec(client.ssh, command);
            return result.code === 0 ? { stdout: result.stdout, fallback: false } : { stdout: await run(fallback), fallback: true };
        };

        return {
            async list(path) {
                const quoted = shellQuote(path);
                const { stdout, fallback } = await runWithFallback(
                    `find ${quoted} -mindepth 1 -maxdepth 1 -printf '${FIND_FORMAT}'`,
                    `ls -1Ap ${quoted}`,
                );
                return fallback ? parseLsOutput(path, stdout) : parseFindOutput(path, stdout);
            },
            async listFiles(path) {
                const quoted = shellQuote(path);
                const { stdout, fallback } = await runWithFallback(
                    `find ${quoted} -mindepth 1 -type f -printf '${FIND_FORMAT}'`,
                    `find ${quoted} -type f`,
                );
                return fallback ? parseFindPathsOutput(path, stdout) : parseFindFilesOutput(path, stdout);
            },
            async download(source, target, onProgress) {
                await client.download(source, target, {
                    ...(onProgress && {
                        onProgress: (progress) =>
                            onProgress({
                                transferred: progress.transferred,
                                ...(progress.total !== undefined && { total: progress.total }),
                            }),
                    }),
                });
            },
            [Symbol.asyncDispose]: () => client.close(),
        };
    }
}

function exec(ssh: ScpClient['ssh'], command: string): Promise<ExecResult> {
    return new Promise((resolve, reject) => {
        ssh.exec(command, (error, stream) => {
            if (error) {
                reject(error);
                return;
            }
            let stdout = '';
            let stderr = '';
            stream.on('data', (chunk: Buffer) => (stdout += chunk.toString('utf8')));
            stream.stderr.on('data', (chunk: Buffer) => (stderr += chunk.toString('utf8')));
            stream.on('close', (code: number | null) => resolve({ code, stdout, stderr }));
            stream.on('error', reject);
        });
    });
}
