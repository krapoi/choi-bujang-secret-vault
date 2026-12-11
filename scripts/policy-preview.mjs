import { createHash, randomUUID } from 'node:crypto';
import { mkdirSync, readFileSync, realpathSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';

const root = 'artifacts/policy-recovery';
const backup = join(root, 'backup');
const trial = join(root, 'trial');
const manifestPath = join(backup, 'manifest.json');
const paths = [
  'src/decider.mjs',
  'allowed-routes.json',
  'supabase/notes-rls.sql',
  'supabase/notes-revoke-direct.sql',
];
const digest = value => createHash('sha256').update(value).digest('hex');
const versionOf = hashes => digest(JSON.stringify(paths.map(path => [path, hashes[path]])));

function writeNew(path, content) {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, content, { flag: 'wx' });
}

function makeCopies() {
  const { allowedRoutes } = JSON.parse(readFileSync('aleph.config.json', 'utf8'));
  if (!Array.isArray(allowedRoutes) || !allowedRoutes.every(route => typeof route === 'string')) {
    throw new Error('allowedRoutes 형식을 확인해 주세요.');
  }
  const files = new Map(paths.map(path => [path, path === 'allowed-routes.json'
    ? Buffer.from(JSON.stringify(allowedRoutes, null, 2) + '\n')
    : readFileSync(path)]));
  const hashes = Object.fromEntries([...files].map(([path, bytes]) => [path, digest(bytes)]));
  const version = versionOf(hashes);
  const rule = '  if (request.deviceRegistered !== true) {';
  const original = files.get('src/decider.mjs').toString('utf8');
  if (original.split(rule).length !== 2) throw new Error('시험에서 변경할 기기 규칙 한 줄을 찾지 못했습니다.');
  const trialRule = original.replace(rule, '  if (request.deviceRegistered !== true || request.method === "GET") {');

  mkdirSync(root, { recursive: true });
  mkdirSync(backup);
  mkdirSync(trial);
  for (const [path, bytes] of files) {
    writeNew(join(backup, path), bytes);
    writeNew(join(trial, path), path === 'src/decider.mjs' ? trialRule : bytes);
  }
  writeNew(manifestPath, JSON.stringify({ version, hashes }, null, 2) + '\n');
  console.log(`사본 버전 (SHA-256) ${version}`);
}

function readRequired(path) {
  try {
    return readFileSync(path);
  } catch (error) {
    if (error.code === 'ENOENT') throw new Error(`사본이 없습니다: ${path}`);
    throw error;
  }
}

function preview() {
  const { version, hashes } = JSON.parse(readRequired(manifestPath));
  if (!hashes || Object.keys(hashes).length !== paths.length || version !== versionOf(hashes)) {
    throw new Error('사본 목록의 버전 해시가 일치하지 않습니다.');
  }
  const verified = new Map();
  for (const path of paths) {
    const bytes = readRequired(join(backup, path));
    if (digest(bytes) !== hashes[path]) {
      throw new Error(`사본 해시가 일치하지 않습니다: ${path}`);
    }
    verified.set(path, bytes);
  }

  const changes = paths.filter(path => digest(readRequired(join(trial, path))) !== hashes[path]);
  const diffs = changes.map(path => {
    const result = spawnSync('git', ['diff', '--no-index', '--no-ext-diff', '--no-textconv',
      '--no-color', '--', join(backup, path), join(trial, path)], { encoding: 'utf8' });
    if (result.error) throw result.error;
    if (result.status !== 1) throw new Error(`변경 내용을 확인할 수 없습니다: ${path}`);
    return result.stdout;
  });

  console.log(`복원 후보 버전 (SHA-256) ${version}`);
  console.log(`변경 범위 ${changes.join(', ') || '없음'}`);
  for (const diff of diffs) process.stdout.write(diff);
  return { version, changes, verified };
}

function restoreTrial(expectedVersion) {
  const { version, changes, verified } = preview();
  if (expectedVersion !== version) throw new Error('미리보기에서 확인한 사본 버전 전체를 지정해 주세요.');

  const targets = changes.map(path => {
    const target = resolve(trial, path);
    if (realpathSync(target) !== target) throw new Error(`시험 사본 경로가 올바르지 않습니다: ${path}`);
    return { target, bytes: verified.get(path), temporary: `${target}.${randomUUID()}.tmp` };
  });
  const staged = [];
  try {
    for (const { temporary, bytes } of targets) {
      writeNew(temporary, bytes);
      staged.push(temporary);
    }
    for (const { target, temporary } of targets) renameSync(temporary, target);
  } finally {
    for (const temporary of staged) rmSync(temporary, { force: true });
  }
  console.log(`시험 사본 복원 완료 ${targets.length}개 파일`);
}

try {
  const command = process.argv[2];
  if (command === 'snapshot') makeCopies();
  else if (command === 'preview') preview();
  else if (command === 'restore-trial') restoreTrial(process.argv[3]);
  else throw new Error('사용법: node scripts/policy-preview.mjs snapshot|preview|restore-trial <version>');
} catch (error) {
  console.error(`중단: ${error.message}`);
  process.exitCode = 1;
}
