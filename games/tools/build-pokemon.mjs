// SPDX-License-Identifier: GPL-3.0-or-later
//
// Builds the Pokémon engine: games/pokemon/engine/Engine.cs, the calls the
// Pokémon page makes into PKHeX.Core, compiled with it and the .NET runtime
// to WebAssembly:
//
//   node games/tools/build-pokemon.mjs [the folder to write the engine's files into]
//
// With no folder it writes games/pokemon/engine/_framework/, the files the
// Pokémon page loads, which are committed. `npm run build` does not run it,
// because the site's check has no .NET SDK, so a change to Engine.cs or to
// the PKHeX.Core it names is built here and committed with it.
//
// It needs the .NET SDK, `brew install dotnet`, so it runs on a Mac that
// builds the site. The SDK fetches PKHeX.Core, at the version Engine.csproj
// names, and the runtime from NuGet. Everything it makes on the way stays in
// a folder of its own under the system's temporary one, so nothing is left
// beside the source. The folder written holds dotnet.js, which a page
// imports, and the files that loads; a server compresses them as it sends
// them, so the copies the SDK compresses itself are left out.

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const source = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'pokemon', 'engine');
const to = process.argv[2] ? path.resolve(process.argv[2]) : path.join(source, '_framework');
const work = fs.mkdtempSync(path.join(os.tmpdir(), 'rux-pokemon-'));
try {
  execFileSync('dotnet', ['publish', source, '-c', 'Release', '--artifacts-path', path.join(work, 'made'), '-o', path.join(work, 'out'), '--nologo'], {
    stdio: ['ignore', 'inherit', 'inherit'],
    env: { ...process.env, DOTNET_CLI_TELEMETRY_OPTOUT: '1' },
  });
  const built = path.join(work, 'out', 'wwwroot', '_framework');
  const files = fs.readdirSync(built).filter(f => !/\.(br|gz)$/.test(f));
  fs.rmSync(to, { recursive: true, force: true });
  fs.mkdirSync(to, { recursive: true });
  for (const f of files) fs.copyFileSync(path.join(built, f), path.join(to, f));
  const bytes = files.reduce((n, f) => n + fs.statSync(path.join(to, f)).size, 0);
  console.log(`${files.length} files, ${(bytes / 1e6).toFixed(1)} MB, in ${to}`);
} finally {
  fs.rmSync(work, { recursive: true, force: true });
}
