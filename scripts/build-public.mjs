import { copyFile, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { deploymentIdentity } from './deployment-identity.mjs';

const root = resolve(import.meta.dirname, '..');
const source = resolve(root, 'data.json');
const output = resolve(root, 'public', 'data.json');
const config = JSON.parse(await readFile(resolve(root, 'aleph.config.json'), 'utf8'));
if (!Number.isInteger(config.step) || config.step < 1 || config.step > 12) {
  throw new Error('aleph.config.json의 step은 1~12 사이 정수여야 합니다.');
}
await mkdir(resolve(root, 'public'), { recursive: true });

if (config.step === 1) {
  // 1단계: 점령된 상태를 보여 주려고 가상 메모를 정적 파일로 공개합니다.
  const data = JSON.parse(await readFile(source, 'utf8'));
  if (!Array.isArray(data.notes)) {
    throw new Error('실습용 공개 자료 형식을 확인하세요. 실제 학생 자료를 넣으면 안 됩니다.');
  }
  await copyFile(source, output);
  console.log('실습용 공개 자료를 public/data.json에 복사했습니다.');
} else {
  // 2단계부터: 자료는 서버 함수(/api/notes)가 Supabase에서 읽습니다.
  // 정적 data.json은 만들지 않고, 남아 있던 파일도 배포 결과에서 지웁니다.
  await rm(output, { force: true });
  console.log(`${config.step}단계: public/data.json을 만들지 않습니다. 자료는 /api/notes가 제공합니다.`);
}

if (!process.argv.includes('--local')) {
  const identity = deploymentIdentity(process.env, config);
  await writeFile(resolve(root, 'public', 'aleph.json'),
    `${JSON.stringify(identity, null, 2)}\n`, 'utf8');
  console.log('배포 저장소·커밋·주소를 public/aleph.json에 기록했습니다.');
}
