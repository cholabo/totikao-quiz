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
    { href: "index.html",      key: "index.html",      name: "択一 過去問アプリ",   sub: "2,188 肢 ◯✕・復習" },
    { href: "tagmode.html",    key: "tagmode.html",    name: "厳選テーマ別",        sub: "1,104 肢・イージー版" },
    { href: "roppo/",          key: "roppo/",          name: "調査士六法",          sub: "条文・先例・判例を検索" },
    { href: "mondai/",         key: "mondai/",         name: "過去問 PDF",          sub: "問題・答案用紙・模範解答" },
    { href: "keisan/",         key: "keisan/",         name: "座標計算",            sub: "電卓入門からドリルまで" },
    { href: "shinsei/",        key: "shinsei/",        name: "申請書ドリル",        sub: "基本 59 型と過去問 42" },
    { href: "mondai/gensen/",  key: "mondai/gensen/",  name: "印刷用 過去問集",     sub: "厳選 1,104 肢・393 ページ" },
    { href: "douga/",          key: "douga/",          name: "動画",                sub: "座標計算の講義・聞き流し" },
    { href: "note/map.html",   key: "note/map.html",   name: "出題マップ・ノート",  sub: "問われ方×登記の種類" },
    { href: "blog/deru-jun/",  key: "blog/deru-jun/",  name: "出る順",              sub: "何度も出る結論" },
    { href: "kyokasho/",       key: "kyokasho/",       name: "教科書（仮）",        sub: "民法 総則" },
    { href: "sokuryo/",        key: "sokuryo/",        name: "測量士補",            sub: "一問一答・計算 165 問" }
  ];

  // 各ページ固有の CSS 変数（style.css / keisan / kyokasho / shinsei / sokuryo）に自動で馴染ませる
  // ※各ページの素のタグセレクタ（kyokasho の li + li や p 等）が漏れないよう詳細度高めでリセットする
  const css = `
.cl-nav{box-sizing:border-box;width:100%;max-width:880px;flex-shrink:0;margin:56px auto 0;padding:0 0 40px;color:var(--ink,#1d1c19);font-family:var(--font-body,var(--sans,"Zen Kaku Gothic New","Hiragino Kaku Gothic ProN","Yu Gothic UI",sans-serif));font-size:14px;line-height:1.55;text-align:left}
.cl-nav *{box-sizing:border-box}
.cl-nav ul,.cl-nav li,.cl-nav li+li{border:0;margin:0;padding:0;list-style:none;background:none}
.cl-nav .cl-nav-title{margin:0;padding:0 0 10px;font-family:var(--font-display,"Shippori Mincho","Yu Mincho","Hiragino Mincho ProN",serif);font-size:21px;font-weight:700;letter-spacing:.02em;line-height:1.45;color:inherit}
.cl-nav .cl-nav-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));column-gap:16px;border-top:2px solid var(--ink,#1d1c19)}
.cl-nav .cl-nav-item a{display:block;height:100%;padding:12px 0;border:0;border-bottom:1px solid var(--line,#d6d3cb);background:none;color:inherit;text-decoration:none}
.cl-nav .cl-nav-item a:hover .cl-nav-name{text-decoration:underline;text-decoration-color:var(--seal,#c83822);text-decoration-thickness:2px;text-underline-offset:5px}
.cl-nav .cl-nav-item a[aria-current="true"] .cl-nav-name{color:var(--seal,#c83822)}
.cl-nav .cl-nav-name{display:block;font-weight:700;font-size:15px;color:inherit}
.cl-nav .cl-nav-sub{display:block;font-size:12.5px;color:var(--muted,var(--sub,#5f5d57))}
.cl-nav .cl-nav-foot{display:flex;flex-wrap:wrap;gap:4px 18px;margin:22px 0 0;font-size:13px;line-height:1.6}
.cl-nav .cl-nav-foot a{display:block;padding:5px 0;color:var(--muted,var(--sub,#5f5d57));text-decoration:none}
.cl-nav .cl-nav-foot a:hover{color:var(--ink,#1d1c19);text-decoration:underline}
@media(min-width:640px){.cl-nav .cl-nav-grid{grid-template-columns:repeat(3,minmax(0,1fr));column-gap:32px}}
.cl-hd{box-sizing:border-box;position:absolute;top:0;left:0;right:0;height:58px;display:flex;justify-content:space-between;align-items:center;gap:12px;padding:0 max(20px,calc((100% - 1080px)/2));color:var(--ink,#1d1c19);font-family:var(--font-body,"Zen Kaku Gothic New","Hiragino Kaku Gothic ProN","Yu Gothic UI",sans-serif);font-size:14px;line-height:1.5;text-align:left}
.cl-hd a{color:inherit;text-decoration:none}
.cl-hd .cl-logo{display:flex;align-items:center;gap:9px;font-weight:700;font-size:18px;letter-spacing:.08em}
.cl-hd .cl-logo i{font:700 17px/1 var(--font-display,"Shippori Mincho","Yu Mincho",serif);width:30px;height:30px;box-sizing:border-box;display:grid;place-items:center;border:2px solid var(--seal,#c83822);color:var(--seal,#c83822);border-radius:3px;transform:rotate(-4deg);letter-spacing:0}
.cl-hd nav{display:flex;gap:4px;margin:0;padding:0;border:0;font-size:14px}
.cl-hd nav a{padding:10px 8px;border:0;background:none}
@media print{.cl-nav,.cl-hd{display:none!important}}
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
  // スマホでは左右の余白を合計 20px にそろえる（ページごとに body の余白が違うため）
  // CSS が後から届いたときのために、読み込みが終わったところで測り直す
  function fitPad() {
    const p = parseFloat(getComputedStyle(document.body).paddingLeft) || 0;
    aside.style.paddingLeft = aside.style.paddingRight = innerWidth < 700 ? Math.max(0, 20 - p) + "px" : p < 4 ? "20px" : "";
  }
  fitPad();
  if (document.readyState !== "complete") window.addEventListener("load", fitPad);
  aside.setAttribute("aria-label", "ほかの教材");

  const listHtml = ITEMS.map(it => {
    const isCur = it.key === current;
    const curAttr = isCur ? ' aria-current="true"' : "";
    return `<li class="cl-nav-item"><a href="${prefix}${it.href}" data-cl="${it.key}"${curAttr}><span class="cl-nav-name">${it.name}</span><span class="cl-nav-sub">${it.sub}</span></a></li>`;
  }).join("");

  aside.innerHTML =
    `<p class="cl-nav-title">ほかの教材</p>` +
    `<ul class="cl-nav-grid">${listHtml}</ul>` +
    `<ul class="cl-nav-foot">` +
      `<li><a href="${prefix}index.html" data-cl="foot:top">トップ</a></li>` +
      `<li><a href="${prefix}kakomon/" data-cl="foot:kakomon">年度別の過去問</a></li>` +
      `<li><a href="${prefix}shiryo.html" data-cl="foot:shiryo">条文・通達・判例</a></li>` +
      `<li><a href="${prefix}about.html" data-cl="foot:about">このサイトについて・免責事項</a></li>` +
      `<li><a href="${prefix}privacy.html" data-cl="foot:privacy">プライバシー</a></li>` +
      `<li><a href="https://x.com/ryota_totikao" target="_blank" rel="noopener" data-cl="foot:x">X (@ryota_totikao)</a></li>` +
    `</ul>`;

  function okuru(e) {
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
  }
  aside.addEventListener("click", okuru);

  document.body.appendChild(aside);

  // 上の帯（2026-12-28。トップと同じ形）。場所を空けてあるページ（CSS に --obi: 1 があるページ）にだけ入れる。
  // 場所が CSS で先に空いているので、あとから入っても本文は動かない
  if (getComputedStyle(document.documentElement).getPropertyValue("--obi").trim() === "1") {
    const so = current === "sokuryo/";
    const S = window.CholaboSync;
    const hd = document.createElement("header");
    hd.className = "cl-hd";
    hd.innerHTML =
      `<a class="cl-logo" href="${prefix}${so ? "sokuryo/" : "index.html"}" data-cl="head:top"><i aria-hidden="true">${so ? "測" : "調"}</i>ちょらぼ</a>` +
      `<nav aria-label="ほかの入口"><a href="${prefix}${so ? "index.html" : "sokuryo/"}" data-cl="head:${so ? "chosashi" : "sokuryo"}">${so ? "調査士" : "測量士補"}</a>` +
      `<a href="${prefix}account.html" data-cl="head:account" class="cl-acct">ログイン</a></nav>`;
    const ac = hd.querySelector(".cl-acct");
    // sync.js の無いページ（条文など）でも、ログイン済みかどうかは端末の記録で分かる
    const zumi = () => { try { return S ? S.signedIn() : !!localStorage.getItem("acct.token"); } catch (e) { return false; } };
    const draw = () => { ac.textContent = zumi() ? "同期 ✓" : "ログイン"; };
    draw(); window.addEventListener("cholabo-sync", draw);
    hd.addEventListener("click", okuru);
    document.body.insertBefore(hd, document.body.firstChild);
    // パソコンの幅では、帯と下の案内の左右を本文の左右にそろえる（ページごとに本文の幅が違うため）
    const hon = document.querySelector("main, .wrap, article.pg");
    const soroe = () => {
      hd.style.paddingLeft = hd.style.paddingRight = aside.style.maxWidth = "";
      if (!hon || innerWidth < 700) return;
      const r = hon.getBoundingClientRect(), c = getComputedStyle(hon);
      const l = r.left + parseFloat(c.paddingLeft), m = document.documentElement.clientWidth - r.right + parseFloat(c.paddingRight);
      hd.style.paddingLeft = l + "px"; hd.style.paddingRight = m + "px";
      const a = getComputedStyle(aside);
      aside.style.maxWidth = document.documentElement.clientWidth - l - m + parseFloat(a.paddingLeft) + parseFloat(a.paddingRight) + "px";
    };
    soroe(); window.addEventListener("resize", soroe); window.addEventListener("load", soroe);
  }
})();
