// main.ts — hands this entry to the make.fun judges.
//
// Everything we ship already sits in this checkout. game/ is the game: plain
// static HTML and ES modules a desktop browser opens offline, no CDN and not one
// network call. screenshots/ holds four shots of the running game, the first by
// name doubling as the cover. The dossier — the single JSON that quotes the
// sources and embeds the shots, what the scoring actually reads — is assembled by
// buildDossier from the vendored vendor/makefun-game.ts, so the bytes we hand in
// are the bytes the platform's own library produces, not our formatting guess.
//
// Run it with `node main.ts`. Only Node's core modules are imported, and the
// TypeScript here is annotations alone, so Node 22 strips the types and runs the
// file as it stands. Output lands in MAKEFUN_OUTPUT_DIR when the environment
// names one, otherwise /output, which is where the grading container looks.
// Neither the copying nor the dossier reads a clock or a random number, so two
// runs produce a byte-identical tree every time.
//
// The work goes in this order: audit the source against the gate's ceilings
// first, while a fix is still cheap; copy game/ and screenshots/ into the output
// directory; audit the copies by the same rules in case the copy mangled
// something; then write dossier.json. Any refusal prints one line per problem on
// stderr and leaves with status 1.

import { cpSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildDossier,
  DossierError,
} from './vendor/makefun-game.ts';

const projectDir = dirname(fileURLToPath(import.meta.url));
const deliverDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Ceilings the scorer's gate puts on an entry. buildDossier enforces these too;
// we walk the tree ourselves beforehand so a single local run names every
// problem at once instead of stopping at the first.
const MAX_DOSSIER_TEXT_BYTES = 163840;
const MAX_SHOTS = 4;
const MAX_SHOT_BYTES = 262144;
const MAX_GAME_ENTRIES = 993;
const MAX_GAME_BYTES = 50331648;
const MAX_GAME_PATH_BYTES = 1000;
const MAX_INDEX_BYTES = 1048576;

const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const SHOT_NAME = /^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/;

interface Audit {
  /** Entries seen: every directory and file counts, the platform's own way. */
  entries: number;
  /** Summed size of the plain files, in bytes. */
  bytes: number;
  /** One human-readable line per broken rule; empty means the tree is fine. */
  problems: string[];
}

/** Report everything found wrong and leave with status 1: the entry is not handed over. */
function refuseAndExit(problems: string[]): never {
  console.error('main.ts: entry rejected before delivery:');
  for (const line of problems) console.error(`  ${line}`);
  process.exit(1);
}

/**
 * Walk game/ exactly as the dossier walks it — directories, files and links all
 * count as entries, only files cost bytes, and each path relative to game/ has a
 * byte budget. The page a browser loads, index.html, must be a plain file at the
 * very root and small enough to ship.
 */
function auditGame(gameDir: string): Audit {
  const audit: Audit = { entries: 0, bytes: 0, problems: [] };
  let indexBytes = -1;
  const openDirs: string[] = [''];
  while (openDirs.length !== 0) {
    const rel = openDirs.pop() as string;
    let dirents;
    try {
      dirents = readdirSync(join(gameDir, rel), { withFileTypes: true });
    } catch {
      audit.problems.push(`game/${rel === '' ? '' : `${rel}/`} cannot be read`);
      continue;
    }
    for (const d of dirents) {
      const relPath = rel === '' ? d.name : `${rel}/${d.name}`;
      audit.entries++;
      const pathBytes = Buffer.byteLength(relPath, 'utf8');
      if (pathBytes > MAX_GAME_PATH_BYTES) {
        audit.problems.push(`game/${relPath} is a ${pathBytes}-byte path, past the ${MAX_GAME_PATH_BYTES}-byte budget`);
      }
      if (d.isDirectory()) {
        openDirs.push(relPath);
      } else if (d.isFile()) {
        const size = statSync(join(gameDir, relPath)).size;
        audit.bytes += size;
        if (relPath === 'index.html') indexBytes = size;
      } else {
        audit.problems.push(`game/${relPath} is a link or other special file; only plain files and directories ship`);
      }
    }
  }
  if (indexBytes < 0) {
    audit.problems.push('game/index.html is missing: the browser page has to sit at the root of game/');
  } else if (indexBytes > MAX_INDEX_BYTES) {
    audit.problems.push(`game/index.html is ${indexBytes} bytes, past the ${MAX_INDEX_BYTES}-byte ceiling`);
  }
  return audit;
}

