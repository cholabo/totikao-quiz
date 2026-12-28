// ちょらぼ 調査士六法の画面（スマホを主に作り、広い画面では左に一覧・右に本文を並べる）
import {
  searchRoppo,
  getArticleBundle,
  checkAttachments,
  resolveItemFromShard,
} from './search.js?v=c436642722';

// この 2 行と import の行は build/pack_site.py がサイト用に書き換える
const DIST_BASE = './dist';
const DATA_VERSION = 'c436642722';
const IS_SITE = document.documentElement.dataset.edition === 'site';
const BASE_TITLE = document.title;
const PAGE_SIZE = 30;

// アプリ状態。いま何を開いているかは URL の # より後ろ（parseHash）が正本
const state = {
  manifest: null,
  searchIndex: null,
  xref: null,
  shards: new Map(),
  promises: new Map(),
  lists: new Map(),
  leftKey: null,
  fromId: '',
  detailId: null,
  detailRun: 0,
  leftRun: 0,
  activeSubtab: 'chimoku',
  results: [],
  shown: 0,
  attachmentQuery: '',
  attachmentCategory: 'all',
  searchTimer: null,
  scrollKey: null,
  scrollMem: new Map(),
};

const TYPE_META = {
  law: { label: '法令', cls: 'type-law' },
  junsoku: { label: '準則', cls: 'type-junsoku' },
  annex: { label: '別表', cls: 'type-annex' },
  directive: { label: '通達', cls: 'type-directive' },
  senrei: { label: '先例', cls: 'type-senrei' },
  shitsugi: { label: '登記研究', cls: 'type-hanrei' },
  kirokurei: { label: '記録例', cls: 'type-kirokurei' },
  hanrei: { label: '判例', cls: 'type-hanrei' },
};

const CATEGORY_META = {
  core: 'よく引く法令',
  related: '関連する法令',
  peripheral: 'そのほかの法令',
};

// 法令のほかの一覧。URL では law=tsutatsu のように書く
const SHIRYO = {
  tsutatsu: { name: '通達', note: '条文ごとの取扱いを定めた大きな通達' },
  senrei: { name: '先例・登記研究', note: '個別の事件への回答など' },
  kirokurei: { name: '登記記録例', note: '土地・建物の表示に関する登記' },
  hanrei: { name: '判例', note: '' },
  beppyo: { name: '別表', note: '登記令の別表（添付情報）、規則の別表と図面の様式' },
};

const HAYAMI = [
  ['chimoku', '地目の一覧と認定の基準'],
  ['building', '建物の種類・構造・床面積'],
  ['tolerance', '誤差の限度・図面に書くこと'],
  ['attachments', '添付情報を登記の種類から探す'],
  ['converter', '面積・長さ・角度の換算'],
];

const $ = (id) => document.getElementById(id);
const els = {
  backBtn: $('backBtn'),
  brandHomeLink: $('brandHomeLink'),
  menuBtn: $('menuBtn'),
  headerNav: $('headerNav'),
  loadingBanner: $('loadingBanner'),
  errorBanner: $('errorBanner'),
  themeToggleBtn: $('themeToggleBtn'),
  viewButtons: Array.from(document.querySelectorAll('.header-view-btn')),
  tabPanels: { search: $('panel-search'), tables: $('panel-tables'), mcp: $('panel-mcp') },
  searchForm: $('searchForm'),
  searchInput: $('searchInput'),
  searchClearBtn: $('searchClearBtn'),
  pan: $('pan'),
  twoPane: $('searchTwoPane'),
  left: $('leftPane'),
  detail: $('searchDetail'),
  subtabBtns: Array.from(document.querySelectorAll('.subtab-btn')),
  subtabContent: $('subtabContent'),
  mcpContent: $('mcpContent'),
};

const isNarrow = () => window.matchMedia('(max-width: 899px)').matches;

// ===== 安全・整形ヘルパー =====
function escapeHtml(value) {
  if (value === null || value === undefined) return '';
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function escapeAttr(value) {
  return escapeHtml(value);
}

/**
 * 判例全文などに含まれる不要な制御文字を除去する。
 */
function cleanControlChars(str) {
  if (!str) return '';
  return String(str).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '');
}

/**
 * 文字列内にリテラルで残った \uXXXX エスケープ（\u3000 等）を実文字へ戻す。
 */
function decodeUnicodeEscapes(str) {
  return String(str).replace(/\\u([0-9a-fA-F]{4})/g, (_, hex) =>
    String.fromCharCode(parseInt(hex, 16))
  );
}

/**
 * "['第一 土地の表示', '一 土地の表題登記']" のような文字列化された配列を見やすく整形する。
 */
function formatHeadingPath(val) {
  if (!val) return '';
  if (Array.isArray(val)) {
    return val.map((v) => decodeUnicodeEscapes(String(v)).trim()).filter(Boolean).join(' › ');
  }
  const s = decodeUnicodeEscapes(String(val)).trim();
  if (s.startsWith('[') && s.endsWith(']')) {
    const inner = s.slice(1, -1).trim();
    const parts = [];
    const re = /'([^']*)'|"([^"]*)"/g;
    let m;
    while ((m = re.exec(inner)) !== null) {
      parts.push(m[1] ?? m[2]);
    }
    if (parts.length > 0) return parts.join(' › ');
  }
  return s;
}

/**
 * 条文タイトルやスニペットのPythonリスト文字列箇所もきれいに表示する。
 */
function formatDisplayText(val) {
  if (!val) return '';
  let s = decodeUnicodeEscapes(cleanControlChars(String(val)));
  s = s.replace(/\['([^'\]]+(?:',\s*'[^'\]]+)*)'\]/g, (_, inner) => {
    return inner.split(/',\s*'/).join(' › ');
  });
  return s;
}

/**
 * 条番号の内部表記を表示用にする。'22_2' → '第22条の2'、'38:84' → '第38条から第84条まで'。
 */
function formatArticleNo(no) {
  const raw = String(no ?? '').trim();
  if (!raw) return '';
  const one = (n) => {
    const [head, ...rest] = n.split('_');
    return `第${head}条${rest.map((r) => `の${r}`).join('')}`;
  };
  if (raw.includes(':')) {
    const [from, to] = raw.split(':');
    return `${one(from)}から${one(to)}まで`;
  }
  return one(raw);
}

/**
 * 図の枠。元の図の画像（img）を出し、「線画で見る」で描き直した線画に替える。元の図が無いものは線画だけ。
 * はじめは図の全体が見える大きさで出し、ボタンで大きくして枠の中を動かせるようにする
 */
function zuHtml({ img, title, caption, senga, ref }) {
  const pics = (img || []).map((g) => `${g.cap ? `<p class="zu-cap">${escapeHtml(g.cap)}</p>` : ''}<img src="${DIST_BASE}/zu/${g.src}" width="${g.w}" height="${g.h}" style="--haba:${g.haba}px;--w:${g.w}px" loading="lazy" alt="${escapeHtml(title)}">`).join('');
  const line = senga?.svg || '';
  return `<figure class="senrei-zu${img ? '' : ' is-senga'}">
    <div class="senrei-zu-box zu-moto">${pics}</div><div class="senrei-zu-box zu-senga">${img ? '' : line}</div>
    <div class="zu-btns"><button type="button" class="text-btn" data-zu-big>図を大きくする</button>${img ? `<button type="button" class="text-btn" data-zu-senga="${escapeHtml(ref)}">線画で見る</button>` : ''}</div>
    <figcaption>${caption}<span class="zu-chu">${img ? '' : '<br>この図は線画に描き直したものです。'}</span></figcaption></figure>`;
}

/** 線画のデータは大きいので、切り替えたときに読む。ref は「先例の番号|何枚目」か様式の ID */
async function toggleSenga(btn) {
  const fig = btn.closest('.senrei-zu');
  const box = fig.querySelector('.zu-senga');
  if (!box.innerHTML) {
    const [id, k] = btn.dataset.zuSenga.split('|');
    const z = await (k ? loader.loadShard('senrei_senga').then((d) => d.zu[id][k]) : loader.loadShard('kisoku_yoshiki_zu').then((d) => d.zu[id])).catch(() => null);
    if (!z) { btn.textContent = '線画を読み込めませんでした（もう一度押す）'; return; }
    box.innerHTML = z.svg;
    fig.querySelector('.zu-chu').innerHTML = `<br>元の図を線画に描き直したものです。${escapeHtml(z.chu || '')}`;
  }
  btn.textContent = fig.classList.toggle('is-senga') ? '元の図で見る' : '線画で見る';
}

function toggleZu(btn) {
  const fig = btn.closest('.senrei-zu');
  const box = fig.querySelector(fig.classList.contains('is-senga') ? '.zu-senga' : '.zu-moto');
  btn.textContent = fig.classList.toggle('is-big') ? '元の大きさに戻す' : '図を大きくする';
  box.scrollLeft = (box.scrollWidth - box.clientWidth) / 2;
}

// 先例の全文。図の説明（figures の mark と同じ文）の所に図を差し込む
function senreiTextHtml(text, figures) {
  let rest = String(text);
  let html = '';
  const plain = (t) => { const v = t.replace(/^\n+|\n+$/g, ''); if (v) html += `<p class="pre-text">${escapeHtml(v)}</p>`; };
  // 「権利部（…）」の行に「順位番号 …／登記の目的 …」の行が続く所は、登記記録の表に組む
  const para = (t) => {
    let from = 0;
    for (const m of t.matchAll(/^(?:（([^（）\n]+)）)?(権利部（[^\n]+）)\n((?:順位番号 [^\n]*／[^\n]*(?:\n|$))+)/gm)) {
      plain(t.slice(from, m.index));
      html += tkSheetHtml([{ 名: m[1] || '', 区: m[2], 列: TK_KENRI, 行: m[3].trim().split('\n').map(tkRowFromText) }]);
      from = m.index + m[0].length;
    }
    plain(t.slice(from));
  };
  for (const f of figures) {
    const at = rest.indexOf(f.mark);
    if (at < 0) continue;
    para(rest.slice(0, at));
    html += zuHtml({ ...f, caption: `<b>${escapeHtml(f.title)}</b><br>${escapeHtml(f.setsumei)}` });
    rest = rest.slice(at + f.mark.length);
  }
  para(rest);
  return html;
}

/**
 * 条文本文を段落HTMLにする。
 * 法令・準則の本文は、項・号ごとに改行し、号は深さぶんの全角空白で字下げしてある
 * （build_roppo.py の render_paras）。行頭の全角空白の数をそのまま字下げにする。
 * 改行の無い本文（通達など）だけ、全角の項番号の前で区切る。
 */
function renderArticleTextHtml(rawText) {
  const text = cleanControlChars(rawText || '').replace(/\s+$/, '');
  if (!text.trim()) return '<p class="muted">（本文データなし）</p>';

  const source = text.includes('\n')
    ? text
    : text.replace(/([。）。」）])(?=[２-９１]\s*[０-９]?[^0-9０-９])/g, '$1\n');

  return source
    .split(/\n+/)
    .filter((line) => line.trim())
    .map((line) => {
      const depth = Math.min(6, line.length - line.replace(/^\u3000+/, '').length);
      const body = line.trim();
      const isTable = body.startsWith('｜');
      // 「２　…」「一　…」「(1)　…」「ア　…」のように番号＋全角空白で始まる行はぶら下げ
      const hasLabel = /^(?:第[^　\s]{1,12}条(?:[のノ][^　\s]{1,6})?|[②-⑳]|[０-９0-9]{1,3}|[一二三四五六七八九十百]+|[(（][^)）]{1,6}[)）]|[ア-ンイロハニホヘトチリヌルヲ])\u3000/.test(body);
      const cls = ['article-para'];
      if (isTable) cls.push('para-table');
      else if (hasLabel) cls.push('para-numbered');
      const style = depth > 0 ? ` style="margin-left:${depth}em"` : '';
      return `<p class="${cls.join(' ')}"${style}>${escapeHtml(body)}</p>`;
    })
    .join('');
}

/**
 * revision ID（例: 416AC0000000123_20260624_508AC0000000046）を読みやすい表記へ変換する。
 */
function formatRevision(rev) {
  if (!rev) return '—';
  const m = String(rev).match(/_(\d{4})(\d{2})(\d{2})_/);
  if (m) return `${m[1]}-${m[2]}-${m[3]} 施行`;
  return String(rev);
}

// 登記研究（雑誌の質疑応答）は先例と同じ束に入れているので、番号で見分けて別の名前で出す
function isShitsugi(id) {
  return String(id || '').startsWith('senrei:登記研究');
}

function getTypeMeta(type, id) {
  if (isShitsugi(id)) return TYPE_META.shitsugi;
  return TYPE_META[type] || { label: type || '資料', cls: 'type-kirokurei' };
}

function showError(msg) {
  els.errorBanner.textContent = msg;
  els.errorBanner.classList.remove('hidden');
}

function hideError() {
  els.errorBanner.classList.add('hidden');
}

