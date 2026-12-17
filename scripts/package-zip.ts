import fs from 'fs';
import path from 'path';
import JSZip from 'jszip';

const ROOT = process.cwd();
const OUTPUT_ZIP = path.join(ROOT, 'Nimbus-OS-Cloudflare-Production.zip');

const EXCLUDED_DIRS = new Set([
  'node_modules',
  '.git',
  '.nimbus-data',
  '.wrangler',
  'dist',
]);

const EXCLUDED_FILES = new Set([
  '.env',
  'Nimbus-OS-Cloudflare-Production.zip',
]);

function walkAndAdd(zip: JSZip, currentDir: string, relativeBase = '') {
  const entries = fs.readdirSync(currentDir, { withFileTypes: true });
  for (const entry of entries) {
    if (entry.isDirectory()) {
      if (EXCLUDED_DIRS.has(entry.name)) continue;
      const nextRel = relativeBase ? `${relativeBase}/${entry.name}` : entry.name;
      if (nextRel === 'public/assets/aistudio') continue;
      const nextDir = path.join(currentDir, entry.name);
      walkAndAdd(zip, nextDir, nextRel);
    } else if (entry.isFile()) {
      if (EXCLUDED_FILES.has(entry.name)) continue;
      const fullPath = path.join(currentDir, entry.name);
      const relPath = relativeBase ? `${relativeBase}/${entry.name}` : entry.name;
      const content = fs.readFileSync(fullPath);
      zip.file(relPath, content);
    }
  }
}

async function main() {
  const zip = new JSZip();
  walkAndAdd(zip, ROOT);
  const buffer = await zip.generateAsync({
    type: 'nodebuffer',
    compression: 'DEFLATE',
    compressionOptions: { level: 9 },
  });
  fs.writeFileSync(OUTPUT_ZIP, buffer);
  console.log(`Generated ${OUTPUT_ZIP} (${Math.round(buffer.byteLength / 1024)} KB)`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
