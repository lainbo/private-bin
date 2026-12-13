import { readFile, writeFile } from 'node:fs/promises';

const { DEPLOY_HOST, D1_DATABASE_ID } = process.env;
if (!DEPLOY_HOST || !D1_DATABASE_ID) {
  throw new Error('构建需要设置 DEPLOY_HOST 和 D1_DATABASE_ID。');
}
if (!/^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/u.test(DEPLOY_HOST)) {
  throw new Error('DEPLOY_HOST 必须是域名，不能包含协议、端口或路径。');
}
if (!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/iu.test(D1_DATABASE_ID)) {
  throw new Error('D1_DATABASE_ID 必须是 UUID。');
}

const template = await readFile('cloudflare.config.example.ts', 'utf8');
if (!template.includes('bin.example.com') || !template.includes('<YOUR_D1_DATABASE_ID>')) {
  throw new Error('cloudflare.config.example.ts 缺少预期的占位符。');
}

const config = template
  .replaceAll('bin.example.com', DEPLOY_HOST)
  .replaceAll('<YOUR_D1_DATABASE_ID>', D1_DATABASE_ID);

await writeFile('cloudflare.config.ts', config);