// ===== データの読み込み（一度読んだものは持っておく） =====
async function fetchJson(url) {
  // サイトの sw.js は同じ URL をずっとキャッシュから返すので、版を付けて新しいデータに替わるようにする
  const res = await fetch(DATA_VERSION ? `${url}?v=${DATA_VERSION}` : url);
  if (!res.ok) {
    throw new Error(`読み込みに失敗しました: ${url} (HTTP ${res.status})`);
  }
  return res.json();
}

// 同じものを同時に 2 回読みに行かない。失敗したときは次にもう一度読めるようにする
function once(key, path, store) {
  if (!state.promises.has(key)) {
    state.promises.set(key, fetchJson(`${DIST_BASE}/${path}`)
      .then((data) => { store(data); return data; })
      .catch((err) => { state.promises.delete(key); throw err; }));
  }
  return state.promises.get(key);
}

const loader = {
  loadManifest: () => once('manifest', 'manifest.json', (d) => { state.manifest = d; }),
  loadIndex: () => once('index', 'search_index.json', (d) => { state.searchIndex = d; }),
  loadXref: () => once('xref', 'xref.json', (d) => { state.xref = d; }),
  loadShard(shardName) {
    const name = String(shardName).replace(/\.json$/, '');
    return once(`shard:${name}`, `shards/${name}.json`, (d) => { state.shards.set(name, d); });
  },
};

function getIndexItemById(id) {
  if (!state.searchIndex || !id) return null;
  if (!state.indexMap) {
    state.indexMap = new Map(state.searchIndex.items.map((item) => [item.id, item]));
  }
  return state.indexMap.get(id) || null;
}

const stripParens = (s) => String(s || '').replace(/^[（(]|[）)]$/g, '');
// 見出しの無い条は、本文の頭を見出しの代わりにする（「第二条　…」の条番号は外す）
const headOf = (text) => cut(String(text || '').replace(/^第[^\s　]+条[^\s　]*[\s　]+/, '').replace(/\s+/g, ' ').trim(), 40);
const cut = (s, n) => (s.length > n ? `${s.slice(0, n)}…` : s);

// 見出しの無い条は title が条番号そのものなので、番号と 2 回出ないようにする
const capOf = (title, no) => (title === formatArticleNo(no) ? '' : stripParens(title));

/**
 * 1 件を「何の話か（name）」と「どの資料か（sub）」の 2 行にする。
 * 検索結果・関係する資料・前後の移動は、全部これで見出しを作る。
 */
function describe(id, given) {
  const it = getIndexItemById(id) || given || {};
  const type = it.type || inferTypeFromId(id);
  const title = formatDisplayText(it.title || '');
  if (type === 'law' || type === 'junsoku') {
    return { name: `${it.law_name || ''} ${formatArticleNo(it.num)}`.trim(), cap: capOf(title, it.num), sub: '' };
  }
  if (type === 'directive') {
    const parts = title.split(' › ');
    let name = parts[parts.length - 1].trim();
    // 見出しが「記」だけの通達は、本文の頭を見出しの代わりにする
    if (name.length < 3) name = cut(String(it.snippet || String(it.search_text || '').slice(Number(it.body_at) || 0)).trim(), 44);
    return { name: cut(name, 90), cap: '', sub: `${it.law_name || ''}　${it.num || ''}`.trim() };
  }
  if (type === 'senrei') {
    const at = title.indexOf('：');
    return { name: at >= 0 ? title.slice(at + 1) : title, cap: '', sub: it.num || '' };
  }
  if (type === 'kirokurei') {
    const parts = title.replace(/^記録例[^：]*：/, '').split(' › ');
    return { name: parts[parts.length - 1], cap: '', sub: [`記録例${it.num || ''}`, ...parts.slice(1, -1)].join('　') };
  }
  if (type === 'hanrei') {
    const gist = formatDisplayText(it.snippet || '');
    const jiken = title.replace(it.num || '', '').trim();
    // 短い要旨があるものは要旨を見出しに。判決文を引いた長いものは事件名のまま
    if (gist && gist.length <= 60) return { name: gist, cap: '', sub: [it.num, jiken].filter(Boolean).join('　') };
    return { name: it.num || title || id, cap: '', sub: jiken };
  }
  if (type === 'annex') {
    return { name: title.replace('不登令別表', '不動産登記令 別表') || id, cap: '', sub: '' };
  }
  return { name: title || id, cap: '', sub: '' };
}

/** その 1 件が載っている一覧の名前（法令はその法令の目次） */
function listKeyOf(id, item) {
  const type = item?.type || inferTypeFromId(id);
  if (type === 'directive') return 'tsutatsu';
  if (type === 'annex') return 'beppyo';
  if (SHIRYO[type]) return type;
  if (type === 'junsoku') return 'junsoku';
  return String(id).split(':')[0];
}

function listName(key) {
  if (SHIRYO[key]) return SHIRYO[key].name;
  return (state.manifest?.laws || []).find((l) => l.law_key === key)?.name || '';
}

// ===== 配色の切替 =====
function initTheme() {
  try {
    const saved = localStorage.getItem('roppo-theme');
    if (saved === 'dark' || saved === 'light') {
      document.documentElement.setAttribute('data-theme', saved);
    }
  } catch {
    // 保存できない環境では何もしない
  }
  els.themeToggleBtn.addEventListener('click', () => {
    const root = document.documentElement;
    const current = root.getAttribute('data-theme');
    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    const next = current ? (current === 'dark' ? 'light' : 'dark') : (prefersDark ? 'light' : 'dark');
    root.setAttribute('data-theme', next);
    try {
      localStorage.setItem('roppo-theme', next);
    } catch {
      // 保存できない環境では何もしない
    }
  });
}

