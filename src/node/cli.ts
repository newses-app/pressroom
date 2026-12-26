import { parseArgs } from 'node:util';
import { build, type BuildOptions } from './build.ts';
import { SiteError } from './errors.ts';

const USAGE = `Usage: pressroom build [root] [options]

Builds the site of the Vite config in root (the current folder) as HTML.
"vite" serves the site while you write it, and "vite preview" serves the build.

  -c, --config <file>   the Vite config
  -m, --mode <mode>     Vite's mode (production)
      --outDir <dir>    the folder to write (dist)
  -h, --help            this text
`;

/** The build a command line asks for, or `undefined` when it asks for help. */
export function parseCommand(args: string[]): BuildOptions | undefined {
  const { values, positionals } = parseArgs({
    args,
    allowPositionals: true,
    options: {
      config: { type: 'string', short: 'c' },
      mode: { type: 'string', short: 'm' },
      outDir: { type: 'string' },
      help: { type: 'boolean', short: 'h' },
    },
  });
  if (values.help) return undefined;
  const [command, root, ...rest] = positionals;
  if (command !== 'build') throw new TypeError(`Unknown command: ${command ?? '(none)'}`);
  if (rest.length) throw new TypeError(`Unexpected argument: ${rest.join(' ')}`);
  return {
    ...(root && { root }),
    ...(values.config && { configFile: values.config }),
    ...(values.mode && { mode: values.mode }),
    ...(values.outDir && { outDir: values.outDir }),
  };
}

/** Runs a command line, and returns the process's exit code. */
export async function run(args: string[]): Promise<number> {
  let options: BuildOptions | undefined;
  try {
    options = parseCommand(args);
  } catch (error) {
    console.error(`${error instanceof Error ? error.message : String(error)}\n\n${USAGE}`);
    return 2;
  }
  if (!options) {
    console.log(USAGE);
    return 0;
  }
  try {
    await build(options);
    return 0;
  } catch (error) {
    console.error(error instanceof SiteError ? error.message : error);
    return 1;
  }
}
