#!/usr/bin/env node
// A file of its own, as pnpm links only commands that exist, and `dist` doesn't before a build.
import process from 'node:process';
import { run } from '../dist/node/cli.js';

process.exitCode = await run(process.argv.slice(2));