// ===== いま開いている所（URL の # より後ろ） =====
function parseHash() {
  const params = new URLSearchParams(location.hash.replace(/^#/, ''));
  const view = params.get('view') || '';
  return {
    view: ['tables', 'mcp'].includes(view) ? view : 'search',
    subtab: params.get('subtab') || '',
    q: params.get('q') || '',
    t: params.get('t') || '',
    law: params.get('law') || '',
    id: params.get('id') || '',
  };
}

function toHash(s) {
  const p = new URLSearchParams();
  if (s.view && s.view !== 'search') p.set('view', s.view);
  if (s.view === 'tables' && s.subtab) p.set('subtab', s.subtab);
  if (!s.view || s.view === 'search') {
    for (const k of ['q', 't', 'law', 'id']) if (s[k]) p.set(k, s[k]);
  }
  const str = p.toString();
  return str ? `#${str}` : '';
}

/** 画面を移る。URL を書き換えてから描き直す */
function go(next, { push = true } = {}) {
  const hash = toHash(next);
  const url = hash || location.pathname + location.search;
  if (hash !== location.hash) {
    const depth = history.state?.depth || 0;
    if (push) history.pushState({ depth: depth + 1 }, '', url);
    else history.replaceState({ depth }, '', url);
  }
  render();
}

/** ← ボタン。この画面の中で移ってきたなら前へ、直接開いたなら 1 つ上へ */
function goBack() {
  if ((history.state?.depth || 0) > 0) {
    history.back();
    return;
  }
  const s = parseHash();
  if (s.id && s.q) go({ q: s.q, t: s.t }, { push: false });
  else if (s.id) go({ law: listKeyOf(s.id, getIndexItemById(s.id)) }, { push: false });
  else go({}, { push: false });
}

function render({ back = false } = {}) {
  const s = parseHash();
  const narrow = isNarrow();

  // スクロールの位置は、狭い画面では画面ごと、広い画面では左の一覧ごとに覚える
  const leftKey = s.view !== 'search' ? '' : s.q ? `q|${s.q}|${s.t}` : s.law ? `law|${s.law}` : 'home';
  const scrollKey = s.view !== 'search' ? `${s.view}|${s.subtab}` : narrow ? toHash(s) : leftKey;
  const moved = scrollKey !== state.scrollKey;
  if (moved && state.scrollKey !== null) state.scrollMem.set(state.scrollKey, window.scrollY);
  state.scrollKey = scrollKey;

  for (const btn of els.viewButtons) btn.classList.toggle('active', btn.dataset.view === s.view);
  for (const [k, panel] of Object.entries(els.tabPanels)) panel.classList.toggle('active', k === s.view);
  const atHome = s.view === 'search' && leftKey === 'home' && !s.id;
  document.body.classList.toggle('at-home', atHome);
  renderPan(s);
  closeMenu();

  if (els.searchInput.value.trim() !== s.q) els.searchInput.value = s.q;
  toggleClearBtn();

  let done = null;
  if (s.view === 'tables') {
    done = showSubtab(HAYAMI.some(([k]) => k === s.subtab) ? s.subtab : 'chimoku');
    document.title = `早見表｜${BASE_TITLE}`;
  } else if (s.view === 'mcp') {
    renderMcpTab();
    document.title = `収録データ｜${BASE_TITLE}`;
  } else {
    els.twoPane.classList.toggle('detail-open', Boolean(s.id));
    if (leftKey !== state.leftKey) {
      state.leftKey = leftKey;
      const run = ++state.leftRun;
      const ok = () => run === state.leftRun;
      if (s.q) done = renderResults(s, ok);
      else if (s.law) done = renderList(s.law, ok);
      else renderHome();
    }
    if (s.id !== state.detailId) {
      const last = state.detailId;
      state.detailId = s.id || null;
      const p = s.id ? renderDetailInto(els.detail, s.id) : renderPlaceholder();
      if (narrow || !done) done = p;
      markSelected(s.id || last);
    }
    if (!s.id) document.title = s.q ? `「${s.q}」の検索｜${BASE_TITLE}` : s.law ? `${listName(s.law)}｜${BASE_TITLE}` : BASE_TITLE;
  }

  if (moved) {
    const y = back ? state.scrollMem.get(scrollKey) || 0 : 0;
    window.scrollTo(0, y);
    // 読み込みを待って高さが出てから、もう一度そろえる
    if (y && done) Promise.resolve(done).then(() => { if (state.scrollKey === scrollKey) window.scrollTo(0, y); });
  }
}

/** 本文の上の「六法のトップ / 不動産登記法」。どの画面からでも 1 回で戻れるようにする */
function renderPan(s) {
  let now = '';
  // 広い画面では左に一覧が出ているので、押せるのは「六法のトップ」だけでよい
  const oshi = s.id && isNarrow();
  if (s.view === 'tables') now = '<span>早見表</span>';
  else if (s.view === 'mcp') now = '<span>収録データ</span>';
  else if (s.q) now = oshi ? `<button type="button" data-back-q>「${escapeHtml(s.q)}」の検索</button>` : `<span>「${escapeHtml(s.q)}」の検索</span>`;
  else {
    // 狭い画面で関係する資料をたどったときは、いま見ている資料の一覧を出す
    const key = (!oshi && s.law) || (s.id ? listKeyOf(s.id, getIndexItemById(s.id)) : '');
    const name = key ? listName(key) : '';
    if (name) now = oshi ? `<button type="button" data-list="${escapeAttr(key)}">${escapeHtml(name)}</button>` : `<span>${escapeHtml(name)}</span>`;
  }
  const home = s.view === 'search' && !s.q && !s.law && !s.id;
  document.body.classList.toggle('pan-ichiran', now.includes('data-list'));
  els.pan.innerHTML = home ? '' : `<button type="button" data-view="search">六法のトップ</button>${now ? `<span aria-hidden="true">/</span>${now}` : ''}`;
}

function markSelected(id) {
  for (const el of els.left.querySelectorAll('[data-open-id]')) {
    el.classList.toggle('selected', el.dataset.openId === id);
  }
}

// ===== 最初の画面 =====
function row(attrs, name, meta, note = '') {
  return `
    <button type="button" class="row" ${attrs}>
      <span class="row-main"><span class="row-name">${escapeHtml(name)}</span>${note ? `<span class="row-note">${escapeHtml(note)}</span>` : ''}</span>
      ${meta ? `<span class="row-meta">${escapeHtml(meta)}</span>` : ''}
    </button>`;
}

function renderHome() {
  if (!state.manifest) return;
  const c = state.manifest.counts || {};
  const laws = state.manifest.laws || [];
  const lawRows = (cat) => laws
    .filter((l) => (CATEGORY_META[l.category] ? l.category : 'peripheral') === cat)
    .map((l) => row(`data-list="${escapeAttr(l.law_key)}"`, l.name, `${l.article_count}条${l.note ? '（抜粋）' : ''}`));
  const meta = {
    tsutatsu: `${c.directives ?? 0}本`,
    senrei: `${c.senrei ?? 0}件`,
    kirokurei: `${c.kirokurei ?? 0}件`,
    hanrei: `${c.hanrei ?? 0}件`,
    beppyo: '',
  };
  const others = lawRows('peripheral');
  els.left.innerHTML = `
    <div class="home-intro">
      <p class="home-title" aria-hidden="true">調査士六法</p>
      <p>法令・通達・先例・記録例・判例をまとめて引けます。</p>
    </div>
    <section class="block"><h2 class="block-head">${CATEGORY_META.core}</h2>${lawRows('core').join('')}</section>
    <section class="block"><h2 class="block-head">通達・先例などの資料</h2>
      ${Object.entries(SHIRYO).map(([k, v]) => row(`data-list="${k}"`, v.name, meta[k], v.note)).join('')}
    </section>
    <section class="block"><h2 class="block-head">早見表</h2>
      ${HAYAMI.map(([k, name]) => row(`data-subtab-go="${k}"`, name, '')).join('')}
    </section>
    <section class="block"><h2 class="block-head">${CATEGORY_META.related}</h2>${lawRows('related').join('')}</section>
    <details class="block fold">
      <summary class="block-head">${CATEGORY_META.peripheral}<span class="row-meta">${others.length}本</span></summary>
      ${others.join('')}
    </details>
    <a class="block row ai-link" href="./mcp.html">
      <span class="row-main"><span class="row-name">自分の AI につなぐ</span><span class="row-note">Claude などの AI が、この六法の条文・先例・過去問を調べて答えます。</span></span>
      <span class="ai-link-arrow" aria-hidden="true">→</span>
    </a>
  `;
}

// ===== 法令の目次・資料の一覧 =====
const ERAS = { 明: 1, 大: 2, 昭: 3, 平: 4, 令: 5 };
const ERA_NAMES = { 明: '明治', 大: '大正', 昭: '昭和', 平: '平成', 令: '令和' };

// 「昭36.2.17民三発173号」→ 並べるための数と、「昭和30年代」の見出し
function senreiDate(rawId) {
  const m = /^([明大昭平令])(\d+)\.(\d+)\.(\d+)/.exec(String(rawId || ''));
  if (!m) return { n: 0, group: '登記研究' };
  const y = Number(m[2]);
  const n = ERAS[m[1]] * 1e6 + y * 1e4 + Number(m[3]) * 100 + Number(m[4]);
  const group = m[1] === '昭' && y >= 20 ? `昭和${Math.floor(y / 10) * 10}年代` : m[1] === '昭' ? '昭和20年より前' : ERA_NAMES[m[1]];
  return { n, group };
}

/** 一覧を { name, meta, items:[{ id, no, cap, group, head, search }] } の形にそろえる */
async function loadList(key) {
  if (state.lists.has(key)) return state.lists.get(key);
  let meta = '';
  let items = [];
  if (key === 'senrei') {
    const shard = await loader.loadShard('senrei');
    items = (shard.items || [])
      .map((s) => ({ s, d: senreiDate(s.raw_id) }))
      .sort((a, b) => b.d.n - a.d.n)
      .map(({ s, d }) => ({
        id: s.id, cap: formatDisplayText(s.title || s.label), sub: s.raw_id || '', group: d.group,
        search: `${s.raw_id || ''} ${s.label || ''} ${s.title || ''} ${s.gist || ''}`,
      }));
    meta = `${items.length}件・新しい順。要旨は当方の言葉で書いたものです。`;
  } else if (key === 'tsutatsu') {
    const shard = await loader.loadShard('directives');
    for (const d of shard.directives || []) {
      const group = `${formatDisplayText(d.title || '')}（${d.directive || ''}）`;
      for (const r of d.rules || []) {
        const parts = formatHeadingPath(r.heading).split(' › ').filter(Boolean);
        const cap = parts.length && parts[parts.length - 1].length > 2 ? parts[parts.length - 1] : cut(String(r.text || '').trim(), 60);
        items.push({ id: r.id, no: r.path || '', cap, group, head: parts.length > 1 ? parts[0] : '', search: `${group} ${r.path || ''} ${parts.join(' ')} ${cap}` });
      }
    }
    meta = `${(shard.directives || []).length}本`;
  } else if (key === 'kirokurei') {
    const shard = await loader.loadShard('kirokurei');
    items = (shard.records || []).map((rec) => {
      const parts = formatHeadingPath(rec.heading).split(' › ').filter(Boolean);
      return {
        id: rec.id, no: String(rec.no), cap: parts[parts.length - 1] || rec.id,
        group: parts.length > 1 ? `${parts[0].includes('建物') ? '建物' : '土地'}　${parts[1]}` : '', head: parts.slice(2, -1).join(' › '),
        search: `${rec.no} ${parts.join(' ')} ${JSON.stringify(rec.cause_text || '')}`,
      };
    });
    meta = `${shard.directive || ''}（${items.length}件）`;
  } else if (key === 'hanrei') {
    await loader.loadIndex();
    const shard = await loader.loadShard('hanrei');
    items = (shard.items || []).map((h) => {
      const d = describe(h.id);
      return { id: h.id, cap: d.name, sub: d.sub, group: '', search: `${h.case || ''} ${h.jiken || ''} ${h.meta || ''} ${h.summary || ''}` };
    });
    meta = `${items.length}件`;
  } else if (key === 'beppyo') {
    await loader.loadIndex();
    items = state.searchIndex.items.filter((i) => i.type === 'annex').map((i) => {
      const rei = i.id.startsWith('annex:rei:');
      const title = formatDisplayText(i.title);
      const at = title.indexOf('：');
      return { id: i.id, no: rei ? i.num : '', cap: rei && at >= 0 ? title.slice(at + 1) : title, group: rei ? '不動産登記令 別表（申請情報と添付情報）' : 'そのほかの別表', search: `${title} ${i.snippet || ''}` };
    });
  } else {
    const law = (state.manifest?.laws || []).find((l) => l.law_key === key);
    if (!law) throw new Error('この一覧は見つかりませんでした。');
    const shard = await loader.loadShard(law.shard);
    const articles = shard.articles || [];
    // 条の多い法令は、章だけだと 1 つが長くなるので節まで分ける
    const depth = articles.length > 150 ? 2 : 1;
    for (const a of articles) {
      const path = Array.isArray(a.path) ? a.path : [a.chapter, a.section, a.subsection].filter(Boolean);
      items.push({
        id: a.id, no: formatArticleNo(a.no), num: String(a.no), cap: stripParens(a.caption) || headOf(a.text),
        group: path.slice(0, depth).join('　'), head: path.slice(depth).join('　'), search: `${a.no} ${a.caption || ''} ${path.join(' ')}`,
      });
    }
    let suppl = 0;
    for (const block of shard.suppl || []) {
      suppl += 1;
      for (const a of block.items || []) {
        items.push({
          id: a.id, no: a.no ? formatArticleNo(a.no) : '', num: '', group: '附則', head: block.label,
          cap: stripParens(a.caption) || headOf(a.text),
          search: `附則 ${block.label} ${a.no || ''} ${a.caption || ''}`,
        });
      }
    }
    meta = [`${articles.length}条${suppl ? `・附則${suppl}本` : ''}`, shard._note, formatRevision(law.revision)].filter((x) => x && x !== '—').join('　');
  }
  for (const it of items) it.search = it.search.toLowerCase();
  const list = { key, name: listName(key), meta, items };
  state.lists.set(key, list);
  return list;
}

async function renderList(key, ok) {
  els.left.innerHTML = '<p class="wait">読み込んでいます…</p>';
  let list;
  try {
    list = await loadList(key);
  } catch (err) {
    if (ok()) els.left.innerHTML = `<div class="notice-box">${escapeHtml(err.message)}</div>`;
    return;
  }
  if (!ok()) return;
  const isLaw = !SHIRYO[key];
  els.left.innerHTML = `
    <section class="block">
      <div class="list-top">
        <button type="button" class="text-btn wide-only" data-home>← 一覧</button>
        <h2 class="list-title">${escapeHtml(list.name)}</h2>
        ${list.meta ? `<p class="list-meta">${escapeHtml(list.meta)}</p>` : ''}
        <label class="sr-only" for="listFilter">${escapeHtml(list.name)}の中をしぼり込む</label>
        <input type="search" id="listFilter" class="list-filter" autocomplete="off" placeholder="${isLaw ? '条番号か見出しでしぼる（例：39、地目）' : '言葉でしぼる（例：地目、合体）'}">
      </div>
      <div id="listItems"></div>
    </section>
  `;
  fillList(list, '');
  $('listFilter').addEventListener('input', (e) => fillList(list, e.target.value));
  // 本文から目次へ来たときは、読んでいた所を見える位置に出す
  const sel = state.fromId && els.left.querySelector('.selected');
  if (sel) sel.scrollIntoView({ block: 'center' });
  state.fromId = '';
}

function itemRow(it, selected) {
  return `
    <button type="button" class="row item${it.id === selected ? ' selected' : ''}" data-open-id="${escapeAttr(it.id)}">
      ${it.no ? `<span class="item-no">${escapeHtml(it.no)}</span>` : ''}
      <span class="row-main"><span class="row-name">${escapeHtml(it.cap || '')}</span>${it.sub ? `<span class="row-note">${escapeHtml(it.sub)}</span>` : ''}</span>
    </button>`;
}

function fillList(list, text) {
  const box = $('listItems');
  if (!box) return;
  const selected = parseHash().id || state.fromId;
  const q = text.normalize('NFKC').trim().toLowerCase();
  let items = list.items;
  if (q) {
    // 「39」「39の2」「39条」は条番号そのもの（と枝番）だけに当てる。138 条などは出さない
    const m = /^第?(\d+)条?((?:の\d+)*)$/.exec(q);
    const no = m ? m[1] + m[2].replace(/の/g, '_') : '';
    const byNo = no ? items.filter((it) => it.num && (it.num === no || it.num.startsWith(`${no}_`))) : [];
    const words = q.split(/\s+/);
    items = byNo.length ? byNo : items.filter((it) => words.every((w) => it.search.includes(w)));
  }
  if (!items.length) {
    box.innerHTML = '<p class="wait">当てはまる項目はありません。</p>';
    return;
  }
  const groups = [];
  for (const it of items) {
    const g = it.group || '';
    if (!groups.length || groups[groups.length - 1].name !== g) groups.push({ name: g, items: [] });
    groups[groups.length - 1].items.push(it);
  }
  const allOpen = Boolean(q) || items.length <= 60;
  box.innerHTML = groups.map((g) => {
    let head = '';
    const rows = g.items.map((it) => {
      const h = it.head && it.head !== head ? `<p class="sub-head">${escapeHtml(it.head)}</p>` : '';
      head = it.head || head;
      return h + itemRow(it, selected);
    }).join('');
    if (!g.name) return rows;
    const open = groups.length === 1 || (allOpen && g.name !== '附則') || (q && allOpen) || g.items.some((it) => it.id === selected);
    return `
      <details class="fold"${open ? ' open' : ''}>
        <summary class="group-head"><span>${escapeHtml(g.name)}</span><span class="row-meta">${g.items.length}</span></summary>
        ${rows}
      </details>`;
  }).join('');
}

// ===== 検索された言葉の記録 =====
// 当たらなかった言葉を後で見つけて直すため、打ち込まれた言葉と、その後に開いたものを Google アナリティクスへ送る。
// 手元（gtag が無い）では何も送らない。集計は build/search_log.mjs、決まりは README「検索された言葉の記録」
const SETTLE_MS = 2500; // 打ち終わったとみなす時間
const RETRY_MS = 3 * 60 * 1000; // この間に別の言葉で探し直したら「言い直し」
const words = { typed: '', timer: null, last: null };

/** 送ってよい形にする。メールアドレスや長い番号が入った文は送らない */
function loggable(q) {
  const t = String(q || '').normalize('NFKC').replace(/\s+/g, ' ').trim();
  if (t.length < 2 || /@|\d[\d\s-]{6,}\d/.test(t)) return '';
  return t.slice(0, 60);
}

function track(name, params) {
  if (typeof window.gtag !== 'function') return;
  try {
    window.gtag('event', name, params);
  } catch { /* 記録できなくても画面は動かす */ }
}

/** 打ち込まれた言葉（「ほかの言葉で探す」のボタンや、URL を直接開いたときは数えない） */
function noteTyped(q) {
  words.typed = q;
  clearTimeout(words.timer);
  if (q) words.timer = setTimeout(settleWord, SETTLE_MS);
}

/** 打ち終わった言葉を 1 回だけ送る。開く・検索ボタン・画面を離れるときは、待たずに送る */
function settleWord() {
  clearTimeout(words.timer);
  const q = loggable(words.typed);
  words.typed = '';
  if (!q || !state.searchIndex || words.last?.q === q) return;
  const now = Date.now();
  const prev = words.last;
  const res = searchRoppo(state.searchIndex, q, { limit: 1 });
  track('roppo_search', { search_term: q, content_type: res.mode });
  // 何も開かずに言い直したときは、前の言葉と次の言葉を組にして残す
  if (prev && !prev.opened && now - prev.at < RETRY_MS) track('roppo_retry', { search_term: prev.q, content_id: q });
  words.last = { q, at: now, opened: false };
}

/** 検索の結果から開いたもの。何番目にあったかも送る */
function noteOpened(q, id) {
  if (words.typed) settleWord();
  const t = loggable(q);
  if (!words.last || words.last.q !== t) return;
  const at = state.results.findIndex((r) => r.id === id);
  if (at < 0) return;
  words.last.opened = true;
  track('roppo_open', { search_term: t, content_id: id, content_type: String(at + 1) });
}

// ===== 検索 =====
function toggleClearBtn() {
  els.searchClearBtn.classList.toggle('hidden', !els.searchInput.value);
}

/** 入力中の検索。最初の 1 回だけ履歴に残し、打っている途中は残さない */
function searchAsTyped() {
  const s = parseHash();
  const q = els.searchInput.value.trim();
  if (q === s.q && s.view === 'search') return;
  if (!q) {
    go({ id: isNarrow() ? '' : s.id });
    return;
  }
  const leaving = s.view !== 'search' || !s.q || (isNarrow() && s.id);
  go({ q, id: isNarrow() ? '' : s.id }, { push: Boolean(leaving) });
}

/** 検索ボタン・「ほかの言葉で探す」のボタン。条番号で 1 つに決まるときは、そのまま開く */
async function submitSearch(q, { typed = false } = {}) {
  clearTimeout(state.searchTimer);
  noteTyped(typed ? q : '');
  els.searchInput.value = q;
  els.searchInput.blur();
  if (!q) return;
  const cur = parseHash();
  if (cur.q !== q || cur.view !== 'search' || (isNarrow() && cur.id)) go({ q, id: isNarrow() ? '' : cur.id });
  try {
    await loader.loadIndex();
  } catch {
    return; // 読めなかったことは結果の欄に出ている
  }
  if (typed) settleWord();
  const res = searchRoppo(state.searchIndex, q, { limit: 2 });
  if (res.mode === 'ref' && res.results.length === 1 && parseHash().q === q) {
    if (typed) {
      state.results = res.results;
      noteOpened(q, res.results[0].id);
    }
    go({ q, id: res.results[0].id });
  }
}

async function renderResults(s, ok) {
  if (!state.searchIndex) {
    els.left.innerHTML = '<p class="wait"><span class="spinner" aria-hidden="true"></span>検索の準備をしています…</p>';
    try {
      await loader.loadIndex();
    } catch (err) {
      if (ok()) els.left.innerHTML = `<div class="notice-box">検索のデータを読み込めませんでした。通信の状態を確かめて、もう一度お試しください。<br>${escapeHtml(err.message)}</div>`;
      return;
    }
    if (!ok()) return;
  }
  const res = searchRoppo(state.searchIndex, s.q, { limit: 200, only: TYPE_META[s.t] ? s.t : undefined });
  state.results = res.results || [];
  const types = res.typeCounts || {};
  const all = Object.values(types).reduce((a, b) => a + b, 0) || res.total || 0;

  if (!all) {
    els.left.innerHTML = `
      <div class="block pad"><p>「${escapeHtml(s.q)}」に当たるものは見つかりませんでした。</p>
      <p class="muted small">言い方を変えるか、「不登法39」のように法令の略称と条番号で試してください。</p></div>`;
    return;
  }

  const chips = Object.keys(TYPE_META).filter((t) => types[t]);
  const chipHtml = chips.length > 1 ? `
    <div class="chips-row" role="group" aria-label="種類でしぼる">
      ${[['', 'すべて', all], ...chips.map((t) => [t, TYPE_META[t].label, types[t]])].map(([t, label, n]) => `
        <button type="button" class="chip${s.t === t ? ' active' : ''}" aria-pressed="${s.t === t}" data-type="${t}">${label} ${n.toLocaleString()}</button>`).join('')}
    </div>` : '';

  let note = '';
  if (res.mode === 'fuzzy') note = '同じ言葉は見つからなかったので、近いものを出しています。';
  else if (res.splitTerms) note = `${res.splitTerms.map((t) => `「${t}」`).join('')}に分けて探しました。`;
  else if (res.mode === 'match' && res.counts?.synonym > 0) note = '似た意味の言葉で当たったものも入れています。';
  const others = (res.expandedTerms || []).filter((t) => t && t !== s.q).slice(0, 8);

  els.left.innerHTML = `
    ${chipHtml}
    ${note ? `<p class="list-meta result-note">${escapeHtml(note)}</p>` : ''}
    <div id="resultRows" class="block"></div>
    <button type="button" id="moreBtn" class="more-btn hidden">続きを見る</button>
    ${others.length ? `<div class="others"><p class="list-meta">ほかの言葉で探す</p><div class="chips-row">${others.map((t) => `<button type="button" class="chip" data-example="${escapeAttr(t)}">${escapeHtml(t)}</button>`).join('')}</div></div>` : ''}
  `;
  state.shown = 0;
  showMoreResults(s.q);
  $('moreBtn').addEventListener('click', () => showMoreResults(s.q));
}

function showMoreResults() {
  const selected = parseHash().id;
  const part = state.results.slice(state.shown, state.shown + PAGE_SIZE);
  state.shown += part.length;
  $('resultRows').insertAdjacentHTML('beforeend', part.map((r) => {
    const tm = getTypeMeta(r.type, r.id);
    const d = describe(r.id, r);
    const text = formatDisplayText(r.snippet || '');
    // 当たった語に印を付ける（検索が、画面に出す文字のままの語を hit で返す）
    const html = r.hit && text.includes(r.hit)
      ? text.split(r.hit).map(escapeHtml).join(`<mark>${escapeHtml(r.hit)}</mark>`)
      : escapeHtml(text);
    return `
      <button type="button" class="row result${r.id === selected ? ' selected' : ''}" data-open-id="${escapeAttr(r.id)}">
        <span class="row-main">
          <span class="result-top"><span class="type-badge ${tm.cls}">${escapeHtml(tm.label)}</span>${d.sub ? `<span class="row-note">${escapeHtml(d.sub)}</span>` : ''}</span>
          <span class="row-name">${escapeHtml(d.name)}${d.cap ? `<span class="row-cap">（${escapeHtml(d.cap)}）</span>` : ''}</span>
          ${text && text !== d.name ? `<span class="result-snippet">${html}</span>` : ''}
          ${r.status_note ? `<span class="result-now"><b>今の扱い</b> ${escapeHtml(r.status_note)}</span>` : ''}
        </span>
      </button>`;
  }).join(''));
  $('moreBtn').classList.toggle('hidden', state.shown >= state.results.length);
}

// ===== 条文・資料の本文 =====
function renderPlaceholder() {
  els.detail.innerHTML = '<p class="wait">左の一覧か検索から選ぶと、ここに本文と関係する資料が出ます。</p>';
}

async function renderDetailInto(containerEl, id) {
  const run = ++state.detailRun;
  containerEl.innerHTML = '<p class="wait"><span class="spinner" aria-hidden="true"></span>読み込んでいます…</p>';

  let bundle = null;
  try {
    bundle = await getArticleBundle(loader, id);
  } catch (err) {
    if (run === state.detailRun) containerEl.innerHTML = `<div class="notice-box">読み込めませんでした。通信の状態を確かめて、もう一度お試しください。<br>${escapeHtml(err.message)}</div>`;
    return;
  }
  if (run !== state.detailRun) return;

  if (!bundle || !bundle.found) {
    containerEl.innerHTML = '<p class="wait">この条文・資料は見つかりませんでした。<br>上の検索欄から探してください。</p>';
    return;
  }

  const item = bundle.item || getIndexItemById(bundle.id) || {};
  const content = bundle.content || {};
  const type = item.type || inferTypeFromId(bundle.id);
  const related = bundle.related || {};
  const listKey = listKeyOf(bundle.id, item);
  const d = describe(bundle.id, item);

  let title = d.name;
  let sub = [];
  let bodyHtml = '';

  if (type === 'law' || type === 'junsoku') {
    const cap = stripParens(content.caption) || (content.suppl_label ? '' : capOf(item.title, item.num));
    title = [content.suppl_label || '', formatArticleNo(content.no || item.num || ''), cap].filter(Boolean).join('　') || '附則';
    const path = Array.isArray(content.path) && content.path.length
      ? content.path
      : [content.chapter, content.section, content.subsection].filter(Boolean);
    sub = path;
    bodyHtml = `<div class="detail-body">${renderArticleTextHtml(content.text)}</div>${content.kou_chu ? `<p class="muted small">${escapeHtml(content.kou_chu)}</p>` : ''}`;
  } else if (type === 'annex') {
    if (content.touki !== undefined || content.shinsei !== undefined || content.tenpu !== undefined) {
      title = `不動産登記令 別表 ${content.item || item.num || ''}`;
      bodyHtml = renderReiRowHtml(content);
    } else if (content.mei) {
      const zu = await loader.loadShard('kisoku_yoshiki_zu').then((z) => z.zu[content.id]).catch(() => null);
      if (run !== state.detailRun) return;
      title = `${content.law_name} ${content.annex}（${content.mei}）`;
      sub = [`${content.kankei}関係`];
      bodyHtml = zu ? zuHtml({ img: zu.img, title, caption: escapeHtml(content.text), ref: content.id }) : `<div class="detail-body">${escapeHtml(content.text)}</div>`;
    } else {
      title = `${content.law_name || item.law_name || ''} ${content.annex || item.num || ''}`.trim();
      bodyHtml = renderAnnexRawHtml(content);
    }
  } else if (type === 'directive') {
    const meta = content.directive_meta || content;
    const path = formatHeadingPath(content.heading || item.title).split(' › ').filter(Boolean);
    const last = path[path.length - 1] || '';
    title = [content.path || item.num || '', last.length > 2 && last.length <= 60 ? last : ''].filter(Boolean).join('　');
    sub = [formatDisplayText(meta.title || content.directive_title || ''), meta.directive || item.law_name || '', ...path.slice(0, -1)].filter(Boolean);
    bodyHtml = `${last.length > 60 ? `<p class="lead">${escapeHtml(last)}</p>` : ''}<div class="detail-body">${renderArticleTextHtml(content.text)}</div>`;
  } else if (type === 'kirokurei') {
    const path = formatHeadingPath(content.heading || item.title).split(' › ').filter(Boolean);
    title = path[path.length - 1] || title;
    sub = [`記録例${content.no || item.num || ''}`, ...path.slice(0, -1)];
    bodyHtml = renderKirokureiHtml(content);
  } else if (type === 'senrei') {
    // 線画は別のシャード。読めなくても、文の中の説明はそのまま出る
    const figures = content.figures ? await loader.loadShard('senrei_zu').then((z) => (z.zu[content.raw_id] || []).map((f, k) => ({ ...f, ref: `${content.raw_id}|${k}` }))).catch(() => []) : [];
    if (figures.some((f) => !f.img)) await loader.loadShard('senrei_senga').then((z) => figures.forEach((f, k) => { f.senga = z.zu[content.raw_id][k]; })).catch(() => {});
    if (run !== state.detailRun) return;
    title = formatDisplayText(content.title || '') || d.name;
    sub = [content.label && content.label !== content.raw_id ? content.label : content.raw_id];
    const full = content.fulltext || [];
    const long = full.reduce((n, s) => n + String(s.text || '').length, 0) > 1500;
    const about = content.source_kind === 'shitsugi'
      ? '雑誌「登記研究」の質疑応答を、当方の言葉でまとめたものです。法務省の通達・回答ではありません。原文は同誌のこの頁にあります。'
      : full.length ? '要旨は当方の言葉で書いたものです。'
      : content.honbun ? `要旨は当方の言葉で書いたものです。本文は「${content.honbun === 'kirokurei' ? '登記記録例' : '通達'}」に載せています。`
      : '要旨は当方の言葉で書いたものです。先例の全文は載せていません。';
    bodyHtml = `
      ${content.status_note ? `<div class="notice-box"><strong>今の扱い</strong><br>${escapeHtml(content.status_note)}</div>` : ''}
      <h3 class="part-head">要旨</h3>
      <div class="summary-box">${escapeHtml(content.gist || item.snippet || '').replace(/\n/g, '<br>')}</div>
      ${content.combined?.length ? `<p class="muted small">${escapeHtml(content.combined.join('、'))} とあわせてまとめた要旨です。</p>` : ''}
      <p class="muted small">${about}</p>
      ${content.honbun ? `<button type="button" class="btn-secondary" ${content.honbun === 'kirokurei' ? 'data-list' : 'data-open-id'}="${escapeAttr(content.honbun)}">本文を読む</button>` : ''}
      ${full.length ? `
        <details class="fulltext"${long ? '' : ' open'}>
          <summary>先例の全文</summary>
          <p class="muted small">文中の条番号や用語は、発出当時の法令のものです。${content.figures ? '図は先例に付いているもので、図の下の説明は当方の言葉で書いたものです。' : ''}</p>
          ${full.map((s) => `<h4>${escapeHtml(s.label)}</h4>${senreiTextHtml(s.text, figures)}`).join('')}
        </details>` : ''}
    `;
  } else if (type === 'hanrei') {
    sub = [content.case || item.num || '', content.jiken, content.meta].filter(Boolean);
    const full = content.has_fulltext && content.text ? cleanControlChars(content.text).trim() : '';
    bodyHtml = `
      ${content.summary && content.summary !== title ? `<h3 class="part-head">要旨</h3><div class="summary-box">${escapeHtml(content.summary)}</div>` : ''}
      ${full
        ? `<details class="fulltext"${content.summary ? '' : ' open'}><summary>判決の全文</summary><p class="pre-text">${escapeHtml(full)}</p></details>`
        : '<p class="muted small">要旨は当方の言葉で書いたものです。判決の全文は載せていません。</p>'}
    `;
  } else {
    bodyHtml = '<p class="muted">この資料の本文は表示できません。</p>';
  }

  const tested = Array.isArray(related.tested_in) && related.tested_in.length
    ? related.tested_in
    : (Array.isArray(content.tested_in) ? content.tested_in : []);
  const rel = renderRelated(type, related, tested);

  containerEl.innerHTML = `
    <header class="detail-header">
      <button type="button" class="text-btn" data-list="${escapeAttr(listKey)}">${escapeHtml(listName(listKey) || '一覧')}</button>
      <h2 class="detail-title">${escapeHtml(title)}</h2>
      ${sub.length ? `<p class="detail-submeta">${escapeHtml(sub.join('　'))}</p>` : ''}
      ${rel.count ? `<button type="button" class="jump-btn" data-jump-related>関係する資料 ${rel.count}件 ↓</button>` : ''}
    </header>
    ${bodyHtml}
    <nav id="detailPager" class="pager" aria-label="前後の項目"></nav>
    ${rel.html}
  `;
  els.detail.parentElement.scrollTop = 0;
  document.title = `${type === 'law' || type === 'junsoku' ? `${d.name}${d.cap ? `（${d.cap}）` : ''}` : title}｜${BASE_TITLE}`;
  await renderPager(listKey, bundle.id, run);
}

/** 目次の並びで前と次の項目 */
async function renderPager(key, id, run) {
  let list = null;
  try {
    list = await loadList(key);
  } catch {
    return; // 目次が読めないときは前後の移動を出さないだけ
  }
  const nav = $('detailPager');
  if (run !== state.detailRun || !nav) return;
  const at = list.items.findIndex((it) => it.id === id);
  if (at < 0) return;
  const btn = (it, cls, mark) => (it ? `
    <button type="button" class="pager-btn ${cls}" data-open-id="${escapeAttr(it.id)}">
      <span class="pager-mark">${mark}${it.no ? `　${escapeHtml(it.no)}` : ''}</span>
      <span class="pager-cap">${escapeHtml(it.cap || '')}</span>
    </button>` : '<span></span>');
  nav.innerHTML = btn(list.items[at - 1], 'prev', '← 前') + btn(list.items[at + 1], 'next', '次 →');
}

function inferTypeFromId(id) {
  const s = String(id || '');
  if (s.startsWith('junsoku:')) return 'junsoku';
  if (s.startsWith('annex:')) return 'annex';
  if (s.startsWith('dir:')) return 'directive';
  if (s.startsWith('kirokurei:')) return 'kirokurei';
  if (s.startsWith('senrei:')) return 'senrei';
  if (s.startsWith('hanrei:')) return 'hanrei';
  return 'law';
}

function renderReiRowHtml(row) {
  return `
    <div class="rei-grid">
      <div class="rei-box">
        <p class="rei-box-label">登記の目的</p>
        <p class="pre-text">${escapeHtml(row.touki || '—')}</p>
      </div>
      <div class="rei-box">
        <p class="rei-box-label">申請情報</p>
        <p class="pre-text">${escapeHtml(row.shinsei || '—')}</p>
      </div>
      <div class="rei-box">
        <p class="rei-box-label">添付情報</p>
        <p class="pre-text">${escapeHtml(row.tenpu || '—')}</p>
      </div>
    </div>
  `;
}

function renderAnnexRawHtml(annexObj) {
  const raw = annexObj?.raw;
  if (!raw || !raw.rows) {
    return '<p class="muted">（別表データなし）</p>';
  }
  const rows = Object.entries(raw.rows);
  if (rows.length === 0) return '<p class="muted">（表データなし）</p>';

  const cols = Array.isArray(raw.columns) && raw.columns.length ? raw.columns : ['第一欄', '第二欄'];
  const headings = Array.isArray(raw.section_headings) && raw.section_headings.length
    ? `<p class="small muted">区分：${escapeHtml(raw.section_headings.join(' ／ '))}</p>`
    : '';

  const trs = rows.map(([key, cell]) => {
    const col1 = cell?.['事項']?.text || key;
    const parts = [];
    for (const [ck, cv] of Object.entries(cell || {})) {
      if (ck === '事項') continue;
      if (cv && typeof cv === 'object') {
        if (cv.text) parts.push(cv.text);
        else if (Array.isArray(cv.lines)) parts.push(cv.lines.join('\n'));
      }
    }
    const col2 = parts.join('\n');
    return `
      <tr>
        <th scope="row" style="white-space:normal;min-width:140px;">${escapeHtml(col1)}</th>
        <td><span class="pre-text">${escapeHtml(col2)}</span></td>
      </tr>
    `;
  }).join('');

  return `
    ${headings}
    <div class="table-scroll">
      <table class="data-table">
        <thead>
          <tr>
            <th>${escapeHtml(cols[0] || '第一欄')}</th>
            <th>${escapeHtml(cols[1] || '第二欄')}</th>
          </tr>
        </thead>
        <tbody>${trs}</tbody>
      </table>
    </div>
  `;
}

/** 文のうち parts に当たる所（頭から順に 1 回ずつ）へ下線を引く。登記記録の下線は、抹消された記録のしるし */
function underlineParts(text, parts) {
  let rest = String(text ?? '');
  let html = '';
  for (const part of parts) {
    const at = rest.indexOf(part);
    if (at < 0) continue;
    html += `${escapeHtml(rest.slice(0, at))}<u>${escapeHtml(part)}</u>`;
    rest = rest.slice(at + part.length);
  }
  return html + escapeHtml(rest);
}

const underlineAll = (text) => String(text ?? '').split('\n').map((l) => (l ? `<u>${escapeHtml(l)}</u>` : '')).join('\n');

/** 表の 1 マス。データの「下線」はマスの名前、「下線部分」はその中の語、「下線注」は何行目かの説明 */
function kirokureiCell(row, col) {
  const text = row?.[col] ?? '';
  const cols = Array.isArray(row?.['下線']) ? row['下線'] : [];
  if (!cols.includes(col)) return escapeHtml(text);
  const parts = Array.isArray(row['下線部分']) ? row['下線部分'].filter((p) => String(text).includes(p)) : [];
  if (parts.length) return underlineParts(text, parts);
  const m = /((?:\d・)*\d)行目/.exec(row['下線注'] || '');
  if (m && col === cols[cols.length - 1]) {
    const nos = m[1].split('・').map(Number);
    return String(text).split('\n').map((l, i) => (nos.includes(i + 1) ? `<u>${escapeHtml(l)}</u>` : escapeHtml(l))).join('\n');
  }
  return underlineAll(text);
}

/** 表の上の欄（所在・家屋番号など）と下の欄（所有者）の値を [{ v, c }]（値と原因の欄の HTML）でそろえる。下線の持ち方が何通りかある */
function kirokureiField(obj, k) {
  const v = obj?.[k];
  if (v === undefined || v === null) return [];
  if (Array.isArray(v)) {
    return v.map((x) => ({ v: x['下線'] ? underlineAll(x['値']) : escapeHtml(x['値']), c: escapeHtml(x['原因欄'] ?? x['原因'] ?? '') }));
  }
  const whole = Array.isArray(obj['下線']) ? obj['下線'] : [];
  const mark = obj[`${k}の下線`];
  const quoted = typeof mark === 'string' ? (mark.match(/「([^」]+)」だけ/) || [])[1] : '';
  const parts = obj[`${k}下線部分`] || (quoted ? [quoted] : []);
  const html = parts.length ? underlineParts(v, parts) : mark || whole.includes(k) ? underlineAll(v) : escapeHtml(v);
  return [{ v: html, c: escapeHtml(obj[`${k}の原因欄`] ?? '') }];
}

// 登記記録の見た目。欄の並びと幅（%）は、平28.6.8民二386号の別添の様式に合わせる
const TK = {
  土地の表示: { head: [38.5, 6, 20.3, 10.7, 24.5], label: 9.4, cols: [14, 12.3, 38.5, 35.2] },
  主である建物の表示: { head: [38.5, 6, 20.3, 10.7, 24.5], label: 10.7, cols: [10.7, 22.5, 31.6, 35.2] },
  附属建物の表示: { cols: [7.4, 9, 16.8, 31.6, 35.2] },
  一棟の建物の表示: { head: [42.3, 6, 16.5, 10.7, 24.5], label: 10.7, cols: [24.4, 40.4, 35.2] },
  敷地権の目的である土地の表示: { cols: [12.6, 26, 9, 24.4, 28] },
  専有部分の建物の表示: { head: [64.8, 10.7, 24.5], label: 10.7, cols: [10.7, 22.5, 31.6, 35.2] },
  敷地権の表示: { cols: [12.6, 17.2, 35, 35.2] },
  権利部: { cols: [10.7, 29.4, 20.9, 39] },
  共同担保目録: { cols: [10.7, 40.2, 10.7, 38.4] },
  信託目録: { cols: [26.3, 20.9, 52.8] },
};
// 前の表に続けて 1 つの枠にする表
const TK_JOIN = /（(附属建物|敷地権の目的である土地|敷地権)の表示）/;

/** 「余白」は登記記録では枠つきの印字 */
const tkText = (html) => html.replace(/(^|\n)(<u>)?余白(<\/u>)?(?=\n|$)/g, (_, nl, a = '', b = '') => `${nl}${a}<span class="tk-yohaku">余白</span>${b}`);

/** 罫線で区切った 1 行。cells は [幅%, HTML, 見出しか] */
const tkRow = (cells) => `<div class="tk-row" style="grid-template-columns:${cells.map((c) => `${c[0]}fr`).join(' ')}">${cells.map(([, html, head]) => `<div class="${head ? 'tk-k' : 'tk-v'}">${tkText(html)}</div>`).join('')}</div>`;

/** 面積のマス。整数と小数の間に点線を引き、階ごとに桁をそろえる */
function tkArea(html) {
  return html.split('\n').map((line) => {
    const m = /^(<u>)?(?:(.*?)　)?(\d+)(?:\.(\d+))?(<\/u>)?$/.exec(line);
    if (!m) return `<span class="tk-m-text">${tkText(line)}</span>`;
    const u = (t) => (t && m[1] ? `<u>${t}</u>` : t || '');
    return `<span class="tk-m"><span class="tk-m-kai">${u(m[2])}</span><span class="tk-m-int">${u(m[3])}</span><span class="tk-m-dec">${u(m[4])}</span></span>`;
  }).join('');
}

function tkTable(tbl) {
  const ku = String(tbl['区'] || tbl['名'] || '登記記録');
  const [, main, paren = ''] = /^([^（]+)(（.*）)?$/.exec(ku) || [null, ku, ''];
  const conf = TK[paren.slice(1, -1)] || TK[main] || {};
  const up = tbl['上段'] || {};
  const down = tbl['下段'] || {};
  const done = new Set();
  const val = (obj, k) => { done.add(k); return kirokureiField(obj, k).map((x) => x.v).join('\n'); };
  const pair = (k) => (k in up ? [[k, 1], [val(up, k)]] : [['', 0], ['']]);
  const title = `<span class="tk-title">${escapeHtml(main)}</span>${escapeHtml(paren)}`;
  const out = [];

  // 見出しの行
  if (up['専有部分の家屋番号'] !== undefined) out.push(tkRow([[17.8, '専有部分の家屋番号', 1], [82.2, val(up, '専有部分の家屋番号')]]));
  if (conf.head) {
    const keys = conf.head.length === 3 ? ['不動産番号'] : main && paren.includes('一棟') ? ['調製', '所在図番号'] : ['調製', '不動産番号'];
    const cells = keys.flatMap((k) => pair(k));
    out.push(tkRow([[conf.head[0], title, 1], ...cells.map(([html, head], i) => [conf.head[i + 1], html, head])]));
  } else if (up['調整'] !== undefined) {
    out.push(tkRow([[72, title, 1], [6.8, '調整', 1], [21.2, val(up, '調整')]]));
  } else {
    out.push(tkRow([[100, title, 1]]));
  }
  if (up['記号及び番号'] !== undefined) out.push(tkRow([[15.6, '記号及び番号', 1], [57, val(up, '記号及び番号')], [6, '調製', 1], [21.4, val(up, '調製')]]));
  if (up['地図番号'] !== undefined) out.push(tkRow([[9.4, '地図番号', 1], [21.9, val(up, '地図番号')], [9.4, '筆界特定', 1], [59.3, val(up, '筆界特定')]]));
  if (up['所在図番号'] !== undefined && !done.has('所在図番号')) out.push(tkRow([[10.7, '所在図番号', 1], [89.3, val(up, '所在図番号')]]));

  // 所在・家屋番号・建物の名称（変更があると 2 段になり、右に原因の欄が付く）
  const label = conf.label || 10.7;
  for (const k of ['所在', '家屋番号', '建物の名称']) {
    const items = kirokureiField(up, k);
    done.add(k).add(`${k}の原因欄`);
    if (!items.length) continue;
    out.push(`<div class="tk-row" style="grid-template-columns:${label}fr ${64.8 - label}fr 35.2fr"><div class="tk-k" style="grid-row:span ${items.length}">${k}</div>${items.map((x) => `<div class="tk-v">${tkText(x.v)}</div><div class="tk-v">${tkText(x.c)}</div>`).join('')}</div>`);
  }
  // 上に当てはまらない欄（事項一部省略など）も落とさずに出す
  const rest = (obj) => Object.keys(obj).filter((k) => !done.has(k) && k !== '所有者' && k !== '下線' && !/の下線$|下線部分$/.test(k)).forEach((k) => {
    const free = k === '注記' || k === '省略';
    out.push(tkRow(free ? [[100, val(obj, k)]] : [[label, escapeHtml(k), 1], [100 - label, val(obj, k)]]));
  });
  rest(up);

  const cols = Array.isArray(tbl['列']) ? tbl['列'] : [];
  const rows = Array.isArray(tbl['行']) ? tbl['行'] : [];
  if (cols.length && rows.length) {
    const w = conf.cols && conf.cols.length === cols.length ? conf.cols : cols.map(() => 100 / cols.length);
    const isArea = (c) => c.includes('㎡');
    out.push(`<table class="tk-table"><colgroup>${w.map((x) => `<col style="width:${x}%">`).join('')}</colgroup>
      <thead><tr>${cols.map((c) => `<th>${isArea(c) ? `<span class="tk-m2">${escapeHtml(c.replace('㎡', ''))}<span>㎡</span></span>` : escapeHtml(c)}</th>`).join('')}</tr></thead>
      <tbody>${rows.map((r) => `<tr>${cols.map((c) => {
        const html = kirokureiCell(r, c);
        // 付記の登記と、同じ順位番号で続く登記は、順位番号の欄に横の線が入らない
        const go = c === '順位番号' && main === '権利部' && (!String(r[c] || '').trim() || String(r[c]).includes('付記'));
        const cls = isArea(c) ? 'tk-area' : go ? 'tk-go' : c === '③敷地権の割合' ? 'tk-right' : '';
        return `<td${cls ? ` class="${cls}"` : ''}>${isArea(c) ? tkArea(html) : tkText(html)}</td>`;
      }).join('')}</tr>`).join('')}</tbody></table>`);
  }
  rest(down);
  if (down['所有者'] !== undefined) out.push(tkRow([[10.7, '所有者', 1], [89.3, val(down, '所有者')]]));
  return out.join('');
}

/** 登記記録の表をまとめて 1 枚にする。名が変わる所と、つながらない表の間で枠を分ける */
function tkSheetHtml(tables) {
  const boxes = [];
  for (const tbl of tables) {
    const name = tbl['名'] && tbl['名'] !== tbl['区'] ? tbl['名'] : '';
    const last = boxes[boxes.length - 1];
    if (last && last.name === name && TK_JOIN.test(tbl['区'] || '')) last.html += tkTable(tbl);
    else boxes.push({ name, label: name && (!last || last.name !== name) ? name : '', html: tkTable(tbl) });
  }
  const sheet = boxes.map((b) => `${b.label ? `<p class="tk-name">（${escapeHtml(b.label)}）</p>` : ''}<div class="tk-box">${b.html}</div>`).join('');
  return `<div class="tk-scroll" tabindex="0" role="region" aria-label="登記記録の例"><div class="tk-sheet">${sheet}</div></div>`;
}

const TK_KENRI = ['順位番号', '登記の目的', '受付年月日・受付番号', '権利者その他の事項'];

/** 「順位番号 2／登記の目的 …」の 1 行を、表の 1 行に直す。欄の中の改行も様式どおりに戻す */
function tkRowFromText(line) {
  const row = {};
  for (const part of line.split('／')) {
    const at = part.indexOf(' ');
    row[part.slice(0, at)] = part.slice(at + 1)
      .replace(/^(原因|所有者) /, '$1\u3000').replace(/ (原因|所有者) /g, '\n$1\u3000')
      .replace(/ (甲某)/g, '\n\u3000$1').replace(/ (第|順位|令和)/g, '\n$1');
  }
  return row;
}

function renderKirokureiHtml(record) {
  const parts = [];
  const tables = Array.isArray(record.tables) ? record.tables : [];
  if (tables.length) {
    const sheet = tkSheetHtml(tables);
    if (sheet.includes('<u>')) parts.push('<p class="muted small">下線は、抹消された記録のしるしです。</p>');
    parts.push('<p class="muted small tk-hint">表は横に動かせます。</p>');
    parts.push(sheet);
  }

  const notes = Array.isArray(record.note) ? record.note : [];
  if (notes.length) {
    parts.push(`
      <div class="detail-section">
        <h3 class="detail-section-title">注記</h3>
        <ul class="policy-list">
          ${notes.map((n) => `<li>${escapeHtml(typeof n === 'string' ? n : JSON.stringify(n))}</li>`).join('')}
        </ul>
      </div>
    `);
  }

  return parts.join('') || '<p class="muted">（記録例データなし）</p>';
}

// 関係する資料。種類ごとにたたみ、見出しで中身が分かるように 1 件 1 行で並べる
function renderRelated(type, related, tested) {
  const isRule = type === 'law' || type === 'junsoku';
  const idOf = (e) => (typeof e === 'string' ? e : e?.id || e?.ref || '');
  const senrei = (related.senrei || []).map(idOf).filter(Boolean);
  const byNew = (a, b) => senreiDate(b.split(':')[1]).n - senreiDate(a.split(':')[1]).n;
  const groups = [
    [isRule ? 'この条文が引いている条文・別表' : '条文', related.refs_to],
    [isRule ? 'この条文を引いている条文・別表' : 'これを引いている条文', related.referenced_by],
    ['通達', related.directives],
    ['先例', senrei.filter((x) => !isShitsugi(x)).sort(byNew)],
    ['登記研究', senrei.filter(isShitsugi)],
    ['登記記録例', related.kirokurei],
    ['判例', related.hanrei],
  ].map(([label, list]) => [label, (list || []).map(idOf).filter(Boolean)]).filter(([, ids]) => ids.length);

  const count = groups.reduce((n, [, ids]) => n + ids.length, 0);
  const html = groups.map(([label, ids]) => `
    <details class="fold rel"${ids.length <= 3 ? ' open' : ''}>
      <summary class="group-head"><span>${label}</span><span class="row-meta">${ids.length}件</span></summary>
      ${ids.map((id) => {
        const d = describe(id);
        return `
          <button type="button" class="row" data-open-id="${escapeAttr(id)}">
            <span class="row-main"><span class="row-name">${escapeHtml(d.name)}${d.cap ? `<span class="row-cap">（${escapeHtml(d.cap)}）</span>` : ''}</span>${d.sub ? `<span class="row-note">${escapeHtml(d.sub)}</span>` : ''}</span>
          </button>`;
      }).join('')}
    </details>`).join('');

  const exam = tested.length ? `
    <details class="fold rel">
      <summary class="group-head"><span>使われた過去問</span><span class="row-meta">${tested.length}肢</span></summary>
      <div class="exam-tags">
        ${tested.map((code) => `<a class="exam-tag" href="https://cholabo.jp/quiz.html?start=${encodeURIComponent(code)}" target="_blank" rel="noopener">${escapeHtml(code)}</a>`).join('')}
      </div>
    </details>` : '';

  return {
    count,
    html: count || exam ? `<section id="related" class="related"><h3 class="part-head">関係する資料</h3>${html}${exam}</section>` : '',
  };
}

/** 「関係する資料 ○件 ↓」を押したとき。もう画面に見えていて動かないことがあるので、一覧を開いて見出しに色を付ける */
function showRelated() {
  const box = $('related');
  if (!box) return;
  const folds = [...box.querySelectorAll('details.rel')];
  if (folds.length && !folds.some((f) => f.open)) folds[0].open = true;
  if (isNarrow()) box.scrollIntoView({ behavior: 'smooth', block: 'start' });
  else { // 広い画面では本文の枠だけを動かす（左の一覧は動かさない）
    const pane = els.detail.parentElement;
    pane.scrollTo({ top: pane.scrollTop + box.getBoundingClientRect().top - pane.getBoundingClientRect().top - 8, behavior: 'smooth' });
  }
  const head = box.querySelector('.part-head');
  head.classList.remove('is-shown');
  void head.offsetWidth; // 続けて押したときも、もう一度色を付ける
  head.classList.add('is-shown');
}

// ===== 早見表 =====
async function showSubtab(subtab) {
  state.activeSubtab = subtab;
  for (const btn of els.subtabBtns) {
    const on = btn.dataset.subtab === subtab;
    btn.classList.toggle('active', on);
    if (on && isNarrow()) btn.scrollIntoView({ block: 'nearest', inline: 'center' });
  }
  await renderSubtab(subtab);
}

async function renderSubtab(subtab) {
  if (!state.manifest) return;
  if (subtab === 'chimoku') {
    await renderChimokuTab();
  } else if (subtab === 'building') {
    await renderBuildingTab();
  } else if (subtab === 'tolerance') {
    await renderToleranceTab();
  } else if (subtab === 'attachments') {
    await renderAttachmentsTab();
  } else if (subtab === 'converter') {
    renderConverterTab();
  }
}

function renderRefArticleCard(label, id, article) {
  if (!article) {
    return `<div class="card card-pad ref-article-card"><p class="muted small">${escapeHtml(label)}（データが見つかりません）</p></div>`;
  }
  return `
    <article class="card card-pad ref-article-card">
      <div class="ref-article-head">
        <h3 class="ref-article-title">${escapeHtml(label)} ${escapeHtml(article.caption || '')}</h3>
        <button type="button" class="btn-secondary" data-open-id="${escapeAttr(id)}">関係する資料</button>
      </div>
      <div class="detail-body">${renderArticleTextHtml(article.text)}</div>
    </article>
  `;
}

async function renderChimokuTab() {
  els.subtabContent.innerHTML = '<div class="card card-pad muted small">地目関連条文を読み込んでいます…</div>';
  try {
    const [kisoku, junsoku] = await Promise.all([
      loader.loadShard('law_futoki_kisoku'),
      loader.loadShard('junsoku'),
    ]);
    const k99 = resolveItemFromShard(kisoku, 'futoki_kisoku:99');
    const j68 = resolveItemFromShard(junsoku, 'junsoku:68');
    const j69 = resolveItemFromShard(junsoku, 'junsoku:69');

    // 不登規99条本文から地目一覧を動的抽出（ハードコードなし）
    let pillsHtml = '';
    if (k99?.text) {
      const m = k99.text.match(/により、([^、]+(?:、[^、]+)+?)及び([^、]+?)に区分/);
      if (m) {
        const list = [...m[1].split('、'), m[2]].map((s) => s.trim()).filter(Boolean);
        if (list.length >= 20) {
          pillsHtml = `
            <div class="card card-pad ref-article-card">
              <h3 class="ref-article-title" style="margin:0 0 6px;">地目${list.length}種（不動産登記規則第99条）</h3>
              <div class="chimoku-chips">
                ${list.map((name, i) => `<span class="chimoku-pill">${i + 1}. ${escapeHtml(name)}</span>`).join('')}
              </div>
            </div>
          `;
        }
      }
    }

    els.subtabContent.innerHTML = `
      ${pillsHtml}
      ${renderRefArticleCard('不動産登記規則 第99条', 'futoki_kisoku:99', k99)}
      ${renderRefArticleCard('不動産登記事務取扱手続準則 第68条', 'junsoku:68', j68)}
      ${renderRefArticleCard('不動産登記事務取扱手続準則 第69条', 'junsoku:69', j69)}
    `;
  } catch (err) {
    els.subtabContent.innerHTML = `<div class="notice-box">${escapeHtml(err.message)}</div>`;
  }
}

async function renderBuildingTab() {
  els.subtabContent.innerHTML = '<div class="card card-pad muted small">建物関連条文を読み込んでいます…</div>';
  try {
    const [kisoku, junsoku] = await Promise.all([
      loader.loadShard('law_futoki_kisoku'),
      loader.loadShard('junsoku'),
    ]);
    const items = [
      ['不動産登記規則 第113条', 'futoki_kisoku:113', resolveItemFromShard(kisoku, 'futoki_kisoku:113')],
      ['不動産登記事務取扱手続準則 第80条', 'junsoku:80', resolveItemFromShard(junsoku, 'junsoku:80')],
      ['不動産登記規則 第114条', 'futoki_kisoku:114', resolveItemFromShard(kisoku, 'futoki_kisoku:114')],
      ['不動産登記事務取扱手続準則 第81条', 'junsoku:81', resolveItemFromShard(junsoku, 'junsoku:81')],
      ['不動産登記規則 第115条', 'futoki_kisoku:115', resolveItemFromShard(kisoku, 'futoki_kisoku:115')],
      ['不動産登記事務取扱手続準則 第82条', 'junsoku:82', resolveItemFromShard(junsoku, 'junsoku:82')],
    ];

    els.subtabContent.innerHTML = items.map(([label, id, art]) => renderRefArticleCard(label, id, art)).join('');
  } catch (err) {
    els.subtabContent.innerHTML = `<div class="notice-box">${escapeHtml(err.message)}</div>`;
  }
}

async function renderToleranceTab() {
  els.subtabContent.innerHTML = '<div class="card card-pad muted small">地図・誤差限度・別表データを読み込んでいます…</div>';
  try {
    const [kisoku, annexes] = await Promise.all([
      loader.loadShard('law_futoki_kisoku'),
      loader.loadShard('annexes'),
    ]);
    const k10 = resolveItemFromShard(kisoku, 'futoki_kisoku:10');
    const a1 = resolveItemFromShard(annexes, 'annex:kisoku_1');
    const a2 = resolveItemFromShard(annexes, 'annex:kisoku_2');
    const a3 = resolveItemFromShard(annexes, 'annex:kisoku_3');
    const k76 = resolveItemFromShard(kisoku, 'futoki_kisoku:76');
    const k77 = resolveItemFromShard(kisoku, 'futoki_kisoku:77');
    const k82 = resolveItemFromShard(kisoku, 'futoki_kisoku:82');
    const k83 = resolveItemFromShard(kisoku, 'futoki_kisoku:83');

    const annexCard = (id, annexObj) => {
      if (!annexObj) return '';
      return `
        <article class="card card-pad ref-article-card">
          <div class="ref-article-head">
            <h3 class="ref-article-title">${escapeHtml(annexObj.law_name)} ${escapeHtml(annexObj.annex)}</h3>
            <button type="button" class="btn-secondary" data-open-id="${escapeAttr(id)}">関係する資料</button>
          </div>
          ${renderAnnexRawHtml(annexObj)}
        </article>
      `;
    };

    els.subtabContent.innerHTML = `
      ${renderRefArticleCard('不動産登記規則 第10条', 'futoki_kisoku:10', k10)}
      ${annexCard('annex:kisoku_1', a1)}
      ${annexCard('annex:kisoku_2', a2)}
      ${annexCard('annex:kisoku_3', a3)}
      <div class="card card-pad ref-article-card">
        <h3 class="ref-article-title" style="margin:0 0 10px;">主要図面の内容（不動産登記規則）</h3>
        ${[
          ['不動産登記規則 第76条（土地所在図の内容）', 'futoki_kisoku:76', k76],
          ['不動産登記規則 第77条（地積測量図の内容）', 'futoki_kisoku:77', k77],
          ['不動産登記規則 第82条（建物図面の内容）', 'futoki_kisoku:82', k82],
          ['不動産登記規則 第83条（各階平面図の内容）', 'futoki_kisoku:83', k83],
        ].map(([label, id, art]) => art ? `
          <details class="fulltext" style="margin-bottom:8px;">
            <summary>${escapeHtml(label)}</summary>
            <div style="margin-top:8px;">
              <div class="detail-body">${renderArticleTextHtml(art.text)}</div>
              <button type="button" class="btn-secondary" style="margin-top:8px;" data-open-id="${escapeAttr(id)}">関係する資料</button>
            </div>
          </details>
        ` : '').join('')}
      </div>
    `;
  } catch (err) {
    els.subtabContent.innerHTML = `<div class="notice-box">${escapeHtml(err.message)}</div>`;
  }
}

function classifyAttachmentCategory(row) {
  const t = String(row.touki || '');
  if (t.includes('表題部所有者')) return 'owner';
  if (t.includes('区分') || t.includes('敷地権') || t.includes('共用部分') || t.includes('一棟')) return 'kubun';
  if (t.includes('嘱託') || t.includes('官庁') || t.includes('公署') || t.includes('河川管理者') || t.includes('収用')) return 'agency';
  if (t.includes('所有権') || t.includes('抵当権') || t.includes('地上権') || t.includes('地役権') || t.includes('仮登記') || t.includes('信託') || t.includes('賃借権') || t.includes('先取特権') || t.includes('質権') || t.includes('処分の制限') || t.includes('処分禁止')) return 'right';
  if (t.includes('建物') || t.includes('合体') || t.includes('合併')) return 'building';
  if (t.includes('土地') || t.includes('地目') || t.includes('地積') || t.includes('分筆') || t.includes('合筆')) return 'land';
  return 'right';
}

async function renderAttachmentsTab() {
  els.subtabContent.innerHTML = '<div class="card card-pad muted small">不登令別表データを読み込んでいます…</div>';
  try {
    const annexes = await loader.loadShard('annexes');
    const cats = [
      ['all', 'すべて'],
      ['land', '土地'],
      ['building', '建物'],
      ['kubun', '区分'],
      ['owner', '表題部所有者'],
      ['right', '権利'],
      ['agency', '官公署'],
    ];

    els.subtabContent.innerHTML = `
      <div class="card card-pad">
        <h3 style="margin:0 0 6px;font-size:1.05rem;">添付情報を登記の種類から探す</h3>
        <p class="muted small" style="margin:0 0 12px;">不動産登記令の別表です。登記の目的や添付情報の言葉でしぼり込めます。</p>
        <div>
          <label for="attSearchInput" class="sr-only">不登令別表を検索</label>
          <input
            type="search"
            id="attSearchInput"
            class="list-filter"
            value="${escapeAttr(state.attachmentQuery)}"
            placeholder="例：分筆、合筆、地目、建物表題、滅失、敷地権、承諾"
          >
        </div>
        <div class="chips-row" id="attCategoryChips">
          ${cats.map(([k, label]) => `
            <button type="button" class="chip${state.attachmentCategory === k ? ' active' : ''}" data-att-cat="${escapeAttr(k)}">${escapeHtml(label)}</button>
          `).join('')}
        </div>
        <div id="attCount" class="small muted" style="margin-top:10px;"></div>
        <div id="attList" class="checker-list"></div>
      </div>
    `;

    const attInput = document.getElementById('attSearchInput');
    const attCats = document.getElementById('attCategoryChips');
    const updateList = () => {
      const checked = checkAttachments(annexes, state.attachmentQuery);
      const items = (checked?.items || []).filter((it) => {
        if (state.attachmentCategory === 'all') return true;
        return classifyAttachmentCategory(it) === state.attachmentCategory;
      });
      document.getElementById('attCount').textContent = `該当：${items.length}件（全${checked?.total ?? items.length}件中）`;
      const listEl = document.getElementById('attList');
      if (!items.length) {
        listEl.innerHTML = '<p class="muted small" style="text-align:center;padding:16px 0;">該当する項目がありません。</p>';
        return;
      }
      listEl.innerHTML = items.map((it) => `
        <article class="checker-item">
          <div class="checker-item-head">
            <h4 class="checker-item-title">
              <span class="type-badge type-annex" style="margin-right:6px;">${escapeHtml(it.item || '')}</span>
              ${escapeHtml(it.touki || '')}
            </h4>
            <button type="button" class="btn-secondary" data-open-id="${escapeAttr(it.id)}">関係する資料</button>
          </div>
          <div class="rei-grid">
            <div class="rei-box">
              <p class="rei-box-label">申請情報</p>
              <p class="pre-text small">${escapeHtml(it.shinsei || '—')}</p>
            </div>
            <div class="rei-box">
              <p class="rei-box-label">添付情報</p>
              <p class="pre-text small">${escapeHtml(it.tenpu || '—')}</p>
            </div>
          </div>
        </article>
      `).join('');
    };

    attInput.addEventListener('input', () => {
      state.attachmentQuery = attInput.value;
      updateList();
    });
    attCats.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-att-cat]');
      if (!btn) return;
      state.attachmentCategory = btn.dataset.attCat;
      for (const b of attCats.querySelectorAll('.chip')) {
        b.classList.toggle('active', b.dataset.attCat === state.attachmentCategory);
      }
      updateList();
    });

    updateList();
  } catch (err) {
    els.subtabContent.innerHTML = `<div class="notice-box">${escapeHtml(err.message)}</div>`;
  }
}

