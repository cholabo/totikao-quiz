// sitemap.xml を、実際に置いてあるHTMLから作り直す。
//
//   node build_sitemap.js
//
// ページを増やしたり減らしたりしたら、これを流せばよい。手で足す必要はない。
// 各ページの <link rel="canonical"> を URL の正としているので、
// sitemap と canonical が食い違うことがない（食い違うと検索エンジンに無視される）。
//
// lastmod は「題名・説明文・本文の文字」が変わった日（2026-12-16〜。それまではファイルの更新時刻で、
// 生成し直すたびに全ページの日付が動いていた）。ページごとの文字のハッシュと日付を build/lastmod.json に持ち、
// ハッシュが変わったページだけ今日の日付にする。タグ・スクリプト・版番号だけの変更では動かない。
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const SITE = 'https://cholabo.jp';   // 公開先。CNAME がこのドメインを指している。
// github.io は 301 でここへ飛ぶので、canonical をそちらにすると「301の先」を正としてしまう。
const ROOT = __dirname;

// クイズ本体と問題一覧は、中身を JavaScript で組み立てる操作画面なので載せない。
// 検索から直接来ても読むものが無く、canonical も持たせていない。
const EXCLUDE = new Set(['quiz.html', 'question-list.html', 'tagmode.html']);   // tagmode は一覧を JS で組むので quiz・question-list と同じく外す

// ページの文字だけを取り出してハッシュにする
const textHash = html => {
  const pick = re => (html.match(re) || [])[1] || '';
  const at = html.search(/<body[\s>]/i);
  const body = html.slice(Math.max(at, 0))
    .replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, '').replace(/<!--[\s\S]*?-->/g, '').replace(/<[^>]+>/g, '');
  const text = [pick(/<title>([\s\S]*?)<\/title>/i), pick(/<meta name="description" content="([^"]*)"/i), body].join('\n');
  return crypto.createHash('sha1').update(text.replace(/\s+/g, '')).digest('hex').slice(0, 16);
};
const LEDGER = path.join(ROOT, '..', 'build', 'lastmod.json');
const ledger = JSON.parse(fs.readFileSync(LEDGER, 'utf-8'));
const now = new Date();
const today = new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
let moved = 0;

const pages = [];
(function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name.startsWith('.') || entry.name.startsWith('_')) continue;  // .backup など
      walk(full);
      continue;
    }
    if (!entry.name.endsWith('.html') || entry.name.startsWith('_')) continue;
    // Search Console の所有権確認ファイル。中身は1行で、読むものが無い
    if (/^google[0-9a-f]+\.html$/.test(entry.name)) continue;

    const rel = path.relative(ROOT, full).split(path.sep).join('/');
    if (EXCLUDE.has(rel)) continue;
    // 過去問原文の PDF を作る中間ファイル（公開しない。deploy.js でも除外）
    if (/^mondai\/[^/]+\/(print|kaito|kaito_a4)\.html$/.test(rel)) continue;

    const html = fs.readFileSync(full, 'utf-8');
    if (/<meta[^>]+name=["']robots["'][^>]*noindex/i.test(html)) continue;

    // canonical があればそれを使う。無ければ置き場所から組み立てる。
    const m = html.match(/<link[^>]+rel=["']canonical["'][^>]+href=["']([^"']+)["']/i);
    const loc = m ? m[1] : SITE + '/' + rel.replace(/(^|\/)index\.html$/, '$1');

    const h = textHash(html);
    if (!ledger[rel] || ledger[rel].h !== h) { ledger[rel] = { h, d: today }; moved++; }
    const lastmod = ledger[rel].d;
    pages.push({ loc, lastmod, rel });
  }
})(ROOT);

// 並び順：トップ → 単独ページ → 階層の浅い順・名前順。差分を読みやすくするためだけの整列。
const rank = p => (p.loc === SITE + '/' ? 0 : p.rel.includes('/') ? 2 : 1);
pages.sort((a, b) => rank(a) - rank(b)
  || a.rel.split('/').length - b.rel.split('/').length
  || a.rel.localeCompare(b.rel, 'en'));

const seen = new Set();
const lines = [];
for (const p of pages) {
  if (seen.has(p.loc)) {
    console.warn('canonical が重複しています:', p.rel, '→', p.loc);
    continue;
  }
  seen.add(p.loc);
  lines.push(`  <url><loc>${p.loc}</loc><lastmod>${p.lastmod}</lastmod></url>`);
}

fs.writeFileSync(path.join(ROOT, 'sitemap.xml'),
  '<?xml version="1.0" encoding="UTF-8"?>\n' +
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
  lines.join('\n') + '\n</urlset>\n', 'utf-8');

// 1 ページ 1 行で書く（差分を読みやすくするため）。無くなったページは落とす
const live = new Set(pages.map(p => p.rel));
fs.writeFileSync(LEDGER, '{\n' + Object.keys(ledger).filter(k => live.has(k)).sort()
  .map(k => '  ' + JSON.stringify(k) + ': ' + JSON.stringify(ledger[k])).join(',\n') + '\n}\n', 'utf-8');
console.log('本文が変わって今日の日付にしたページ:', moved);

const group = {};
for (const p of pages) group[p.rel.split('/')[0].replace(/\.html$/, '（単独ページ）')] =
  (group[p.rel.split('/')[0].replace(/\.html$/, '（単独ページ）')] || 0) + 1;
console.log('sitemap.xml:', lines.length, 'URL');
for (const [k, v] of Object.entries(group)) console.log('  ' + k + ': ' + v);
