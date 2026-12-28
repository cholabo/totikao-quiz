// スキン（画面の配色）。<head> で読み込む（色が変わる前の画面が一瞬見えないように defer を付けない）。
// 持っているスキンは localStorage の skin.own、いま使っているものは skin.on。過去問・解説・教材の中身には関わらない。
(function () {
  const LIST = [["aoyaki", "青焼き", "#0f3a66"], ["hougan", "方眼紙", "#f8fbf4"], ["kokuban", "黒板", "#1d3a2f"], ["sakura", "桜", "#fdf1f4"]];
  const H = {"aoyaki":"6cef4c95dbd2ff142c24849108dd5dd78033e060f4fbfa0a5d7f8d95be4179a3","hougan":"5af904f205a0b2443aff5da63fcc16695608678dd375b5e8494fed0baae8c194","kokuban":"63328a8950b675c494d6a5be200af02d272752f552a688ee2c770e29d6107941","sakura":"22727d1c2e5b7d05b43f868b54ea476fa9d2a7eff08b961010f50fbc1ba6742e","all":"9420ce354d011254fe324552c8e856244157f9cd45b9e984085ec430de2372fd"}; // 合言葉のハッシュ。合言葉そのものはここに書かない
  const get = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
  const set = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };
  const known = id => LIST.some(s => s[0] === id);
  const own = () => { const a = get("skin.own", []); return Array.isArray(a) ? a.filter(known) : []; };
  function show(id) {
    const s = LIST.find(x => x[0] === id), d = document.documentElement;
    if (s) d.dataset.skin = id; else delete d.dataset.skin;
    document.querySelectorAll('meta[name="theme-color"]').forEach(m => {
      if (!m.dataset.moto) m.dataset.moto = m.content;
      m.content = s ? s[2] : m.dataset.moto;
    });
  }
  const now = () => { const id = get("skin.on", ""); return own().includes(id) ? id : ""; };
  function use(id) { if (id && !own().includes(id)) return false; const ok = set("skin.on", id || ""); show(id); return ok; }
  async function unlock(word) {
    const w = String(word || "").normalize("NFKC").toUpperCase().replace(/[^0-9A-Z]/g, "");
    if (!w) return [];
    const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("cholabo-skin:" + w));
    const x = [...new Uint8Array(b)].map(v => v.toString(16).padStart(2, "0")).join("");
    const k = Object.keys(H).find(i => H[i] === x);
    if (!k) return [];
    const ids = k === "all" ? LIST.map(s => s[0]) : [k];
    return set("skin.own", [...new Set([...own(), ...ids])]) ? ids : null; // null は保存できなかったとき
  }
  window.Skin = { LIST, own, now, use, show, unlock };
  show(now());
  document.addEventListener("DOMContentLoaded", () => show(document.documentElement.dataset.skin || ""));
})();