/**
 * Check screenshots/: plain files only, names not starting with a dot, at most
 * MAX_SHOTS of them, each a real PNG or JPEG (leading bytes decide, not the
 * name) within MAX_SHOT_BYTES. Sorted by name, the first image is the cover.
 */
function auditShots(shotsDir: string): Audit {
  const audit: Audit = { entries: 0, bytes: 0, problems: [] };
  let names: string[];
  try {
    names = readdirSync(shotsDir).filter((n) => !n.startsWith('.')).sort();
  } catch {
    audit.problems.push('screenshots/ is missing or unreadable; the judges want PNG or JPEG shots of the game running');
    return audit;
  }
  if (names.length === 0) {
    audit.problems.push('screenshots/ holds no image: put your shots here, the first by name is the cover');
  }
  if (names.length > MAX_SHOTS) {
    audit.problems.push(`screenshots/ holds ${names.length} images but the gate takes at most ${MAX_SHOTS}: ${names.join(', ')}`);
  }
  for (const name of names) {
    if (!SHOT_NAME.test(name)) {
      audit.problems.push(`screenshots/${name}: a name is letters, digits and . _ -, up to 128 of them, starting with a letter or digit`);
    }
    let data: Buffer;
    try {
      data = readFileSync(join(shotsDir, name));
    } catch {
      audit.problems.push(`screenshots/${name} cannot be read whole: it must be a plain file`);
      continue;
    }
    audit.entries++;
    audit.bytes += data.length;
    if (data.length > MAX_SHOT_BYTES) {
      audit.problems.push(`screenshots/${name} is ${data.length} bytes, past the ${MAX_SHOT_BYTES}-byte ceiling`);
    }
    const looksPng = data.length >= 8 && data.subarray(0, 8).equals(PNG_MAGIC);
    const looksJpeg = data.length >= 2 && data[0] === 0xff && data[1] === 0xd8;
    if (!looksPng && !looksJpeg) {
      audit.problems.push(`screenshots/${name} is neither PNG nor JPEG by its leading bytes; only the shots themselves belong in screenshots/`);
    }
  }
  return audit;
}

const srcGame = join(projectDir, 'game');
const srcShots = join(projectDir, 'screenshots');

const source = [auditGame(srcGame), auditShots(srcShots)];
const sourceProblems = source.flatMap((a) => a.problems);
if (sourceProblems.length !== 0) refuseAndExit(sourceProblems);

mkdirSync(deliverDir, { recursive: true });
cpSync(srcGame, join(deliverDir, 'game'), { recursive: true });
cpSync(srcShots, join(deliverDir, 'screenshots'), { recursive: true });

// The delivered copy has to answer the same audit as the source did: same entry
// counts, still no rule broken. A silent half-copy fails right here, not in the
// judges' hands.
const delivered = [auditGame(join(deliverDir, 'game')), auditShots(join(deliverDir, 'screenshots'))];
const copyProblems = delivered.flatMap((a) => a.problems);
const folderLabel = ['game/', 'screenshots/'];
delivered.forEach((audit, i) => {
  if (audit.entries !== source[i].entries) {
    copyProblems.push(`the delivered copy of ${folderLabel[i]} holds ${audit.entries} entries but the source held ${source[i].entries}`);
  }
});
if (copyProblems.length !== 0) refuseAndExit(copyProblems);

// The dossier last, under the gate's exact ceilings, straight from the vendored
// library. If it still refuses something our audit waved through, say why and
// leave 1 — a run with no dossier.json is no run at all.
const gateLimits = {
  text_max_bytes: MAX_DOSSIER_TEXT_BYTES,
  screenshots: { max: MAX_SHOTS, max_bytes: MAX_SHOT_BYTES },
  game_max_files: MAX_GAME_ENTRIES,
  game_max_bytes: MAX_GAME_BYTES,
  game_path_max_bytes: MAX_GAME_PATH_BYTES,
};
try {
  writeFileSync(join(deliverDir, 'dossier.json'), buildDossier(deliverDir, gateLimits));
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`main.ts: buildDossier refused the delivered entry (limit: ${err.limit ?? 'the entry itself'}): ${err.message}`);
    console.error('main.ts: dossier.json was not written.');
    process.exit(1);
  }
  throw err;
}

const gameAudit = source[0];
const shotAudit = source[1];
console.log(
  `main.ts: delivered to ${deliverDir}: game/ with ${gameAudit.entries} entries (${gameAudit.bytes} bytes), ` +
  `screenshots/ with ${shotAudit.entries} images, and dossier.json written beside them`,
);
