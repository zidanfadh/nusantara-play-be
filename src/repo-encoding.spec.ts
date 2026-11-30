/**
 * Phase 31: every text source file of this repo is valid UTF-8 (the Phase 30 incident: a file saved as cp1252).
 * Files: what git tracks (so node_modules, dist and other generated output never count) with the extensions
 * ts, tsx, js, mjs, css, json, md. Also refuses double-encoded text (UTF-8 read as cp1252 and saved again, e.g. an e-acute or a curly quote
 * turned into two or three odd characters), which is what a cp1252 file
 * turns into after a wrong conversion. Since Phase 33 also refuses a UTF-8 byte order mark at the start of a file. The same test lives in nusantara-play-fe (tests/repo/utf8.test.ts).
 */
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';

const root = resolve(__dirname, '..');
const EXTENSIONS = /\.(ts|tsx|js|mjs|css|json|md)$/i;
const SKIP_DIRS = new Set([
  'node_modules',
  '.git',
  'dist',
  'build',
  'coverage',
  'artifacts',
  'cache',
  'typechain-types',
]);
/** Mojibake of UTF-8 read as cp1252/latin1 and saved again: U+00E2 U+20AC (from curly quotes, dashes, ...), U+00C3 or U+00C2 + a latin1 continuation. */
const MOJIBAKE = /\u00e2\u20ac|\u00c3[\u00a0-\u00bf]|\u00c2[\u00a0-\u00bf]/;

function trackedFiles(): string[] {
  try {
    const out = execFileSync('git', ['ls-files', '-z'], {
      cwd: root,
      encoding: 'utf8',
      maxBuffer: 64 * 1024 * 1024,
    });
    return out.split('\0').filter((f) => f && EXTENSIONS.test(f));
  } catch {
    // No git (e.g. inside a container build): walk the folder, skipping generated output.
    const files: string[] = [];
    const walk = (dir: string) => {
      for (const name of readdirSync(dir)) {
        if (SKIP_DIRS.has(name)) continue;
        const path = join(dir, name);
        if (statSync(path).isDirectory()) walk(path);
        else if (EXTENSIONS.test(name)) files.push(relative(root, path));
      }
    };
    walk(root);
    return files;
  }
}

describe('source files are valid UTF-8 (Phase 31)', () => {
  const files = trackedFiles();
  const decoder = new TextDecoder('utf-8', { fatal: true });

  it('finds the source files', () => {
    expect(files.length).toBeGreaterThan(100);
    expect(files).toContain('package.json');
  });

  it('every file decodes as UTF-8 and has no double-encoded text', () => {
    const invalid: string[] = [];
    const mojibake: string[] = [];
    const bom: string[] = [];
    for (const file of files) {
      let text: string;
      const bytes = readFileSync(join(root, file));
      // Phase 33: TextDecoder drops a leading byte order mark silently, so look at the bytes.
      if (bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf)
        bom.push(file);
      try {
        text = decoder.decode(bytes);
      } catch {
        invalid.push(file);
        continue;
      }
      if (MOJIBAKE.test(text)) mojibake.push(file);
    }
    expect(invalid).toEqual([]); // not valid UTF-8: save the file as UTF-8
    expect(mojibake).toEqual([]); // double-encoded characters (UTF-8 read as cp1252)
    expect(bom).toEqual([]); // starts with a UTF-8 byte order mark: save as UTF-8 without BOM
  });

  it('the decoder really rejects a cp1252 byte (the Phase 30 incident)', () => {
    // "Lewati – Esc" with the en dash saved as cp1252 0x96.
    const cp1252 = Uint8Array.from([
      0x4c, 0x65, 0x77, 0x61, 0x74, 0x69, 0x20, 0x96, 0x20, 0x45, 0x73, 0x63,
    ]);
    expect(() => decoder.decode(cp1252)).toThrow();
    expect(MOJIBAKE.test('Lewati \u00e2\u20ac\u201c Esc')).toBe(true);
    expect(MOJIBAKE.test('Lewati – Esc · Sulawesi')).toBe(false);
  });
});
