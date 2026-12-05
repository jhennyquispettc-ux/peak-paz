import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { PROBLEM_CATALOG } from './problem-catalog.js';

const target = resolve(
  import.meta.dirname,
  '..',
  '..',
  '..',
  '..',
  'frontend',
  'public',
  'errores',
  'catalog.json',
);

const entries = PROBLEM_CATALOG.map((problem) => ({
  slug: problem.slug,
  status: problem.status,
  title: { es: problem.titleEs, en: problem.titleEn },
  explanation: { es: problem.explanationEs, en: problem.explanationEn },
}));

await mkdir(dirname(target), { recursive: true });
await writeFile(target, `${JSON.stringify(entries, null, 2)}\n`);
console.log(`${entries.length} problem types written to ${target}`);