function renderConverterTab() {
  els.subtabContent.innerHTML = `
    <div class="calc-grid">
      <section class="card card-pad">
        <h3 class="calc-title">面積換算（㎡ ⇔ 坪・反・畝・歩）</h3>
        <p class="muted small" style="margin:0 0 10px;">尺貫法定義：1歩 ＝ 1坪 ＝ 400/121 ㎡（約3.305785㎡）、1畝 ＝ 30歩、1反 ＝ 300歩</p>
        <div class="calc-fields">
          <div class="field-group">
            <label for="areaSqm">平方メートル（㎡）</label>
            <input type="number" step="any" id="areaSqm" placeholder="例：100">
          </div>
          <div class="field-group">
            <label for="areaTsubo">坪（歩）</label>
            <input type="number" step="any" id="areaTsubo" placeholder="例：30.25">
          </div>
          <div class="field-group">
            <label for="areaSe">畝</label>
            <input type="number" step="any" id="areaSe" placeholder="例：1">
          </div>
          <div class="field-group">
            <label for="areaTan">反</label>
            <input type="number" step="any" id="areaTan" placeholder="例：0.1">
          </div>
        </div>
      </section>

      <section class="card card-pad">
        <h3 class="calc-title">長さ換算（m ⇔ 間・尺・寸）</h3>
        <p class="muted small" style="margin:0 0 10px;">尺貫法定義：1尺 ＝ 10/33 m（約0.303030m）、1間 ＝ 6尺、1寸 ＝ 0.1尺</p>
        <div class="calc-fields">
          <div class="field-group">
            <label for="lenM">メートル（m）</label>
            <input type="number" step="any" id="lenM" placeholder="例：1.818">
          </div>
          <div class="field-group">
            <label for="lenKen">間</label>
            <input type="number" step="any" id="lenKen" placeholder="例：1">
          </div>
          <div class="field-group">
            <label for="lenShaku">尺</label>
            <input type="number" step="any" id="lenShaku" placeholder="例：6">
          </div>
          <div class="field-group">
            <label for="lenSun">寸</label>
            <input type="number" step="any" id="lenSun" placeholder="例：60">
          </div>
        </div>
      </section>

      <section class="card card-pad calc-card-wide">
        <h3 class="calc-title">角度換算（度・分・秒 ⇔ 十進度）</h3>
        <div class="dms-grid">
          <div class="dms-inputs">
            <div class="field-group">
              <label for="angDeg">度（°）</label>
              <input type="number" step="1" id="angDeg" placeholder="35">
            </div>
            <div class="field-group">
              <label for="angMin">分（′）</label>
              <input type="number" step="1" id="angMin" placeholder="40">
            </div>
            <div class="field-group">
              <label for="angSec">秒（″）</label>
              <input type="number" step="any" id="angSec" placeholder="53.4">
            </div>
          </div>
          <div class="dms-arrow" aria-hidden="true">⇔</div>
          <div class="field-group">
            <label for="angDec">十進度（°）</label>
            <input type="number" step="any" id="angDec" placeholder="例：35.6815">
          </div>
        </div>
      </section>
    </div>
  `;

  // 換算係数（厳密値）
  const TSUBO_TO_SQM = 400 / 121;
  const SHAKU_TO_M = 10 / 33;
  const fmt = (n, digits = 6) => (Number.isFinite(n) ? String(Number(n.toFixed(digits))) : '');

  // 面積
  const areaSqm = document.getElementById('areaSqm');
  const areaTsubo = document.getElementById('areaTsubo');
  const areaSe = document.getElementById('areaSe');
  const areaTan = document.getElementById('areaTan');
  const setAreaFromSqm = (sqm, source) => {
    if (!Number.isFinite(sqm)) {
      if (source !== areaSqm) areaSqm.value = '';
      if (source !== areaTsubo) areaTsubo.value = '';
      if (source !== areaSe) areaSe.value = '';
      if (source !== areaTan) areaTan.value = '';
      return;
    }
    const tsubo = sqm / TSUBO_TO_SQM;
    if (source !== areaSqm) areaSqm.value = fmt(sqm, 4);
    if (source !== areaTsubo) areaTsubo.value = fmt(tsubo, 4);
    if (source !== areaSe) areaSe.value = fmt(tsubo / 30, 5);
    if (source !== areaTan) areaTan.value = fmt(tsubo / 300, 6);
  };
  areaSqm.addEventListener('input', () => setAreaFromSqm(areaSqm.value === '' ? NaN : Number(areaSqm.value), areaSqm));
  areaTsubo.addEventListener('input', () => setAreaFromSqm(areaTsubo.value === '' ? NaN : Number(areaTsubo.value) * TSUBO_TO_SQM, areaTsubo));
  areaSe.addEventListener('input', () => setAreaFromSqm(areaSe.value === '' ? NaN : Number(areaSe.value) * 30 * TSUBO_TO_SQM, areaSe));
  areaTan.addEventListener('input', () => setAreaFromSqm(areaTan.value === '' ? NaN : Number(areaTan.value) * 300 * TSUBO_TO_SQM, areaTan));

  // 長さ
  const lenM = document.getElementById('lenM');
  const lenKen = document.getElementById('lenKen');
  const lenShaku = document.getElementById('lenShaku');
  const lenSun = document.getElementById('lenSun');
  const setLenFromM = (m, source) => {
    if (!Number.isFinite(m)) {
      if (source !== lenM) lenM.value = '';
      if (source !== lenKen) lenKen.value = '';
      if (source !== lenShaku) lenShaku.value = '';
      if (source !== lenSun) lenSun.value = '';
      return;
    }
    const shaku = m / SHAKU_TO_M;
    if (source !== lenM) lenM.value = fmt(m, 4);
    if (source !== lenKen) lenKen.value = fmt(shaku / 6, 4);
    if (source !== lenShaku) lenShaku.value = fmt(shaku, 4);
    if (source !== lenSun) lenSun.value = fmt(shaku * 10, 3);
  };
  lenM.addEventListener('input', () => setLenFromM(lenM.value === '' ? NaN : Number(lenM.value), lenM));
  lenKen.addEventListener('input', () => setLenFromM(lenKen.value === '' ? NaN : Number(lenKen.value) * 6 * SHAKU_TO_M, lenKen));
  lenShaku.addEventListener('input', () => setLenFromM(lenShaku.value === '' ? NaN : Number(lenShaku.value) * SHAKU_TO_M, lenShaku));
  lenSun.addEventListener('input', () => setLenFromM(lenSun.value === '' ? NaN : (Number(lenSun.value) / 10) * SHAKU_TO_M, lenSun));

  // 角度
  const angDeg = document.getElementById('angDeg');
  const angMin = document.getElementById('angMin');
  const angSec = document.getElementById('angSec');
  const angDec = document.getElementById('angDec');
  const updateDecFromDms = () => {
    if (angDeg.value === '' && angMin.value === '' && angSec.value === '') {
      angDec.value = '';
      return;
    }
    const d = Number(angDeg.value || 0);
    const mi = Number(angMin.value || 0);
    const s = Number(angSec.value || 0);
    const sign = d < 0 ? -1 : 1;
    const dec = sign * (Math.abs(d) + Math.abs(mi) / 60 + Math.abs(s) / 3600);
    angDec.value = fmt(dec, 7);
  };
  const updateDmsFromDec = () => {
    if (angDec.value === '') {
      angDeg.value = '';
      angMin.value = '';
      angSec.value = '';
      return;
    }
    const val = Number(angDec.value);
    if (!Number.isFinite(val)) return;
    const sign = val < 0 ? -1 : 1;
    const absVal = Math.abs(val);
    let d = Math.floor(absVal);
    const remMin = (absVal - d) * 60;
    let mi = Math.floor(remMin);
    let sec = (remMin - mi) * 60;
    if (Number(sec.toFixed(3)) >= 60) {
      sec = 0;
      mi += 1;
    }
    if (mi >= 60) {
      mi = 0;
      d += 1;
    }
    angDeg.value = String(sign * d);
    angMin.value = String(mi);
    angSec.value = fmt(sec, 3);
  };
  angDeg.addEventListener('input', updateDecFromDms);
  angMin.addEventListener('input', updateDecFromDms);
  angSec.addEventListener('input', updateDecFromDms);
  angDec.addEventListener('input', updateDmsFromDec);
}

