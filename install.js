// 「アプリとして追加」ボタン（2026-12-02）。トップ右上、ログインの下の #install-app に出す。
// - Android の Chrome など: beforeinstallprompt を受けたときだけ出し、押すとブラウザのインストール確認を出す。
//   インストール済みならブラウザがこのイベントを出さないので、ボタンも出ない。
// - iPhone・iPad の Safari: インストールの API が無いので、「共有 → ホーム画面に追加」の手順を出す。
//   Safari からはインストール済みかどうか分からないので、手順の下の「今後出さない」で消せる。
// - ホーム画面から開いている（standalone）ときは、どちらも出さない。
(function () {
  const HIDE_KEY = "installPromptHidden";

  function isStandalone() {
    return window.matchMedia("(display-mode: standalone)").matches
      || window.matchMedia("(display-mode: fullscreen)").matches
      || window.matchMedia("(display-mode: minimal-ui)").matches
      || window.navigator.standalone === true;
  }

  function hiddenByUser() {
    try { return localStorage.getItem(HIDE_KEY) === "1"; } catch { return false; }
  }
  function rememberHidden() {
    try { localStorage.setItem(HIDE_KEY, "1"); } catch { /* 保存できなくても閉じるだけ */ }
  }

  // iPadOS の Safari は Mac を名乗るので、タッチ点の数で見分ける
  function isIosSafari() {
    const ua = navigator.userAgent;
    const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
    if (!ios) return false;
    // Chrome・Firefox・Edge・アプリ内ブラウザ（LINE・Instagram・Facebook など）を除く
    return /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS|GSA|Line\/|Instagram|FBAN|FBAV|Twitter/.test(ua);
  }

  if (isStandalone()) return;

  const CSS = `
.install-app { display: flex; }
.install-app[hidden] { display: none; }
/* ログインの丸枠と同じ形・同じ大きさ。スマホ幅で「ちょらぼ」の字に掛からないよう文言は短く */
.install-app-btn {
  display: inline-flex; align-items: center; gap: 4px;
  font: inherit; font-size: .8rem; line-height: inherit; padding: 4px 10px;
  border: 1px solid currentColor; border-radius: 999px;
  background: transparent; color: inherit; cursor: pointer;
}
.install-app-btn:hover { background: var(--soft); }
.install-app-btn:focus-visible { outline: 3px solid var(--focus); outline-offset: 2px; }
.install-sheet { position: fixed; inset: 0; z-index: 1000; display: flex; align-items: flex-end; justify-content: center;
  background: rgba(0,0,0,.45); }
.install-sheet[hidden] { display: none; }
.install-sheet-in {
  width: 100%; max-width: 480px; background: var(--surface); color: var(--ink);
  border-radius: 16px 16px 0 0; padding: 20px 20px calc(20px + env(safe-area-inset-bottom));
  box-shadow: var(--shadow);
}
.install-sheet h2 { margin: 0 0 12px; font-size: 1.05rem; }
.install-sheet ol { margin: 0 0 12px; padding-left: 1.4em; line-height: 1.8; }
.install-sheet li svg { width: 1.1em; height: 1.1em; vertical-align: -0.2em; color: var(--primary); }
.install-sheet .install-note { margin: 0 0 16px; font-size: .85rem; color: var(--muted); line-height: 1.6; }
.install-sheet-never {
  display: block; width: 100%; margin-top: 8px; padding: 10px; border: none; background: transparent;
  color: var(--muted); font: inherit; font-size: .85rem; cursor: pointer; text-decoration: underline;
}
.install-sheet-ok {
  display: block; width: 100%; padding: 12px; border-radius: 10px; border: none;
  background: var(--btn-primary-bg); color: var(--btn-primary-fg); font: inherit; font-weight: 700; cursor: pointer;
}
`;

  const ICON_SHARE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-label="共有"><path d="M12 3v12M8 7l4-4 4 4"/><path d="M5 11v8a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-8"/></svg>';

  let box = null;
  let deferredPrompt = null;

  function ensureBox() {
    if (box) return box;
    box = document.getElementById("install-app");
    if (!box) return null;
    const style = document.createElement("style");
    style.textContent = CSS;
    document.head.appendChild(style);
    box.className = "install-app";
    box.hidden = true;
    return box;
  }

  function hideBox() {
    if (box) box.hidden = true;
  }

  // ===== Android の Chrome など =====
  function showAndroidButton() {
    if (!ensureBox()) return;
    box.innerHTML = `<button type="button" class="install-app-btn" aria-label="アプリとして追加">＋アプリ追加</button>`;
    box.querySelector("button").addEventListener("click", async () => {
      if (!deferredPrompt) return;
      const ev = deferredPrompt;
      deferredPrompt = null;   // 1 回しか使えない
      ev.prompt();
      try {
        const choice = await ev.userChoice;
        if (choice.outcome === "accepted") hideBox();
      } catch { /* 閉じられただけ */ }
      // 断られたら、次に beforeinstallprompt が来るまで出さない
      if (!deferredPrompt) hideBox();
    });
    box.hidden = false;
  }

  window.addEventListener("beforeinstallprompt", event => {
    event.preventDefault();   // ブラウザ自前の帯は出さず、こちらのボタンから出す
    deferredPrompt = event;
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", showAndroidButton, { once: true });
    } else {
      showAndroidButton();
    }
  });

  window.addEventListener("appinstalled", () => {
    deferredPrompt = null;
    hideBox();
  });

  // ===== iPhone・iPad の Safari =====
  function showIosButton() {
    if (hiddenByUser() || !ensureBox()) return;
    box.innerHTML = `<button type="button" class="install-app-btn" aria-label="アプリとして追加">＋アプリ追加</button>`;

    const sheet = document.createElement("div");
    sheet.className = "install-sheet";
    sheet.hidden = true;
    sheet.setAttribute("role", "dialog");
    sheet.setAttribute("aria-modal", "true");
    sheet.setAttribute("aria-labelledby", "install-sheet-title");
    sheet.innerHTML = `
      <div class="install-sheet-in">
        <h2 id="install-sheet-title">ホーム画面に追加する手順</h2>
        <ol>
          <li>画面の下（または上）にある共有ボタン ${ICON_SHARE} を押す</li>
          <li>メニューの「ホーム画面に追加」を押す（見当たらなければ下へスクロール）</li>
          <li>右上の「追加」を押す</li>
        </ol>
        <p class="install-note">共有ボタンが見当たらないときは、アドレスバーの「…」から「共有」を開いてください。ホーム画面のアイコンから開くと、アプリのように全画面で使えます。</p>
        <button type="button" class="install-sheet-ok">閉じる</button>
        <button type="button" class="install-sheet-never">追加済みなので、このボタンを今後出さない</button>
      </div>`;
    document.body.appendChild(sheet);

    const openBtn = box.querySelector("button");
    const okBtn = sheet.querySelector(".install-sheet-ok");
    openBtn.addEventListener("click", () => { sheet.hidden = false; okBtn.focus(); });
    okBtn.addEventListener("click", () => { sheet.hidden = true; openBtn.focus(); });
    sheet.addEventListener("click", e => { if (e.target === sheet) sheet.hidden = true; });
    document.addEventListener("keydown", e => { if (e.key === "Escape") sheet.hidden = true; });
    sheet.querySelector(".install-sheet-never").addEventListener("click", () => {
      rememberHidden(); sheet.hidden = true; hideBox();
    });
    box.hidden = false;
  }

  if (isIosSafari()) {
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", showIosButton, { once: true });
    } else {
      showIosButton();
    }
  }
})();
