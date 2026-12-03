const fs = require('fs');
const path = require('path');

const rootDir = path.resolve(__dirname, '..');
const pkgPath = path.join(rootDir, 'package.json');
const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
const version = String(pkg.version || '1.0.0').trim();

function updateJsonVersion(relPath) {
  const filePath = path.join(rootDir, relPath);
  if (!fs.existsSync(filePath)) return;
  const json = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  if (json.version !== version) {
    json.version = version;
    fs.writeFileSync(filePath, JSON.stringify(json, null, 2) + '\n', 'utf8');
    console.log(`[sync_version] Updated ${relPath} -> ${version}`);
  }
}

function updateCargoToml(relPath) {
  const filePath = path.join(rootDir, relPath);
  if (!fs.existsSync(filePath)) return;
  const raw = fs.readFileSync(filePath, 'utf8');
  const next = raw.replace(/^(version\s*=\s*")[^"]*(")/m, `$1${version}$2`);
  if (next !== raw) {
    fs.writeFileSync(filePath, next, 'utf8');
    console.log(`[sync_version] Updated ${relPath} -> ${version}`);
  }
}

function updateMarkdownVersion(relPath, pattern, replacement) {
  const filePath = path.join(rootDir, relPath);
  if (!fs.existsSync(filePath)) return;
  const raw = fs.readFileSync(filePath, 'utf8');
  const next = raw.replace(pattern, replacement);
  if (next !== raw) {
    fs.writeFileSync(filePath, next, 'utf8');
    console.log(`[sync_version] Updated ${relPath} -> v${version}`);
  }
}

updateJsonVersion('public/config.json');
updateJsonVersion('src-tauri/tauri.conf.json');
updateCargoToml('src-tauri/Cargo.toml');
updateMarkdownVersion(
  'README.md',
  /^(# AhBi Defender Guard v)[^\s\r\n]+/m,
  `$1${version}`
);
updateMarkdownVersion(
  'docs/USER_GUIDE.md',
  /^(\*\*버전\*\*:\s*v)[^\s\r\n]+/m,
  `$1${version}`
);
updateMarkdownVersion(
  'docs/APP_SPECIFICATION.md',
  /^(\*\*버전\*\*:\s*v)[^\s\r\n]+/m,
  `$1${version}`
);
updateMarkdownVersion(
  'docs/DEVELOPMENT_AND_BUILD_GUIDE.md',
  /^(\*\*버전\*\*:\s*v)[^\s\r\n]+/m,
  `$1${version}`
);
updateMarkdownVersion(
  'docs/GOOGLE_BLOGGER_POST.md',
  /((?:최신 버전|현재 버전|\*\*버전\*\*)\s*[:：]?\s*v)\d+\.\d+\.\d+/g,
  `$1${version}`
);
updateMarkdownVersion(
  'docs/GITHUB_REPOSITORY_GUIDE.md',
  /((?:최신 버전|현재 버전|\*\*버전\*\*)\s*[:：]?\s*v)\d+\.\d+\.\d+/g,
  `$1${version}`
);

console.log(`[sync_version] Synchronized all project manifests to v${version}`);