// ===== 収録データ =====
function renderMcpTab() {
  if (!state.manifest) return;
  const laws = state.manifest.laws || [];
  const cp = state.manifest.copyright_policy || {};

  const stdioConfig = JSON.stringify({
    mcpServers: {
      'cholabo-roppo-mcp': {
        command: 'node',
        args: ['roppo/mcp/stdio.mjs'],
      },
    },
  }, null, 2);

  const tools = [
    {
      name: 'search_surveyor_law',
      desc: '法令・手続準則・別表・大型通達・先例・判例・登記記録例を似た言葉も含めてまとめて検索します。',
    },
    {
      name: 'get_article_bundle',
      desc: '条文IDまたは「不登法37条」等の自然文参照から、本文と関係する資料をまとめて取得します。',
    },
    {
      name: 'search_senrei',
      desc: '先例・通知に特化して検索します（既定で大型通達・登記記録例も横断対象）。',
    },
    {
      name: 'get_attachment_checklist',
      desc: '不登令別表（78項目）から、登記種類に対応する申請情報・添付情報の一覧を取得します。',
    },
    {
      name: 'get_kakomon',
      desc: '択一の過去問を、条文・先例・言葉・肢番号・年度から探し、問題文・正誤・根拠・解説ページのURLを返します。',
    },
    {
      name: 'list_laws',
      desc: '収録されている法令＋手続準則の目録、改正情報、条文数、著作権方針を取得します。',
    },
  ];

  const lawRows = laws.map((l) => `
    <tr>
      <td><strong>${escapeHtml(l.name)}</strong></td>
      <td>${escapeHtml(CATEGORY_META[l.category] || l.category)}</td>
      <td style="text-align:right;font-variant-numeric:tabular-nums;">${escapeHtml(l.article_count)}</td>
      <td>${escapeHtml(formatRevision(l.revision))}</td>
      <td>一次公的資料（著作権法13条）</td>
    </tr>
  `).join('');

  const c = state.manifest.counts || {};
  const totals = [
    ['法令', `${c.laws ?? 0}本（${(c.law_articles ?? 0).toLocaleString()}条）`],
    ['準則', `${c.junsoku_articles ?? 0}条`],
    ['通達', `${c.directives ?? 0}本`],
    ['先例', `${(c.senrei ?? 0) - (c.shitsugi ?? 0)}件（うち全文つき ${c.senrei_fulltext ?? 0}件）`],
    ['登記研究', `${c.shitsugi ?? 0}件`],
    ['登記記録例', `${c.kirokurei ?? 0}件`],
    ['判例', `${c.hanrei ?? 0}件（うち全文つき ${c.hanrei_fulltext ?? 0}件）`],
  ];

  els.mcpContent.innerHTML = `
    <section class="card card-pad spec-section">
      <h2 class="spec-title">載せている数</h2>
      <dl class="totals">${totals.map(([k, v]) => `<div><dt>${k}</dt><dd>${escapeHtml(v)}</dd></div>`).join('')}</dl>
    </section>
    <section class="card card-pad spec-section">
      <h2 class="spec-title">載せているもの・載せていないもの</h2>
      <p style="margin:0 0 8px;">法令・通達・先例・判決など、著作権法13条で自由に使える公的な文書を中心に載せています。全文を確かめられていない資料は、当方の言葉で書いた要旨だけを載せています。</p>
      <ul class="policy-list">
        ${cp.public_texts ? `<li><strong>公的な文書：</strong>${escapeHtml(cp.public_texts)}</li>` : ''}
        ${cp.circular_policy ? `<li><strong>通達・先例：</strong>${escapeHtml(cp.circular_policy)}</li>` : ''}
        ${cp.hanrei_restricted_policy ? `<li><strong>判例：</strong>${escapeHtml(cp.hanrei_restricted_policy)}</li>` : ''}
      </ul>
      <p class="muted small" style="margin:10px 0 0;">データを組み立てた日：${escapeHtml(String(state.manifest.generated_at || '—').slice(0, 10))}</p>
    </section>

    ${IS_SITE ? '' : `<section class="card card-pad spec-section">
      <h2 class="spec-title">提供MCPツール（6本）</h2>
      <div class="mcp-tools-grid">
        ${tools.map((t) => `
          <div class="mcp-tool-card">
            <p class="mcp-tool-name">${escapeHtml(t.name)}</p>
            <p class="mcp-tool-desc">${escapeHtml(t.desc)}</p>
          </div>
        `).join('')}
      </div>
    </section>

    <section class="card card-pad spec-section">
      <h2 class="spec-title">MCP接続設定（stdio：Claude Desktop / Cursor / Antigravity）</h2>
      <p class="small muted" style="margin:0;">ローカル環境で <code>roppo/mcp/stdio.mjs</code> を起動する設定例です。実環境の絶対パスに合わせて <code>args</code> を調整してください。</p>
      <div class="code-wrap">
        <button type="button" class="copy-btn" data-copy-target="stdioConfigBlock">コピー</button>
        <pre id="stdioConfigBlock" class="code-block">${escapeHtml(stdioConfig)}</pre>
      </div>
      <div style="margin-top:14px;padding-top:12px;border-top:1px solid var(--line);">
        <h3 style="margin:0 0 6px;font-size:0.95rem;">リモートMCP（Cloudflare Workers / Streamable HTTP）</h3>
        <p class="small" style="margin:0;">Cloudflare Workers 上に同一のコア検索ロジック（<code>roppo/core/search.mjs</code>）とシャードJSONを配信する構成で、Streamable HTTP エンドポイント（<code>/mcp</code>）経由でリモートAIクライアントからも接続できます。</p>
      </div>
    </section>`}

    <section class="card card-pad spec-section">
      <h2 class="spec-title">収録法令・準則一覧（全${escapeHtml(laws.length)}本）</h2>
      <div class="table-scroll">
        <table class="data-table">
          <thead>
            <tr>
              <th>法令名</th>
              <th>分類</th>
              <th>条数</th>
              <th>施行日・改正</th>
              <th>区分</th>
            </tr>
          </thead>
          <tbody>${lawRows}</tbody>
        </table>
      </div>
    </section>
  `;
}

