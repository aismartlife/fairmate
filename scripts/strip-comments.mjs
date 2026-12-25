#!/usr/bin/env node
/**
 * 배포 사본에서 주석을 걷어 낸다 — '소스 보기'에 내부 설명이 드러나지 않게(본 프로젝트 vite.config.ts 의 stripHtmlComments 와 같은 기준).
 * 원본(저장소의 public/)은 그대로 두고, Cloudflare Pages 빌드 안에서(CF_PAGES=1)만 제자리에서 고친다. 정본은 workers/scripts/ — 각 저장소
 * scripts/ 에 같은 파일을 두고 `python3 workers/scripts/ai-kit.py sync` 로 맞춘다. 끝에 같은 폴더의 ai-policy.mjs(AI 이용 알림)를 이어 돌린다.
 *
 *   node scripts/strip-comments.mjs                    # 빌드 안(CF_PAGES=1)이면 public/ 을 제자리에서, 아니면 아무것도 안 한다
 *   node scripts/strip-comments.mjs --dir public --out /tmp/pub   # 사본을 만들어 거기서 고친다(로컬 확인용)
 *   node scripts/strip-comments.mjs --force            # 로컬에서 제자리 변경(저장소 파일이 바뀐다 — 커밋하지 않는다)
 *
 * 처리: .js · .mjs(주석 · 공백, 이름 바꾸기 · 압축 없음) · .css(주석 · 공백) · .html(<!-- --> 와 인라인 <script> · <style>)
 * 건드리지 않는 것: .json · .xml · .txt · 데이터 폴더(data/) · *.min.* · 구문을 읽지 못한 파일(그대로 둔다 — 로그에 남는다)
 * 조건부 주석 <!--[if 와 JSON-LD 등 다른 형식의 <script>, src 로 받는 스크립트는 그대로 둔다.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { execFileSync } from 'node:child_process';

const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const dir = path.resolve(opt('--dir', 'public'));
const out = opt('--out', '');
const inPlace = !out;
if (inPlace && process.env.CF_PAGES !== '1' && !args.includes('--force')) {
  console.log('주석 걷어 내기: Cloudflare 빌드(CF_PAGES=1)가 아니라서 건너뜀 — 로컬 확인은 --out <폴더>');
  process.exit(0);
}
if (!fs.existsSync(dir)) { console.error(`폴더 없음: ${dir}`); process.exit(1); }

function loadEsbuild() {
  try { return createRequire(import.meta.url)('esbuild'); } catch { /* 아래에서 임시 설치 */ }
  const base = path.join(os.tmpdir(), 'strip-comments-esbuild');
  if (!fs.existsSync(path.join(base, 'node_modules/esbuild'))) {
    fs.mkdirSync(base, { recursive: true });
    fs.writeFileSync(path.join(base, 'package.json'), '{"private":true}');
    execFileSync('npm', ['install', '--no-audit', '--no-fund', '--silent', 'esbuild@0.25'], { cwd: base, stdio: 'inherit' });
  }
  return createRequire(path.join(base, 'x.js'))('esbuild');
}
const esbuild = loadEsbuild();

const SKIP_DIR = new Set(['node_modules', '.git', 'data', 'api', 'fooddb']);
const failed = [];
const js = (code, name) => {
  try { return esbuild.transformSync(code, { loader: 'js', minifyWhitespace: true, legalComments: 'none', charset: 'utf8', target: 'esnext' }).code; } catch { failed.push(name); return null; }
};
const css = (code, name) => {
  try { return esbuild.transformSync(code, { loader: 'css', minifyWhitespace: true, legalComments: 'none', charset: 'utf8' }).code; } catch { failed.push(name); return null; }
};
const HTML_PARTS = /(<script\b[^>]*>)([\s\S]*?)(<\/script>)|(<style\b[^>]*>)([\s\S]*?)(<\/style>)|^[ \t]*<!--(?!\[if)[\s\S]*?-->[ \t]*\r?\n|<!--(?!\[if)[\s\S]*?-->/gim;
function html(code, name) {
  return code.replace(HTML_PARTS, (whole, open, body, close, sOpen, sBody, sClose) => {
    if (open) {
      const typed = /\btype\s*=\s*["']?([^"'\s>]+)/i.exec(open)?.[1]?.toLowerCase();
      if (/\bsrc\s*=/i.test(open) || !body.trim() || (typed && typed !== 'text/javascript' && typed !== 'module')) return whole;
      const r = js(body, `${name}(inline script)`);
      return r === null ? whole : open + r.trim() + close;
    }
    if (sOpen) { const r = css(sBody, `${name}(inline style)`); return r === null ? whole : sOpen + r.trim() + sClose; }
    return '';
  });
}

const stats = { files: 0, before: 0, after: 0 };
function walk(from, to) {
  for (const e of fs.readdirSync(from, { withFileTypes: true })) {
    const a = path.join(from, e.name);
    const b = path.join(to, e.name);
    if (e.isDirectory()) {
      if (SKIP_DIR.has(e.name)) { if (!inPlace) fs.cpSync(a, b, { recursive: true }); continue; }
      if (!inPlace) fs.mkdirSync(b, { recursive: true });
      walk(a, b);
      continue;
    }
    const ext = path.extname(e.name).toLowerCase();
    const src = /\.min\./.test(e.name) ? null : ({ '.js': js, '.mjs': js, '.css': css, '.html': html })[ext];
    if (!src) { if (!inPlace) fs.copyFileSync(a, b); continue; }
    const before = fs.readFileSync(a, 'utf8');
    const rel = path.relative(dir, a);
    const after = src(before, rel);
    if (after === null) { if (!inPlace) fs.copyFileSync(a, b); continue; }
    fs.writeFileSync(b, after);
    stats.files++; stats.before += Buffer.byteLength(before); stats.after += Buffer.byteLength(after);
  }
}
if (!inPlace) fs.mkdirSync(out, { recursive: true });
walk(dir, inPlace ? dir : path.resolve(out));
const kb = (n) => (n / 1024).toFixed(0);
console.log(`주석 걷어 내기: ${stats.files}개 파일 ${kb(stats.before)}KB → ${kb(stats.after)}KB${failed.length ? ` · 읽지 못해 그대로 둠 ${failed.length}: ${failed.slice(0, 5).join(', ')}` : ''}`);

const next = path.join(path.dirname(fileURLToPath(import.meta.url)), 'ai-policy.mjs');
if (fs.existsSync(next)) {
  try { (await import(pathToFileURL(next).href)).run(inPlace ? dir : path.resolve(out)); } catch (e) { console.log(`AI 이용 알림: 넣지 못함 — ${e.message}`); }
}
