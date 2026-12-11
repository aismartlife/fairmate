#!/usr/bin/env node
/* 로컬 확인용 흉내 SLA — 공통 로그인의 start 만 흉내 낸다. 사이트의 .dev.vars 에 SLA_MOCK=1 · SLA_ORIGIN=http://localhost:<포트> 를 넣고 쓴다.
 *   node mock-sla.mjs [포트=8843]        계정은 MOCK_EMAIL(기본 tester@example.test) · MOCK_NAME · MOCK_SUB, ?deny=1 이 붙은 return_to 면 취소로 돌려보낸다
 *   로그인하러 올 때 주소에 &as=<메일> 을 붙이면 그 계정으로(관리자 확인: as=admin@pages.kr)
 */
import { createServer } from 'node:http';
const port = +process.argv[2] || 8843;
const b64u = (s) => Buffer.from(s).toString('base64url');
createServer((req, res) => {
  const u = new URL(req.url, `http://localhost:${port}`);
  if (!u.pathname.startsWith('/api/auth/google')) { res.writeHead(404).end('mock sla'); return; }
  const back = new URL(u.searchParams.get('return_to'));
  const email = u.searchParams.get('as') || process.env.MOCK_EMAIL || 'tester@example.test';
  if (process.env.MOCK_DENY === '1') back.searchParams.set('error', 'cancelled');
  else {
    back.searchParams.set('ticket', 'mock.' + b64u(JSON.stringify({ sub: process.env.MOCK_SUB || 'mock-' + email, email, name: process.env.MOCK_NAME || email.split('@')[0], picture: '' })));
    if (u.searchParams.get('scope')) back.searchParams.set('granted', u.searchParams.get('scope'));
  }
  if (u.searchParams.get('state')) back.searchParams.set('state', u.searchParams.get('state'));
  res.writeHead(302, { location: back.href, 'cache-control': 'no-store' }).end();
}).listen(port, '127.0.0.1', () => console.log(`mock sla http://localhost:${port}`));
