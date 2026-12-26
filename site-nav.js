// 全サブページの末尾に「ちょらぼの無料教材」回遊ブロックを差し込む共通スクリプト（2026-12-09）。
// 各ページには build/inject_nav.js が <script src="...site-nav.js" defer></script> を自動注入する。
// 今後のリンク追加・文言変更はこの 1 ファイルを直すだけで全サブページに反映される。
(function () {
  if (document.getElementById("cholabo-nav")) return;

  // 読み込み元の相対パス（"", "../", "../../" 等）を取り出し、サイト内リンクに使う
  const curScript = document.currentScript || document.querySelector('script[src*="site-nav.js"]');
  const rawSrc = curScript ? (curScript.getAttribute("src") || "") : "";
  const prefix = rawSrc.replace(/site-nav\.js(?:\?.*)?$/, "");

  const path = (location.pathname || "/").replace(/\/index\.html$/, "/");

  // 現在地のセクションを判定（GA4 計測と「閲覧中」表示に使う）
  function detectSection(p) {
    if (p.startsWith("/mondai/gensen")) return "mondai/gensen/";
    if (p.startsWith("/mondai/")) return "mondai/";
    if (p.startsWith("/shinsei/")) return "shinsei/";
    if (p.startsWith("/keisan/")) return "keisan/";
    if (p.startsWith("/kyokasho/")) return "kyokasho/";
    if (p.startsWith("/note/")) return "note/map.html";
    if (p.startsWith("/jobun/") || p.startsWith("/hanrei/") || p === "/shiryo.html" || p === "/sources.html") return "shiryo.html";
    if (p.startsWith("/roppo/")) return "roppo/";
    if (p.startsWith("/douga/")) return "douga/";
    if (p.startsWith("/blog/")) return "blog/deru-jun/";
    if (p.startsWith("/sokuryo/")) return "sokuryo/";
    if (p === "/tagmode.html" || p === "/yasashii.html") return "tagmode.html";
    if (p.startsWith("/kakomon/") || p.startsWith("/bunya/") || p === "/question-list.html" || p === "/reading.html") return "index.html";
    return "other";
  }

  const current = detectSection(path);

  // 共通ナビの項目（増減・文言変更はここだけ直せば全ページへ反映）
  const ITEMS = [
    { href: "index.html",      key: "index.html",      name: "択一 過去問アプリ",   sub: "2,188肢 ◯✕・復習" },
    { href: "tagmode.html",    key: "tagmode.html",    name: "厳選テーマ別",        sub: "1,104肢・イージー版" },
    { href: "mondai/gensen/",  key: "mondai/gensen/",  name: "印刷用 過去問集",     sub: "393頁 PDF・無料" },
    { href: "mondai/",         key: "mondai/",         name: "過去問ダウンロード",  sub: "22年分 PDF・模範解答" },
    { href: "shinsei/",        key: "shinsei/",        name: "申請書ドリル",        sub: "記述・基本59型＋過去問42" },
    { href: "keisan/",         key: "keisan/",         name: "座標計算",            sub: "記述・電卓入門〜ドリル" },
    { href: "kyokasho/",       key: "kyokasho/",       name: "教科書（仮）",        sub: "民法 総則" },
    { href: "note/map.html",   key: "note/map.html",   name: "出題マップ・ノート",  sub: "問われ方×登記の種類" },
    { href: "roppo/",          key: "roppo/",          name: "調査士六法",          sub: "条文・先例をまとめて検索" },
    { href: "shiryo.html",     key: "shiryo.html",     name: "条文・通達・判例",    sub: "解説の根拠の原文" },
    { href: "douga/",          key: "douga/",          name: "動画",                sub: "座標計算・聞き流し" },
    { href: "blog/deru-jun/",  key: "blog/deru-jun/",  name: "出る順",              sub: "頻出結論ランキング" },
    { href: "sokuryo/",        key: "sokuryo/",        name: "測量士補",            sub: "一問一答・計算165問" }
  ];

  // 各ページ固有の CSS 変数（style.css / keisan / kyokasho / shinsei / sokuryo）に自動で馴染ませる
  // ※各ページの素のタグセレクタ（kyokasho の li + li や p 等）が漏れないよう詳細度高めでリセットする
  const css = `
.cl-nav{box-sizing:border-box;width:100%;max-width:820px;flex-shrink:0;margin:28px auto 0;padding:18px 0 36px;border-top:1px solid var(--line,#d5e0e5);color:var(--ink,#1e2c34);font-family:var(--font-body,var(--sans,"Zen Kaku Gothic New","Hiragino Kaku Gothic ProN","Yu Gothic UI",sans-serif));font-size:14px;line-height:1.5;text-align:left}
.cl-nav.cl-nav-pad{padding-left:16px;padding-right:16px}
.cl-nav *{box-sizing:border-box}
.cl-nav ul,.cl-nav li,.cl-nav li+li{border:0;margin:0;padding:0;list-style:none;background:none}
.cl-nav .cl-nav-head{display:flex;flex-wrap:wrap;align-items:baseline;justify-content:space-between;gap:4px 12px;margin:0 0 12px}
.cl-nav .cl-nav-title{margin:0;font-size:.98rem;font-weight:700;letter-spacing:.04em;color:var(--ink,#1e2c34)}
.cl-nav .cl-nav-badge{font-size:.76rem;color:var(--muted,var(--sub,#61747f))}
.cl-nav .cl-nav-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;list-style:none;margin:0;padding:0}
@media (min-width:640px){.cl-nav .cl-nav-grid{grid-template-columns:repeat(3,minmax(0,1fr))}}
@media (min-width:840px){.cl-nav .cl-nav-grid{grid-template-columns:repeat(4,minmax(0,1fr))}}
.cl-nav .cl-nav-item a{display:flex;flex-direction:column;gap:2px;height:100%;padding:9px 10px;border:1px solid var(--line,#d5e0e5);border-radius:9px;background:var(--surface,var(--sheet,var(--bg,#fff)));color:var(--ink,#1e2c34);text-decoration:none;transition:border-color .15s}
.cl-nav .cl-nav-item a:hover{border-color:var(--primary,var(--green,var(--accent,#0b6e9e)))}
.cl-nav .cl-nav-item a[aria-current="true"]{border-color:var(--primary,var(--green,var(--accent,#0b6e9e)));opacity:.78}
.cl-nav .cl-nav-name{font-weight:700;font-size:.86rem;line-height:1.35;color:var(--ink,#1e2c34)}
.cl-nav .cl-nav-sub{font-size:.74rem;line-height:1.35;color:var(--muted,var(--sub,#61747f))}
.cl-nav .cl-nav-foot{display:flex;flex-wrap:wrap;gap:6px 14px;margin:14px 0 0;padding:0;list-style:none;font-size:.78rem;line-height:1.6;color:var(--muted,var(--sub,#61747f))}
.cl-nav .cl-nav-foot a{color:var(--muted,var(--sub,#61747f));text-decoration:none}
.cl-nav .cl-nav-foot a:hover{color:var(--primary,var(--green,var(--accent,#0b6e9e)));text-decoration:underline}
@media (max-width:520px){
  .cl-nav{margin-top:22px;padding-top:16px;padding-bottom:28px}
  .cl-nav .cl-nav-grid{gap:7px}
  .cl-nav .cl-nav-item a{padding:8px 9px}
  .cl-nav .cl-nav-name{font-size:13px}
  .cl-nav .cl-nav-sub{font-size:11.5px}
  .cl-nav .cl-nav-foot{gap:8px 14px;font-size:12.5px}
}
@media (prefers-color-scheme:dark){:root:not([data-theme="light"]) .cl-nav .cl-nav-item a{background:var(--surface,var(--sheet,var(--bg,#121b21)))}}
@media print{.cl-nav{display:none}}
`;

  // style.css / sokuryo/style.css は body { display: flex; justify-content: center; align-items: flex-start; }（横並び）のため、
  // body 末尾にそのまま追加すると <main> と横に並んで崩れる。縦 flex＋中央揃えに切り替える。
  // 今の見た目を測ってから切り替えてはいけない。iPhone の Safari では、CSS が届く前にこのスクリプトが動くことがあり、
  // 「横並びではない」と読み違えて崩れる（2026-12-27）。flex でないページでは、この 3 つは何も起こさない。
  document.body.style.flexDirection = "column";
  document.body.style.alignItems = "center";
  document.body.style.justifyContent = "flex-start";

  const style = document.createElement("style");
  style.textContent = css;
  document.head.appendChild(style);

  const aside = document.createElement("aside");
  aside.id = "cholabo-nav";
  aside.className = "cl-nav";
  // body に左右余白が無いページ（kyokasho 各章・keisan 等）ではフッター側に左右余白を付ける
  // CSS が後から届いたときのために、読み込みが終わったところで測り直す
  function fitPad() {
    aside.classList.toggle("cl-nav-pad", (parseFloat(getComputedStyle(document.body).paddingLeft) || 0) < 4);
  }
  fitPad();
  if (document.readyState !== "complete") window.addEventListener("load", fitPad);
  aside.setAttribute("aria-label", "ちょらぼの無料教材");

  const listHtml = ITEMS.map(it => {
    const isCur = it.key === current;
    const curAttr = isCur ? ' aria-current="true"' : "";
    return `<li class="cl-nav-item"><a href="${prefix}${it.href}" data-cl="${it.key}"${curAttr}><span class="cl-nav-name">${it.name}</span><span class="cl-nav-sub">${it.sub}</span></a></li>`;
  }).join("");

  aside.innerHTML =
    `<div class="cl-nav-head">` +
      `<p class="cl-nav-title">ちょらぼの無料教材</p>` +
      `<span class="cl-nav-badge">すべて無料・登録不要・広告なし</span>` +
    `</div>` +
    `<ul class="cl-nav-grid">${listHtml}</ul>` +
    `<ul class="cl-nav-foot">` +
      `<li><a href="${prefix}index.html" data-cl="foot:top">トップ</a></li>` +
      `<li><a href="${prefix}kakomon/" data-cl="foot:kakomon">年度別の過去問</a></li>` +
      `<li><a href="${prefix}about.html" data-cl="foot:about">このサイトについて・免責事項</a></li>` +
      `<li><a href="${prefix}privacy.html" data-cl="foot:privacy">プライバシー</a></li>` +
      `<li><a href="https://x.com/ryota_totikao" target="_blank" rel="noopener" data-cl="foot:x">X (@ryota_totikao)</a></li>` +
    `</ul>`;

  aside.addEventListener("click", function (e) {
    const a = e.target.closest && e.target.closest("a[data-cl]");
    if (!a) return;
    try {
      if (typeof window.gtag === "function") {
        window.gtag("event", "footer_nav_click", {
          target: a.getAttribute("data-cl"),
          from_section: current
        });
      }
    } catch (err) {
      // 計測の失敗で遷移を止めない
    }
  });

  document.body.appendChild(aside);
})();
