export type LogLevel = 'info' | 'warn' | 'error';
export type LogSink = (line: string) => void;

export const stdoutSink: LogSink = (line) => {
  process.stdout.write(`${line}\n`);
};

export const silentSink: LogSink = () => undefined;

export class StructuredLogger {
  constructor(private readonly sink: LogSink = stdoutSink) {}

  write(
    level: LogLevel,
    event: string,
    fields: Record<string, unknown> = {},
  ): void {
    this.sink(
      JSON.stringify({
        time: new Date().toISOString(),
        level,
        event,
        ...fields,
      }),
    );
  }
}
