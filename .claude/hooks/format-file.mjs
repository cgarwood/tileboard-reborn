// PostToolUse hook for Write/Edit/MultiEdit: keeps files that agents touch in the repo's style.
//  - Files prettier handles under frontend/ are formatted with the repo's prettier config
//    (which also forces LF line endings).
//  - Any other text file just has CRLF converted to LF, since .gitattributes stores LF and
//    Windows tooling tends to write CRLF.
// Failures never block the agent: this script always exits 0.
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const PRETTIER_EXTS = new Set(['.js', '.ts', '.vue', '.css', '.scss', '.html', '.md', '.json']);
const TEXT_EXTS = new Set([
  ...PRETTIER_EXTS,
  '.mjs', '.cjs', '.yml', '.yaml', '.py', '.toml', '.txt', '.svg', '.sh',
]);

try {
  const input = JSON.parse(readFileSync(0, 'utf8') || '{}');
  const filePath = input.tool_input?.file_path;
  if (!filePath) process.exit(0);

  const projectDir = process.env.CLAUDE_PROJECT_DIR || input.cwd || process.cwd();
  const abs = path.resolve(projectDir, filePath);
  const rel = path.relative(projectDir, abs).split(path.sep).join('/');
  if (rel.startsWith('..') || rel.includes('node_modules/')) process.exit(0);

  const ext = path.extname(abs).toLowerCase();
  const frontendDir = path.join(projectDir, 'frontend');

  if (rel.startsWith('frontend/') && PRETTIER_EXTS.has(ext)) {
    const require = createRequire(path.join(frontendDir, 'package.json'));
    const mod = await import(pathToFileURL(require.resolve('prettier')).href);
    const prettier = mod.format ? mod : mod.default;
    const ignorePath = path.join(frontendDir, '.prettierignore');
    const info = await prettier.getFileInfo(abs, { ignorePath });
    if (!info.ignored && info.inferredParser) {
      const source = readFileSync(abs, 'utf8');
      const options = (await prettier.resolveConfig(abs)) ?? {};
      const formatted = await prettier.format(source, { ...options, filepath: abs });
      if (formatted !== source) writeFileSync(abs, formatted);
      process.exit(0);
    }
  }

  if (TEXT_EXTS.has(ext) || path.basename(abs).startsWith('.')) {
    const source = readFileSync(abs, 'utf8');
    if (source.includes('\r\n')) writeFileSync(abs, source.replace(/\r\n/g, '\n'));
  }
} catch (err) {
  // Syntax errors mid-edit etc. are expected; report briefly without failing the tool call.
  const firstLine = String(err?.message ?? err).split('\n')[0];
  process.stderr.write(`format-file hook: ${firstLine}\n`);
}
process.exit(0);