// ===== コピー補助 =====
async function copyText(text, btnEl) {
  const original = btnEl ? btnEl.textContent : '';
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
    } else {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    }
    if (btnEl) {
      btnEl.textContent = 'コピーしました';
      setTimeout(() => { btnEl.textContent = original; }, 1600);
    }
  } catch {
    if (btnEl) {
      btnEl.textContent = 'コピー失敗';
      setTimeout(() => { btnEl.textContent = original; }, 1600);
    }
  }
}

// ===== 操作 =====
function closeMenu() {
  els.headerNav.classList.remove('open');
  els.menuBtn.setAttribute('aria-expanded', 'false');
}

function bindEvents() {
  els.brandHomeLink.addEventListener('click', (e) => {
    e.preventDefault();
    go({});
  });
  els.backBtn.addEventListener('click', goBack);
  els.menuBtn.addEventListener('click', () => {
    const open = els.headerNav.classList.toggle('open');
    els.menuBtn.setAttribute('aria-expanded', String(open));
  });

  els.searchForm.addEventListener('submit', (e) => {
    e.preventDefault();
    submitSearch(els.searchInput.value.trim(), { typed: true });
  });
  const typed = () => {
    toggleClearBtn();
    noteTyped(els.searchInput.value.trim());
    clearTimeout(state.searchTimer);
    state.searchTimer = setTimeout(searchAsTyped, 220);
  };
  // 漢字に変換している途中では探さない
  els.searchInput.addEventListener('input', (e) => { if (!e.isComposing) typed(); });
  els.searchInput.addEventListener('compositionend', typed);
  els.searchClearBtn.addEventListener('click', () => {
    clearTimeout(state.searchTimer);
    els.searchInput.value = '';
    toggleClearBtn();
    if (parseHash().q) go({});
    els.searchInput.focus();
  });

  document.addEventListener('click', (e) => {
    const on = (sel) => e.target.closest(sel);
    let b;
    if (!on('#headerNav') && !on('#menuBtn')) closeMenu();
    if ((b = on('[data-view]'))) { go(b.dataset.view === 'search' ? {} : { view: b.dataset.view }); return; }
    if ((b = on('.subtab-btn'))) { go({ view: 'tables', subtab: b.dataset.subtab }, { push: false }); return; }
    if ((b = on('[data-subtab-go]'))) { go({ view: 'tables', subtab: b.dataset.subtabGo }); return; }
    if ((b = on('[data-home]'))) { go({ id: isNarrow() ? '' : parseHash().id }); return; }
    if ((b = on('[data-example]'))) { submitSearch(b.dataset.example); return; }
    if ((b = on('[data-type]'))) { const s = parseHash(); go({ ...s, t: b.dataset.type }, { push: false }); return; }
    if (on('[data-back-q]')) { const s = parseHash(); go({ q: s.q, t: s.t }); return; }
    if ((b = on('[data-list]'))) {
      const id = parseHash().id;
      state.fromId = id;
      go({ law: b.dataset.list, id: isNarrow() ? '' : id });
      return;
    }
    if ((b = on('[data-open-id]'))) {
      const s = parseHash();
      if (s.q && b.closest('#resultRows')) noteOpened(s.q, b.dataset.openId);
      go({ q: s.q, t: s.t, law: s.law, id: b.dataset.openId });
      return;
    }
    if (on('[data-jump-related]')) { showRelated(); return; }
    if ((b = on('[data-zu-big]'))) { toggleZu(b); return; }
    if ((b = on('[data-zu-senga]'))) { toggleSenga(b); return; }
    if ((b = on('[data-copy-target]'))) { const t = $(b.dataset.copyTarget); if (t) copyText(t.textContent, b); return; }
  });

  document.addEventListener('visibilitychange', () => { if (document.hidden && words.typed) settleWord(); });

  // ブラウザの戻る・進む
  window.addEventListener('popstate', () => render({ back: true }));
  // 幅が変わって 1 列と 2 列が入れ替わったときは、覚えている位置の持ち方を合わせ直す
  window.matchMedia('(max-width: 899px)').addEventListener('change', () => { state.scrollKey = null; render(); });
}

// ===== 起動 =====
async function init() {
  history.scrollRestoration = 'manual';
  initTheme();
  bindEvents();
  try {
    await loader.loadManifest();
  } catch (err) {
    els.loadingBanner.classList.add('hidden');
    showError(`データを読み込めませんでした。通信の状態を確かめて、開き直してください。（${err.message}）`);
    return;
  }
  els.loadingBanner.classList.add('hidden');
  render();
  // 目次は先に出しておき、検索に使う大きいデータは裏で読む
  Promise.all([loader.loadIndex(), loader.loadXref()]).catch(() => {});
}

init();
