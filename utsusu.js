// 択一の記録をアプリに移す番号の窓（2026-12-23）。トップの「この記録をアプリに移す」から読み込む。
// 送るのは肢ごとの正誤・回数・復習の予定だけ。番号と記録は account/worker の /hikitsugi が 1 時間だけ預かる。
// pack() は experiments/store_app/proto/hikitsugi.js と同じ決まり（build/test_hikitsugi.js が同じ結果になるか見ている）。
(function (root) {
  const DAY = /^20\d\d-\d\d-\d\d$/;
  function jstDay(iso) { const t = Date.parse(iso); return Number.isFinite(t) ? new Date(t + 9 * 3600e3).toISOString().slice(0, 10) : null; }
  const int = (v, max) => Math.min(max, Math.max(0, Math.floor(Number(v) || 0)));
  function pack(state) {
    const out = {};
    for (const [l, s] of Object.entries(state || {})) {
      if (!s || !["correct", "wrong", "unknown"].includes(s.lastResult)) continue;
      const at = jstDay(s.lastAnsweredAt);
      if (!at) continue;
      const rv = s.lastResult === "correct" ? 0 : 1;
      out[l] = [Math.max(1, int(s.attempts, 9999)), rv, at, rv ? int(s.hits, 2) : 0, rv && DAY.test(s.due || "") ? s.due : "", DAY.test(s.reviewDay || "") ? s.reviewDay : ""];
    }
    return out;
  }
  if (typeof module !== "undefined") { module.exports = { pack }; return; }

  let endpoint = "https://cholabo-account.cholabo.workers.dev";
  try { endpoint = (localStorage.getItem("acct.endpoint") || endpoint).replace(/\/$/, ""); } catch (e) { /* そのまま */ }
  const STORE = "https://apps.apple.com/jp/app/id6846653284";
  const PLAY = "https://play.google.com/store/apps/details?id=jp.cholabo.app";   // 2026-12-28 一般公開
  const CSS = `
.utsusu{box-sizing:border-box;border:1px solid var(--line);border-radius:10px;padding:20px 18px;width:min(400px,calc(100vw - 32px));background:var(--surface);color:var(--ink);line-height:1.7;box-shadow:0 12px 40px rgba(0,0,0,.35)}
.utsusu::backdrop{background:rgba(20,30,36,.5)}
.utsusu h2{font-size:1.1rem;margin:0 0 8px;padding:0;border:0;color:var(--ink)}
.utsusu p{font-size:.88rem;margin:0}
.utsusu .ut-code{font-size:2rem;font-weight:700;letter-spacing:.06em;text-align:center;margin:12px 0 0;font-variant-numeric:tabular-nums;user-select:all}
.utsusu .ut-lim{text-align:center;color:var(--muted);font-size:.8rem;margin:0 0 12px}
.utsusu .ut-main{display:block;width:100%;padding:12px;font:inherit;font-size:1rem;border:0;border-radius:6px;background:var(--ink);color:var(--surface);cursor:pointer}
.utsusu .ut-sub{font-size:.8rem;margin-top:12px}
.utsusu .ut-foot{display:flex;justify-content:space-between;align-items:baseline;margin-top:14px;font-size:.88rem}
.utsusu .ut-foot a,.utsusu .ut-foot button{font:inherit;font-size:.88rem;color:var(--ink);background:none;border:0;padding:6px 0;text-decoration:underline;text-underline-offset:4px;cursor:pointer}`;
  let box = null, last = null;   // last＝いま使える番号（窓を開き直しても、作り直さない）

  function open() {
    if (!box) {
      const st = document.createElement("style"); st.textContent = CSS; document.head.append(st);
      box = document.createElement("dialog"); box.className = "utsusu"; box.setAttribute("aria-labelledby", "ut-h");
      box.addEventListener("click", ev => { if (ev.target === box) box.close(); });   // 窓の外を押したら閉じる
      document.body.append(box);
    }
    const rows = pack(loadLearningState()), n = Object.keys(rows).length, key = JSON.stringify(rows);
    if (last && last.key === key && Date.now() < last.until - 5 * 60e3) showCode(); else make(rows, n, key);
    if (!box.open) box.showModal();
  }
  function draw(html) {
    box.innerHTML = `<h2 id="ut-h">アプリに記録を移す</h2>${html}<div class="ut-foot"><span>アプリを入れる: <a href="${STORE}" target="_blank" rel="noopener">iPhone</a>　<a href="${PLAY}" target="_blank" rel="noopener">Android</a></span><button type="button" id="ut-x">とじる</button></div>`;
    document.getElementById("ut-x").addEventListener("click", () => box.close());
  }
  async function make(rows, n, key) {
    draw(`<p role="status">番号を作っています。</p>`);
    let j = null, slow = false;
    try {
      const r = await fetch(endpoint + "/hikitsugi", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ rows }), cache: "no-store" });
      slow = r.status === 429;
      j = r.ok ? await r.json() : null;
    } catch (e) { /* 下で伝える */ }
    if (j && /^\d{10}$/.test(j.code)) { last = { code: j.code, n, key, until: Date.now() + j.min * 60e3 }; return showCode(); }
    draw(`<p role="alert">${slow ? "いまは番号を作れません。少し待ってから、もう一度押してください。" : "番号を作れませんでした。通信を確かめてください。"}</p><button type="button" class="ut-main" id="ut-re" style="margin-top:14px">もう一度</button>`);
    document.getElementById("ut-re").addEventListener("click", () => make(rows, n, key));
  }
  function showCode() {
    const t = new Date(last.until), hm = t.getHours() + ":" + String(t.getMinutes()).padStart(2, "0");
    draw(`<p>アプリの最初の画面の下か、「設定」の「ホームページの記録を移す」から、この番号を入れてください。</p>
      <p class="ut-code" id="ut-code">${last.code.slice(0, 5)} ${last.code.slice(5)}</p>
      <p class="ut-lim">${hm} まで（1 時間）。1 回だけ使えます</p>
      <button type="button" class="ut-main" id="ut-copy">番号をコピー</button>
      <p class="ut-sub">移るのは、択一で解いた ${last.n.toLocaleString("ja-JP")} 肢の正誤・回数・復習の予定です。ブックマークは移りません。このページの記録は消えません。移したあとは、別々に記録されます。</p>`);
    const b = document.getElementById("ut-copy");
    b.addEventListener("click", async () => {
      try { await navigator.clipboard.writeText(last.code); b.textContent = "コピーしました"; }
      catch (e) { const r = document.createRange(); r.selectNodeContents(document.getElementById("ut-code")); const s = getSelection(); s.removeAllRanges(); s.addRange(r); b.textContent = "番号を長押ししてコピーしてください"; }
    });
  }
  root.Utsusu = { open };
})(typeof window !== "undefined" ? window : globalThis);
