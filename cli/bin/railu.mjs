#!/usr/bin/env node
// railu: the Railu CLI for builders (Epic 170 P2). `railu --help` lists the commands.
import { main } from '../src/cli.mjs';
const code = await main(process.argv.slice(2));
if (!['listen', 'mcp'].includes(process.argv[2]) || code) process.exit(code);
