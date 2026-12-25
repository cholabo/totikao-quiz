/**
 * 土地家屋調査士Web六法 検索コア（純ESモジュール・外部依存ゼロ）
 * Node.js 24 / ブラウザ / Cloudflare Workers 互換
 */

/** 法令略称・通称 → law_key マップ */
export const LAW_ALIASES = Object.freeze({
  // 不動産登記法
  '不動産登記法': 'futoki_hou',
  '不登法': 'futoki_hou',
  '不登': 'futoki_hou',
  '法': 'futoki_hou',
  // 不動産登記令
  '不動産登記令': 'futoki_rei',
  '不登令': 'futoki_rei',
  '令': 'futoki_rei',
  // 不動産登記規則
  '不動産登記規則': 'futoki_kisoku',
  '不登規則': 'futoki_kisoku',
  '不登規': 'futoki_kisoku',
  '規則': 'futoki_kisoku',
  '規': 'futoki_kisoku',
  // 手続準則
  '不動産登記事務取扱手続準則': 'junsoku',
  '手続準則': 'junsoku',
  '準則': 'junsoku',
  // 土地家屋調査士法関連
  '土地家屋調査士法施行規則': 'chousashi_kisoku',
  '調査士法施行規則': 'chousashi_kisoku',
  '調査士規則': 'chousashi_kisoku',
  '土地家屋調査士法施行令': 'chousashi_rei',
  '調査士法施行令': 'chousashi_rei',
  '調査士令': 'chousashi_rei',
  '土地家屋調査士法': 'chousashi_hou',
  '調査士法': 'chousashi_hou',
  // 区分所有法
  '建物の区分所有等に関する法律': 'kubun',
  '建物区分所有法': 'kubun',
  '区分所有法': 'kubun',
  '区分': 'kubun',
  // 民法
  '民法': 'minpo',
  '民': 'minpo',
  // 登録免許税法
  '登録免許税法': 'touroku',
  '登録免許税': 'touroku',
  '登免税': 'touroku',
  // 土地区画整理法関連
  '土地区画整理登記規則': 'kukaku_kisoku',
  '区画整理登記規則': 'kukaku_kisoku',
  '区画規則': 'kukaku_kisoku',
  '土地区画整理登記令': 'kukaku_rei',
  '区画整理登記令': 'kukaku_rei',
  '区画令': 'kukaku_rei',
  '土地区画整理法': 'kukaku',
  '区画整理法': 'kukaku',
  '区画整理': 'kukaku',
  '区画': 'kukaku',
  // 行政不服審査法
  '行政不服審査法': 'gyoufuku',
  '行服法': 'gyoufuku',
  '行服': 'gyoufuku',
  // 借地借家法
  '借地借家法': 'shakuchi',
  '借地借家': 'shakuchi',
  '借地': 'shakuchi',
  // 遺言書保管法
  '法務局における遺言書の保管等に関する法律': 'igonsho_hokan',
  '遺言書保管法': 'igonsho_hokan',
  '遺言書保管': 'igonsho_hokan',
  // 地方自治法（地縁団体）
  '地方自治法': 'jichi_chien',
  '地縁': 'jichi_chien',
  // 運河法
  '運河法': 'unga',
  '運河': 'unga',
  // 農地法
  '農地法': 'nochi',
  '農地': 'nochi',
  // 測量法
  '測量法': 'sokuryo',
  '測量': 'sokuryo',
  // 国土調査法
  '国土調査法': 'kokudo_chosa',
  '国土調査': 'kokudo_chosa',
  // 公有水面埋立法
  '公有水面埋立法': 'koyu_suimen',
  '公有水面': 'koyu_suimen',
  // 建築基準法
  '建築基準法': 'kenchiku',
  '建基法': 'kenchiku',
  '建築基準': 'kenchiku',
  // 都市計画法
  '都市計画法': 'toshi_keikaku',
  '都計法': 'toshi_keikaku',
  '都市計画': 'toshi_keikaku',
  // 道路法
  '道路法': 'doro',
  '道路': 'doro',
  // 河川法
  '河川法': 'kasen',
  '河川': 'kasen',
  // 国有財産法
  '国有財産法': 'kokuyu_zaisan',
  '国有財産': 'kokuyu_zaisan',
  // 筆界特定申請手数料規則
  '筆界特定申請手数料規則': 'hikkai_tesuryo',
  '筆界特定申請手数料': 'hikkai_tesuryo',
  '筆界手数料': 'hikkai_tesuryo',
  // 表題部所有者不明土地法
  '表題部所有者不明土地の登記及び管理の適正化に関する法律施行規則': 'hyodai_fumei_kisoku',
  '表題部所有者不明土地の登記及び管理の適正化に関する法律': 'hyodai_fumei',
  '表題部所有者不明土地法施行規則': 'hyodai_fumei_kisoku',
  '表題部所有者不明土地法規則': 'hyodai_fumei_kisoku',
  '表題部所有者不明土地法': 'hyodai_fumei',
  // 相続土地国庫帰属法
  '相続等により取得した土地所有権の国庫への帰属に関する法律施行規則': 'kokko_kizoku_kisoku',
  '相続等により取得した土地所有権の国庫への帰属に関する法律施行令': 'kokko_kizoku_rei',
  '相続等により取得した土地所有権の国庫への帰属に関する法律': 'kokko_kizoku',
  '相続土地国庫帰属法施行規則': 'kokko_kizoku_kisoku',
  '相続土地国庫帰属法施行令': 'kokko_kizoku_rei',
  '相続土地国庫帰属法': 'kokko_kizoku',
  '国庫帰属法': 'kokko_kizoku',
});

/** 有効な law_key の集合（直接ID判定用） */
const KNOWN_LAW_KEYS = new Set(Object.values(LAW_ALIASES));

/** 長い順に並べた略称キー（最長一致で解析するため） */
const SORTED_ALIAS_KEYS = Object.keys(LAW_ALIASES).sort((a, b) => b.length - a.length);

/** 旧字体・異体字 → 新字体マップ（登記・不動産分野で頻出するもの中心） */
const OLD_TO_NEW_KANJI = {
  '賣': '売', '囑': '嘱', '轉': '転', '寫': '写', '證': '証', '錄': '録',
  '區': '区', '圖': '図', '號': '号', '處': '処', '變': '変', '數': '数',
  '實': '実', '權': '権', '關': '関', '總': '総', '條': '条', '舊': '旧',
  '與': '与', '專': '専', '國': '国', '廣': '広', '歸': '帰', '覺': '覚',
  '輕': '軽', '濟': '済', '裝': '装', '點': '点', '驛': '駅', '驗': '験',
  '會': '会', '學': '学', '畫': '画', '價': '価', '營': '営', '應': '応',
  '檢': '検', '嚴': '厳', '獻': '献', '險': '険', '縣': '県', '效': '効',
  '禮': '礼', '體': '体', '臺': '台', '鐵': '鉄', '當': '当', '黨': '党',
  '獨': '独', '讀': '読', '壹': '一', '貳': '二', '參': '三', '發': '発',
  '拂': '払', '佛': '仏', '邊': '辺', '辯': '弁', '寶': '宝', '萬': '万',
  '默': '黙', '譯': '訳', '豫': '予', '餘': '余', '來': '来', '兩': '両',
  '灣': '湾', '廳': '庁', '齒': '歯', '壓': '圧', '圍': '囲', '爲': '為',
  '醫': '医', '隱': '隠', '榮': '栄', '圓': '円', '鹽': '塩', '假': '仮',
  '氣': '気', '龜': '亀', '疊': '畳', '讓': '譲', '釀': '醸', '觸': '触',
  '屬': '属', '對': '対', '滯': '滞', '擇': '択', '澤': '沢', '單': '単',
  '斷': '断', '團': '団', '鑄': '鋳', '鎭': '鎮', '遞': '逓', '傳': '伝',
  '廢': '廃', '拜': '拝', '拔': '抜', '濱': '浜', '步': '歩', '豐': '豊',
  '沒': '没', '滿': '満', '彌': '弥', '藥': '薬', '搖': '揺', '勵': '励',
  '靈': '霊', '齡': '齢', '爐': '炉', '勞': '労', '樓': '楼', '據': '拠',
  '經': '経', '繼': '継', '藝': '芸', '擊': '撃', '缺': '欠', '勸': '勧',
  '觀': '観', '歡': '歓', '罐': '缶', '戲': '戯', '卻': '却', '屆': '届',
  '聲': '声', '爭': '争', '莊': '庄', '雙': '双', '巢': '巣', '遲': '遅',
  '晝': '昼', '蟲': '虫', '盜': '盗', '燈': '灯', '腦': '脳', '霸': '覇',
  '麥': '麦', '樂': '楽', '亂': '乱', '歷': '歴', '戀': '恋', '鍊': '錬',
  '擴': '拡', '劃': '画', '碎': '砕', '狹': '狭', '雜': '雑', '殘': '残',
  '縱': '縦', '從': '従', '澁': '渋', '獸': '獣', '肅': '粛', '將': '将',
  '稱': '称', '乘': '乗', '淨': '浄', '剩': '剰', '繩': '縄', '壤': '壌',
  '穰': '穣', '隨': '随', '髓': '髄', '靜': '静', '攝': '摂', '錢': '銭',
  '纖': '繊', '戰': '戦', '踐': '践', '禪': '禅', '壯': '壮', '騷': '騒',
  '藏': '蔵', '臟': '臓', '續': '続',
};

const OLD_KANJI_RE = new RegExp(`[${Object.keys(OLD_TO_NEW_KANJI).join('')}]`, 'g');

/** 漢数字の1文字マップ */
const KANJI_DIGIT = {
  '〇': 0, '零': 0,
  '一': 1, '壱': 1,
  '二': 2, '弐': 2,
  '三': 3, '参': 3,
  '四': 4, '五': 5, '六': 6, '七': 7, '八': 8, '九': 9,
};

const KANJI_UNIT = {
  '十': 10, '拾': 10,
  '百': 100,
  '千': 1000,
  '万': 10000,
};

/** 検索時の簡易ストップサフィックス（自然文の末尾動詞・助詞を切り離してヒットしやすくする） */
const TRAILING_NOISE_RE = /(?:できない|できる|しない|ならない|とは|について|の場合|のとき|とは何か|か\?|ですか|ますか|教えて|知りたい|一覧|まとめ|方法|要件|必要|不要)$/;

/** 条番号の後ろに付く、読み方に関係しない言葉 */
const REF_TAIL_RE = /(?:の|を|は|って|とは|と)*(?:条文|全文|内容|意味|解説|表示|見せて|見たい|見る|教えて|開いて|読みたい|何ですか|なんですか|何|なに|とは|して|ください|下さい|ほしい|欲しい|の|を|は)*[?!。、]*$/;

/** 簡易助詞・句読点分割 */
const PARTICLE_SPLIT_RE = /[、。，．・／/（）()\[\]「」『』【】〈〉《》：:；;？！?!\s　]+/;

/** 添付情報チェック用の簡易同義語（annexesShard単体呼び出し時用） */
const ATTACHMENT_SYNONYMS = {
  '分筆': ['分筆', '分割', '地積測量図'],
  '合筆': ['合筆', '合併'],
  '建物表題': ['建物の表題', '表題登記', '新築', '建物図面', '各階平面図'],
  '表題登記': ['表題登記', '建物の表題', '土地の表題'],
  '滅失': ['滅失', '取壊', '焼失'],
  '地目': ['地目', '地目の変更'],
  '地積': ['地積', '地積の変更', '地積の更正'],
  '所有権保存': ['所有権の保存', '保存'],
  '所有権移転': ['所有権の移転', '移転'],
  '敷地権': ['敷地権'],
  '区分建物': ['区分建物', '共用部分', '団地共用部分'],
  '変更': ['変更'],
  '更正': ['更正'],
};

/** indexオブジェクト単位の軽量キャッシュ */
const INDEX_CACHE = new WeakMap();

/** 一覧に出す抜き出しの長さ */
const SNIPPET_LEN = 180;

/** 語が全部当たる項目が無いときに出す「近いもの」の上限 */
const FUZZY_MAX = 30;

/** 語そのものの当たりがこれより少ないとき、関連語での当たりを足す */
const FEW_MATCHES = 5;
/** 今の条文（法令・準則）に足す点 */
const CURRENT_RULE_BONUS = 30;

/** 関連語での当たりを足すときの上限 */
const RELATED_MAX = 30;

/** 辞書の「関連する言葉」を並び順と近いもの探しに使うときの重み（言い換えは 1） */
const RELATED_WEIGHT = 0.4;

/**
 * 旧字体を新字体へ置換する
 * @param {string} str
 * @returns {string}
 */
function replaceOldKanji(str) {
  return str.replace(OLD_KANJI_RE, (ch) => OLD_TO_NEW_KANJI[ch] || ch);
}

/** 単位の書き方をそろえる対応（長い語から先に当てる） */
const UNIT_WORDS = [
  ['平方メートル', 'm2'],
  ['立方メートル', 'm3'],
  ['センチメートル', 'cm'],
  ['ミリメートル', 'mm'],
  ['キロメートル', 'km'],
  ['メートル', 'm'],
  ['平米', 'm2'],
];
const UNIT_WORDS_RE = new RegExp(UNIT_WORDS.map(([w]) => w).join('|'), 'g');
const UNIT_WORDS_MAP = Object.fromEntries(UNIT_WORDS);

/**
 * 「1.5メートル」と「1.5m」、「平方メートル」と「㎡」が同じ語として当たるよう、単位を記号にそろえる。
 * 条文は「メートル」、問い合わせは「m」と書かれることが多い。NFKC の後に使う（㎡ は NFKC で m2 になる）。
 */
function foldUnits(str) {
  return str.replace(UNIT_WORDS_RE, (w) => UNIT_WORDS_MAP[w]);
}

/**
 * カタカナをひらがなへ変換する
 * @param {string} str
 * @returns {string}
 */
export function toHiragana(str) {
  return str.replace(/[\u30a1-\u30f6]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0x60));
}

/**
 * 漢数字またはアラビア数字文字列を整数文字列に変換する
 * @param {string} raw
 * @returns {string|null}
 */
export function kanjiNumberToInt(raw) {
  if (!raw) return null;
  const s = String(raw).normalize('NFKC').trim();
  if (/^\d+$/.test(s)) return String(Number(s));

  // 位置記法（例: 二〇九 → 209）
  let hasUnit = false;
  for (const ch of s) {
    if (KANJI_UNIT[ch]) {
      hasUnit = true;
      break;
    }
  }
  if (!hasUnit) {
    let out = '';
    for (const ch of s) {
      if (ch in KANJI_DIGIT) {
        out += String(KANJI_DIGIT[ch]);
      } else {
        return null;
      }
    }
    return out ? String(Number(out)) : null;
  }

  // 位取り記法（例: 百二十三 → 123）
  let total = 0;
  let section = 0;
  let num = 0;
  for (const ch of s) {
    if (ch in KANJI_DIGIT) {
      num = KANJI_DIGIT[ch];
    } else if (ch in KANJI_UNIT) {
      const unit = KANJI_UNIT[ch];
      if (unit === 10000) {
        section = (section + (num || 0)) * unit;
        total += section;
        section = 0;
        num = 0;
      } else {
        section += (num === 0 ? 1 : num) * unit;
        num = 0;
      }
    } else {
      return null;
    }
  }
  const result = total + section + num;
  return result > 0 || s === '〇' || s === '零' ? String(result) : null;
}

/**
 * クエリ文字列を正規化してトークンとコンパクト形式を返す
 * @param {string} q
 * @returns {{ raw: string, normalized: string, compact: string, hiragana: string, tokens: string[] }}
 */
export function normalizeQuery(q) {
  const raw = String(q ?? '');
  const normalized = foldUnits(replaceOldKanji(raw.normalize('NFKC')))
    .toLowerCase()
    .replace(/[\u3000\t\r\n]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const compact = normalized.replace(/\s+/g, '');
  const hiragana = toHiragana(normalized);

  const rawTokens = normalized.split(PARTICLE_SPLIT_RE).filter(Boolean);
  const tokens = [];
  const seen = new Set();
  for (const tok of rawTokens) {
    if (!seen.has(tok)) {
      seen.add(tok);
      tokens.push(tok);
    }
  }

  return { raw, normalized, compact, hiragana, tokens };
}

/**
 * 自然文から追加の主要語幹トークンを抽出する（例：「合筆できない」→「合筆」）
 * @param {string[]} tokens
 * @returns {string[]}
 */
function extractStemTokens(tokens) {
  const extras = [];
  const seen = new Set(tokens);
  for (const tok of tokens) {
    const stripped = tok.replace(TRAILING_NOISE_RE, '').trim();
    if (stripped && stripped.length >= 2 && stripped !== tok && !seen.has(stripped)) {
      seen.add(stripped);
      extras.push(stripped);
    }
  }
  return extras;
}

/** 文を語に切るとき、探す手がかりにならない語 */
const PHRASE_STOP = new Set([
  '場合', '必要', '不要', '方法', '内容', '理由', '意味', '可能', '違い', '条文', '何条', '自分', '全部',
  '人', '者', '誰', '何', '時', '事', '物', '所', '方', '別', '次', '他', '際', '後', '前', '中', '上', '下',
]);

/**
 * 空白を入れずに書いた文を、名詞だけの語に切る（「農地を宅地に変えたとき」→ 農地・宅地）。
 * 漢字・カタカナ・英数字の続きを 1 語とし、助詞や送りがなで切る。漢字 1 字は、動詞の頭
 * （変えた・入る）と区別するため、助詞がすぐ続くとき（池の地目）だけ拾う。
 * @param {string[]} tokens
 * @returns {string[]}
 */
export function splitPhrase(tokens) {
  const out = [];
  const re = /(?<![一-龠々])[一-龠々][きりちいめけせえみびし][一-龠々](?:[けしりえめ](?![一-龠々]))?|[一-龠々ヶァ-ヴーa-z0-9.㎡]{2,}|[一-龠々](?=[のをがは])/g;
  for (const tok of tokens) {
    const found = (tok.match(re) || []).filter((m) => !PHRASE_STOP.has(m));
    // 空白で区切って書かれた語から何も拾えないときは、黙って落とさず元の語のまま探す
    if (!found.length && tokens.length > 1 && !PHRASE_STOP.has(tok)) found.push(tok);
    for (const m of found) if (!out.includes(m)) out.push(m);
    // 「できない」は条文の「することができない」に当たる。制限を探している印なので残す
    if (/できない|できません/.test(tok) && out.length && !out.includes('できない')) out.push('できない');
  }
  return out;
}

/**
 * 文字列から2文字バイグラムSetを生成する
 * @param {string} compact
 * @returns {Set<string>}
 */
function buildBigrams(compact) {
  const set = new Set();
  if (!compact) return set;
  if (compact.length === 1) {
    set.add(compact);
    return set;
  }
  for (let i = 0; i < compact.length - 1; i++) {
    set.add(compact.slice(i, i + 2));
  }
  return set;
}

/**
 * 条番号・別表・ID形式のクエリを解析し候補配列を返す
 * @param {string} q
 * @returns {Array<{ id: string, law_key: string, no: string, annex_item?: string }>}
 */
export function parseArticleQuery(q) {
  return parseRefs(q, {});
}

/**
 * parseArticleQuery に加えて、問い合わせの全体が条番号・別表・ID の指定だけか（pure）を返す。
 * 「不登法37」は pure、「不登法37条の申請期間は」は文の中に条番号があるだけなので pure でない。
 */
export function parseArticleQueryEx(q) {
  const flags = { pure: false };
  const refs = parseRefs(q, flags);
  return { refs, pure: flags.pure && refs.length > 0 };
}

function parseRefs(q, flags) {
  const raw = String(q ?? '').normalize('NFKC').trim();
  if (!raw) return [];

  const normalized = replaceOldKanji(raw).replace(/[\s　]+/g, ' ').trim();
  // 「法47条2項とは」「規則第35を表示して」のように、条番号の後ろに付いた言葉は外して読む
  const compact = normalized.replace(/\s+/g, '').replace(REF_TAIL_RE, '');
  const results = [];
  const seen = new Set();

  const push = (cand) => {
    if (!cand || !cand.id || seen.has(cand.id)) return;
    seen.add(cand.id);
    results.push(cand);
  };

  // 1) 直接ID形式: law_key:num / annex:rei:8項 / annex:kisoku_1 / dir:... / kirokurei:... / senrei:... / hanrei:...
  const directAnnexRei = compact.match(/^annex:rei:([0-9〇零一二三四五六七八九十百壱弐参拾]+)(?:項)?$/i);
  if (directAnnexRei) {
    const n = kanjiNumberToInt(directAnnexRei[1]);
    if (n) {
      push({ id: `annex:rei:${n}項`, law_key: 'futoki_rei', no: `${n}項`, annex_item: `${n}項` });
      flags.pure = true;
      return results;
    }
  }
  if (/^(?:annex:[a-z0-9_]+|dir:[a-z0-9_]+:[0-9]+|kirokurei:[0-9]+|senrei:.+|hanrei:[0-9]+)$/i.test(compact)) {
    const prefix = compact.split(':')[0];
    const rest = compact.slice(prefix.length + 1);
    push({ id: compact, law_key: prefix, no: rest });
    flags.pure = true;
    return results;
  }
  const directLawMatch = compact.match(/^([a-z_]+):([0-9]+(?:[_-][0-9]+|の[0-9]+)?)$/i);
  if (directLawMatch) {
    const lawKey = directLawMatch[1].toLowerCase();
    const no = directLawMatch[2].replace(/の|-/g, '_');
    if (KNOWN_LAW_KEYS.has(lawKey)) {
      push({ id: `${lawKey}:${no}`, law_key: lawKey, no });
      flags.pure = true;
      return results;
    }
  }

  // 2) 不登令別表形式: 令別表8 / 不登令別表8項 / 別表8 / 別表第8項
  const reiAnnexMatch = compact.match(/(?:不動産登記令|不登令|令)?別表(?:第)?([0-9〇零一二三四五六七八九十百壱弐参拾]+)(?:項)?/);
  if (reiAnnexMatch && !/(?:規則|不登規|登録免許税)/.test(compact)) {
    const n = kanjiNumberToInt(reiAnnexMatch[1]);
    if (n) {
      push({ id: `annex:rei:${n}項`, law_key: 'futoki_rei', no: `${n}項`, annex_item: `${n}項` });
      if (reiAnnexMatch[0].length === compact.length) flags.pure = true;
    }
  }

  // 規則別表・登録免許税法別表
  const kisokuAnnexMatch = compact.match(/(?:不動産登記規則|不登規則|不登規|規則)別表(?:第)?([0-9〇零一二三四五六七八九十壱弐参拾]+)/);
  if (kisokuAnnexMatch) {
    const n = kanjiNumberToInt(kisokuAnnexMatch[1]);
    if (n) {
      push({ id: `annex:kisoku_${n}`, law_key: 'futoki_kisoku', no: `別表${n}`, annex_item: `別表${n}` });
      if (kisokuAnnexMatch[0].length === compact.length) flags.pure = true;
    }
  }
  // 規則の別記の様式（図面の用紙の第一号〜第三号だけを載せている）。「第四号の二」や準則の別記とは取り違えない
  const yoshikiMatch = compact.match(/(?:不動産登記規則|不登規則|不登規|規則)?別記(?:第)?([1-3１-３一二三])号(?!の[二三四五六2-6２-６])(?:の?様式)?/);
  if (yoshikiMatch && !/準則/.test(compact)) {
    const n = kanjiNumberToInt(yoshikiMatch[1]);
    if (n) {
      push({ id: `annex:kisoku_yoshiki_${n}`, law_key: 'futoki_kisoku', no: `別記${n}`, annex_item: `別記${n}` });
      if (yoshikiMatch[0].length === compact.length) flags.pure = true;
    }
  }
  const tourokuAnnexMatch = compact.match(/(?:登録免許税法|登録免許税|登免税)別表(?:第)?([0-9〇零一二三四五六七八九十壱弐参拾]+)/);
  if (tourokuAnnexMatch) {
    const n = kanjiNumberToInt(tourokuAnnexMatch[1]);
    if (n) {
      push({ id: `annex:torokumenkyo_${n}`, law_key: 'touroku', no: `別表${n}`, annex_item: `別表${n}` });
      if (tourokuAnnexMatch[0].length === compact.length) flags.pure = true;
    }
  }

  // 3) 略称＋条番号（例: 不登法37, 法37条, 法37条の2, 規則93, 準則68, 民法209, 区分22）
  const numPattern = '([0-9〇零一二三四五六七八九十百千壱弐参拾]+)';
  const branchPattern = '(?:(?:の|_|-)([0-9〇零一二三四五六七八九十壱弐参拾]+))?';

  for (const alias of SORTED_ALIAS_KEYS) {
    if (!compact.startsWith(alias)) continue;
    const rest = compact.slice(alias.length);
    // 「令別表8」など別表指定は上で拾っているためスキップ
    if (rest.startsWith('別表')) continue;
    const re = new RegExp(`^第?${numPattern}(?:条${branchPattern}|${branchPattern})(?:第?[0-9〇零一二三四五六七八九十]+項)?$`);
    const m = rest.match(re);
    if (!m) continue;
    const mainNo = kanjiNumberToInt(m[1]);
    if (!mainNo) continue;
    const branchRaw = m[2] || m[3] || null;
    const branchNo = branchRaw ? kanjiNumberToInt(branchRaw) : null;
    const no = branchNo ? `${mainNo}_${branchNo}` : mainNo;
    const lawKey = LAW_ALIASES[alias];
    push({ id: `${lawKey}:${no}`, law_key: lawKey, no });
    flags.pure = true;
    break;
  }

  // 4) 文章中に「不登法37条」などが埋め込まれている場合の補完
  if (results.length === 0) {
    for (const alias of SORTED_ALIAS_KEYS) {
      if (alias.length < 2) continue; // 1文字略称の誤爆防止
      const idx = compact.indexOf(alias);
      if (idx === -1) continue;
      const after = compact.slice(idx + alias.length);
      if (after.startsWith('別表')) continue;
      const m = after.match(new RegExp(`^第?${numPattern}条${branchPattern}`));
      if (!m) continue;
      const mainNo = kanjiNumberToInt(m[1]);
      if (!mainNo) continue;
      const branchNo = m[2] ? kanjiNumberToInt(m[2]) : null;
      const no = branchNo ? `${mainNo}_${branchNo}` : mainNo;
      const lawKey = LAW_ALIASES[alias];
      push({ id: `${lawKey}:${no}`, law_key: lawKey, no });
      break;
    }
  }

  return results;
}

/**
 * 同義語リストを正規化して高速参照用エントリへ変換する
 * @param {Array<{ term: string, aliases: string[] }>} synonyms
 */
function compileSynonyms(synonyms) {
  if (!Array.isArray(synonyms)) return [];
  return synonyms.map((entry) => {
    const seen = new Set();
    const compile = (words) => {
      const out = [];
      for (const t of words) {
        const nt = normalizeQuery(t).compact;
        if (!nt || seen.has(nt)) continue;
        seen.add(nt);
        out.push({ raw: t, norm: nt, hira: toHiragana(nt) });
      }
      return out;
    };
    const normTerms = compile([entry.term, ...(Array.isArray(entry.aliases) ? entry.aliases : [])].filter(Boolean));
    // 関連する言葉（承役地 など）。同じ語としては探さず、候補と、近いものを探すときの弱い手がかりにだけ使う
    const related = compile((Array.isArray(entry.related) ? entry.related : []).filter(Boolean));
    return {
      term: entry.term,
      termNorm: normalizeQuery(entry.term).compact,
      aliases: Array.isArray(entry.aliases) ? entry.aliases : [],
      entries: normTerms,
      related,
    };
  });
}

/**
 * トークン配列およびクエリ文字列から同義語を展開する
 * 直接一致を最優先し、同義語一致は低重み情報として返す
 * @param {string[]} tokens
 * @param {Array<{ term: string, aliases: string[] }>} synonyms
 * @param {string} [rawQueryCompact]
 * @returns {{ directTokens: string[], expandedTerms: string[], groups: Array<{ term: string, score: number, aliases: string[] }> }}
 */
export function expandSynonyms(tokens, synonyms, rawQueryCompact = '') {
  const cleanTokens = Array.isArray(tokens)
    ? tokens.map((t) => normalizeQuery(t).compact).filter(Boolean)
    : [];
  const queryCompact = rawQueryCompact
    ? normalizeQuery(rawQueryCompact).compact
    : cleanTokens.join('');
  const { directTokens, expandedTerms, groups } = expandSynonymsCached(cleanTokens, compileSynonyms(synonyms), queryCompact);
  return { directTokens, expandedTerms, groups };
}

/**
 * search_index.json 用の前処理キャッシュを取得（なければ生成して WeakMap に保持）
 * @param {{ items: Array<object>, synonyms?: Array<object> }} index
 */
function getIndexCache(index) {
  let cached = INDEX_CACHE.get(index);
  if (cached) return cached;

  const items = Array.isArray(index?.items) ? index.items : [];
  const itemById = new Map();
  const entries = new Array(items.length);

  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    const isFirst = !itemById.has(item.id);
    if (isFirst) {
      itemById.set(item.id, item);
    }
    // 一覧に出す抜き出しを持たない項目（法令・準則・通達）は、本文の頭から作る
    if ((item.snippet === undefined || item.snippet === null) && typeof item.search_text === 'string') {
      const at = Number(item.body_at) || 0;
      item.snippet = item.search_text.slice(at, at + SNIPPET_LEN);
    }

    const norm = (v) => foldUnits(replaceOldKanji(String(v || '').normalize('NFKC'))).toLowerCase();
    const titleNorm = norm(item.title);
    const tagsNorm = Array.isArray(item.tags) ? norm(item.tags.join(' ')) : '';
    const snippetNorm = norm(item.snippet);
    const searchNorm = norm(item.search_text);
    const titleCompact = titleNorm.replace(/\s+/g, '');
    const snippetCompact = snippetNorm.replace(/\s+/g, '');
    const searchCompact = searchNorm.replace(/\s+/g, '');
    const lawNameCompact = replaceOldKanji(String(item.law_name || '').normalize('NFKC'))
      .toLowerCase()
      .replace(/\s+/g, '');

    entries[i] = {
      item,
      isFirst,
      idLower: String(item.id || '').toLowerCase(),
      titleNorm,
      titleCompact,
      titleHira: toHiragana(titleCompact),
      titleBigrams: buildBigrams(titleCompact),
      tagsCompact: tagsNorm.replace(/\s+/g, ''),
      snippetCompact,
      searchCompact,
      lawNameCompact,
    };
  }

  cached = {
    entries,
    itemById,
    compiledSynonyms: compileSynonyms(index?.synonyms || []),
    main: index?.shuyou ? compileMain(index.shuyou) : null,
  };
  INDEX_CACHE.set(index, cached);
  return cached;
}

/**
 * 事前コンパイル済み同義語キャッシュを使って高速に同義語展開を行う
 */
function expandSynonymsCached(tokens, compiledSynonyms, queryCompact) {
  const cleanTokens = tokens.filter(Boolean);
  const stems = extractStemTokens(cleanTokens);
  const allDirect = [...cleanTokens, ...stems];
  const directSet = new Set(allDirect);
  const queryHira = toHiragana(queryCompact);

  const expandedMap = new Map();
  const groups = [];

  for (const group of compiledSynonyms) {
    let hitCount = 0;
    let exactHit = false;
    let matchedChars = 0;

    for (const ent of group.entries) {
      if (directSet.has(ent.norm)) {
        exactHit = true;
        hitCount += 2;
        matchedChars += ent.norm.length;
        continue;
      }
      if (ent.norm.length >= 2) {
        if (queryCompact.includes(ent.norm) || queryHira.includes(ent.hira)) {
          hitCount += 1.5;
          matchedChars += ent.norm.length;
          continue;
        }
        for (const dt of allDirect) {
          if (dt.length >= 2 && dt.includes(ent.norm)) {
            hitCount += 1;
            matchedChars += ent.norm.length;
            break;
          }
          if (dt.length >= 3 && ent.norm.includes(dt)) {
            hitCount += 0.6;
            matchedChars += dt.length;
            break;
          }
        }
      }
    }

    const add = (list, w) => {
      for (const ent of list) {
        if (directSet.has(ent.norm)) continue;
        if (ent.norm.length < 2) continue; // 1文字の汎用展開語（「法」等）によるノイズ防止
        const prev = expandedMap.get(ent.norm);
        if (!prev || w > prev.weight) {
          expandedMap.set(ent.norm, { raw: ent.raw, norm: ent.norm, weight: w });
        }
      }
    };
    if (hitCount > 0) {
      const groupScore = hitCount + (exactHit ? 1 : 0) + Math.min(2, matchedChars / 8);
      groups.push({ term: group.term, score: groupScore, aliases: group.aliases });
      const w = Math.min(1.0, groupScore / 4);
      add(group.entries, w);
      add(group.related, w * RELATED_WEIGHT);
    } else if (group.related.some((ent) => directSet.has(ent.norm))) {
      groups.push({ term: group.term, score: 1, aliases: group.aliases });
      add(group.entries, RELATED_WEIGHT);
    }
  }

  groups.sort((a, b) => b.score - a.score);
  const topExpanded = [...expandedMap.values()]
    .sort((a, b) => b.weight - a.weight)
    .slice(0, 24);

  return {
    directTokens: allDirect,
    expandedEntries: topExpanded,
    expandedTerms: topExpanded.map((e) => e.raw),
    groups: groups.slice(0, 6),
  };
}

/**
 * 問い合わせの各語に、言い換えの候補（同義語辞書）を結び付ける。
 * 結び付けるのは、語（または語幹）が辞書の語そのものであるとき、辞書の語が語の大半（6割以上）を
 * 占めるとき、辞書の語が複数の語にまたがって問い合わせに入っているとき。
 * 語の一部がたまたま辞書の語を含むだけ（「不登法37条の申請期間」と「不登法」）では結び付けない。
 */
function attachSynonyms(tokInfos, compiledSynonyms, queryCompact) {
  const queryForms = new Set();
  for (const t of tokInfos) for (const f of t.forms) queryForms.add(f);

  for (const group of compiledSynonyms) {
    const hit = new Set();
    for (const ent of group.entries) {
      if (ent.norm.length < 2) continue;
      for (let i = 0; i < tokInfos.length; i++) {
        const t = tokInfos[i];
        if (t.refIds) continue; // 条番号を指す語（「不登法37」）は言い換えない
        for (const cand of t.forms) {
          if (cand === ent.norm || (cand.includes(ent.norm) && ent.norm.length >= cand.length * 0.6)) {
            hit.add(i);
          }
        }
      }
      if (tokInfos.length >= 2 && queryCompact.includes(ent.norm)) {
        for (let i = 0; i < tokInfos.length; i++) {
          if (!tokInfos[i].refIds && ent.norm.includes(tokInfos[i].tok)) hit.add(i);
        }
      }
    }
    // 関連する言葉は候補として返すだけ（その語で当たったことにはしない）
    for (let i = 0; i < tokInfos.length; i++) {
      const t = tokInfos[i];
      if (hit.has(i)) t.rel.push(...group.related.map((ent) => ent.raw));
      else if (!t.refIds && group.related.some((ent) => t.forms.includes(ent.norm))) t.rel.push(group.term);
    }
    for (const i of hit) {
      const t = tokInfos[i];
      for (const ent of group.entries) {
        // 問い合わせに入っている別の語（「屋根裏 1.5m」の 1.5m）を、この語の言い換えには使わない
        if (ent.norm.length < 2 || queryForms.has(ent.norm)) continue;
        if (!t.syn.some((x) => x.norm === ent.norm)) t.syn.push({ norm: ent.norm, raw: ent.raw });
      }
    }
  }
}

/**
 * 正規化して空白を除いた語（needle）が、元の文字列のどこにあるかを返す。
 * 検索は正規化した文字列で行うので、画面に出す文字列での位置を引き直すのに使う。
 */
function locateInText(text, needle, from = 0) {
  if (!text || !needle) return null;
  const starts = [];
  const ends = [];
  let compact = '';
  for (let i = from; i < text.length;) {
    // 単位の語は、検索側と同じ記号に置き換えて 1 かたまりとして扱う
    let unit = null;
    for (const [word, sym] of UNIT_WORDS) {
      if (text.startsWith(word, i)) {
        unit = [word, sym];
        break;
      }
    }
    const src = unit ? unit[0] : String.fromCodePoint(text.codePointAt(i));
    const norm = unit ? unit[1] : replaceOldKanji(src.normalize('NFKC')).toLowerCase();
    for (const c of norm) {
      if (/\s/.test(c)) continue;
      compact += c;
      starts.push(i);
      ends.push(i + src.length);
    }
    i += src.length;
  }
  const p = compact.indexOf(needle);
  if (p === -1) return null;
  return { start: starts[p], end: ends[p + needle.length - 1] };
}

/**
 * 当たった語が本文の後ろの方にあるとき、その前後を抜き出す（頭の抜き出しに語が見えていればそのまま）。
 * @returns {{ snippet: string, hit: string|null }}
 */
function buildHitSnippet(item, needles) {
  const head = item.snippet || '';
  const text = typeof item.search_text === 'string' ? item.search_text : '';
  if (!needles.length || !text) return { snippet: head, hit: null };
  const hasBody = item.body_at !== undefined && item.body_at !== null;
  const at = hasBody ? Number(item.body_at) || 0 : 0;
  // 頭の抜き出しに見えていない語があれば、その語の前後を出す（見えている語は頭のままで分かる）
  let headHit = null;
  for (const needle of needles) {
    const inHead = locateInText(head, needle);
    if (inHead) {
      if (!headHit) headHit = head.slice(inHead.start, inHead.end);
      continue;
    }
    if (!hasBody) continue; // 抜き出しを別に持つ種別（別表・記録例・先例・判例）は頭のまま
    const pos = locateInText(text, needle, at);
    if (!pos) continue;
    const start = Math.max(at, pos.start - 50);
    const end = Math.min(text.length, start + SNIPPET_LEN);
    return {
      snippet: `${start > at ? '…' : ''}${text.slice(start, end)}${end < text.length ? '…' : ''}`,
      hit: text.slice(pos.start, pos.end),
    };
  }
  if (headHit) return { snippet: head, hit: headHit };
  return { snippet: head, hit: null };
}

// ---------------------------------------------------------------------------
// 言葉ごとの「最初に見せる条文」（data/shuyou_jobun.txt）
// ---------------------------------------------------------------------------

/** 探す手がかりにならない添え言葉。表の言葉とこれだけの問い合わせなら、表の条文をいちばん上に出す */
const SIDE_WORDS = [
  '登記', '登記法', '不動産', '不動産登記', '不動産登記法', '不動産登記令', '不動産登記規則', '不動産登記事務取扱手続準則',
  '不登法', '準則', '規則', '民法', '区分所有法', '土地区画整理', '区画整理', '土地区画整理法', '法律', '法令', '条文', '根拠', '根拠条文', '規定', '何条',
  '土地', '建物', '申請', '意味', '定義', '違い', '区別', '比較', '関係', '一覧', '種類', '基準', '計算', '計算方法', '効力', '効果', '内容', '目的', '場合', '必要',
  '法務局', '登記簿', '司法書士', 'オンライン', 'インターネット', 'ネット', '自分', '費用', '料金', '相場', '見本', 'サンプル', '雛形', 'ひな形', '記載例',
  '書式', '様式', '不要', '算入', '現況', '新旧', '改正', '制度', 'ルール', '注意点', 'ポイント', '詳細', '違',
  '解説', '説明', '簡単', '具体例', '例', '事例', '典型例', '範囲', '読み方', '覚え方', '場所', '取得', '事由', '理由', '原因', '登記原因', '付け方', '決め方', '調べ方',
  '教', '知', '何', '時', '人', '者', '言', '分', '書', '出', '入', '次', '問', '行', '使', '見', '表示',
];

/** 表の言葉と問い合わせを比べる形（空白と「の」を除く） */
const mainKey = (s) => normalizeQuery(s).compact.replace(/の/g, '');

function compileMain(table) {
  const vocab = new Map(); // 言葉 → { topic, subs, classes, side }
  const at = (w) => {
    const k = mainKey(w);
    if (!vocab.has(k)) vocab.set(k, { key: k, topic: null, classes: [], side: false });
    return vocab.get(k);
  };
  for (const w of SIDE_WORDS) at(w).side = true;
  for (const [name, words] of Object.entries(table.classes || {})) for (const w of words) at(w).classes.push(name);
  const topics = (table.topics || []).map((t) => ({
    ids: t.ids,
    weak: Boolean(t.weak),
    keys: t.w.map(mainKey),
    subs: (t.sub || []).map((s) => ({ cls: s.c || null, keys: (s.w || []).map(mainKey), ids: s.ids })),
  }));
  (table.topics || []).forEach((t, i) => {
    for (const w of t.w) at(w).topic = topics[i];
    for (const s of t.sub || []) for (const w of s.w || []) at(w);
  });
  let longest = 0;
  for (const k of vocab.keys()) longest = Math.max(longest, k.length);
  return { vocab, longest };
}

/** 問い合わせを、表にある言葉へ長いものから順に切る。表に無い漢字・カタカナ・英数字は rest に残る */
function cutByVocab(words, { vocab, longest }) {
  const text = words.map(mainKey).join('');
  const edges = new Set([0]); // 空白の所
  const joints = new Set(); // 「の」があった所（「合併の妨げ」の妨は、合併に続く字ではない）
  let n = 0;
  for (const w of words) {
    for (const part of w.split('の')) joints.add(n += part.length);
    edges.add(n);
  }
  const solid = (c) => Boolean(c) && /[一-龠々ァ-ヶーa-z0-9]/.test(c);
  const segs = [];
  let rest = 0;
  // 表に無い 1 字が前後に付いた言葉は、別の言葉の一部とみて数えない（占有権＋原、未＋成年後見人）
  // （「筆界特定の時」「甲建物」のような添え字は別）
  const loose = (c) => '時際等後前中的風者違無有各同全両他甲乙丙'.includes(c);
  let run = 0;
  let last = null;
  const endRun = () => {
    if (run === 1 && last) segs.splice(segs.indexOf(last), 1);
    last = null;
  };
  for (let i = 0; i < text.length;) {
    let hit = null;
    for (let len = Math.min(longest, text.length - i); len >= 1 && !hit; len--) {
      const seg = vocab.get(text.slice(i, i + len));
      if (!seg) continue;
      // 空白をまたぐときは、語の頭から語の終わりまで（「土地 目的」を「地目」と読まない）
      let crosses = false;
      for (let k = i + 1; k < i + len; k++) if (edges.has(k)) crosses = true;
      if (crosses && !(edges.has(i) && edges.has(i + len))) continue;
      // 1 字の言葉は、前後が別の漢字などに続いていないときだけ
      if (len === 1 && ((!edges.has(i) && solid(text[i - 1])) || (!edges.has(i + 1) && solid(text[i + 1])))) continue;
      hit = seg;
    }
    if (hit) {
      const glued = run === 1 && !edges.has(i) && !joints.has(i);
      if (run) endRun();
      run = 0;
      if (!(glued && hit.topic)) segs.push(hit);
      last = hit.topic && !glued ? hit : null;
      i += hit.key.length;
      if (edges.has(i) || joints.has(i)) last = null;
    } else {
      if (solid(text[i])) {
        rest++;
        run += loose(text[i]) ? 0 : 1;
      }
      if (!solid(text[i]) || edges.has(i + 1)) {
        endRun();
        run = 0;
      }
      i++;
    }
  }
  return { segs, rest };
}

/**
 * 問い合わせの言葉に決めてある「最初に見せる条文」を引く。
 * @returns {{ ids: string[], sure: boolean }|null} sure は、問い合わせが表の言葉と添え言葉だけでできているとき
 */
function pickMain(main, nq) {
  const tokens = nq.tokens.map((t) => normalizeQuery(t).compact).filter((t) => mainKey(t));
  if (!main || !tokens.length) return null;
  // 「滅失 建物」のように、語の順が逆でも読めるようにする
  const orders = tokens.length > 1 && tokens.length <= 3 ? [tokens, [...tokens].reverse()] : [tokens];
  let cut = null;
  for (const order of orders) {
    const c = cutByVocab(order, main);
    c.size = c.segs.reduce((a, s) => a + (s.topic ? s.key.length ** 2 : 0), 0);
    if (!cut || c.rest < cut.rest || (c.rest === cut.rest && c.size > cut.size)) cut = c;
  }
  const topicSegs = [...new Set(cut.segs.filter((s) => s.topic))];
  if (!topicSegs.length) return null;
  // 書かれた言葉と、表で同じ行にある言い方（土地分筆 → 分筆）。どの言葉から来たかを覚えておく
  const keys = new Map();
  for (const s of cut.segs) for (const k of s.topic ? s.topic.keys : []) keys.set(k, s);
  for (const s of cut.segs) keys.set(s.key, s);
  const classes = new Set(cut.segs.flatMap((s) => s.classes));

  // 主になる言葉ごとに、並べて書かれた言葉に当たる行を探す
  let picks = topicSegs.map((seg) => {
    const used = new Set();
    const byWord = seg.topic.subs.filter((s) => {
      const hits = s.keys.filter((k) => keys.has(k) && keys.get(k) !== seg);
      for (const k of hits) used.add(keys.get(k).key);
      return hits.length > 0;
    });
    const byClass = seg.topic.subs.filter((s) => s.cls && classes.has(s.cls));
    // 「合筆 登記識別情報」の登記識別情報のように、書類などの分類として読んだ言葉
    for (const s of byClass) for (const x of cut.segs) if (x !== seg && x.classes.includes(s.cls)) used.add(x.key);
    return { seg, used, byWord, byClass };
  });
  // ほかの言葉の行で使われた言葉（「合筆 抵当権」の抵当権）は、主になる言葉から外す
  const drop = new Set();
  for (const p of picks) {
    if (drop.has(p.seg)) continue;
    for (const q of picks) if (q !== p && p.used.has(q.seg.key) && !drop.has(p.seg)) drop.add(q.seg);
  }
  picks = picks.filter((p) => !drop.has(p.seg));
  // 交互に並べる（並べて書かれた言葉と書類などの分類、比べている 2 つの言葉）
  const weave = (lists) => {
    const out = [];
    const longest = Math.max(...lists.map((l) => l.length));
    for (let i = 0; i < longest; i++) for (const l of lists) if (l[i] && !out.includes(l[i])) out.push(l[i]);
    return out;
  };
  const lists = picks.map((p) => [...new Set([...weave([p.byWord.flatMap((s) => s.ids), p.byClass.flatMap((s) => s.ids)]), ...p.seg.topic.ids])]);
  // 「区分建物」「抵当権」のような広い言葉の条文は後ろに回す。登録免許税は、手続の条文より先に出す
  const group = (n) => weave(lists.filter((_, i) => rank(picks[i]) === n).concat([[]]));
  const rank = (p) => (p.seg.classes.includes('税') ? 0 : p.byWord.length || p.byClass.length ? 1 : p.seg.topic.weak ? 3 : 2);
  const ids = [...new Set([0, 1, 2, 3].flatMap(group))];
  return { ids: ids.slice(0, Math.max(4, Math.min(6, lists.length * 2))), sure: cut.rest === 0, words: picks.map((p) => p.seg.key) };
}

/**
 * 六法インデックスの検索。
 *
 * 結果に入るのは次の順で、上の段に 1 件でもあれば下の段は出さない。
 *   1. 条番号・別表・ID だけの問い合わせ（「不登法37」）… その条だけ
 *   2. 問い合わせの語が全部当たる項目（exact）。5 件（同じ通達の項は合わせて 1 件）に満たないときは、同義語辞書の語で
 *      当たる項目（synonym）を上位 30 件まで後ろに足す。辞書は言い換えだけでなく関連語も
 *      まとめているので（調査士報告方式 → 電子申請 など）、語そのものの当たりが十分あるときは
 *      足さず、関連語は expandedTerms で返すだけにする
 *      語そのものの当たりが 1 件も無いときは、空白なしの文を語に切って引き直す（切った語は splitTerms）
 *   3. どれも無いときだけ、一部の語・似た字面で近いもの（fuzzy）を上位だけ
 * 以前は 1 語でも当たるか字面が似ていれば数に入れていたので、「不登法37」で 600 件を超えていた。
 *
 * @param {{ items: Array<object>, synonyms?: Array<object> }} index
 * @param {string} query
 * @param {{ scope?: string|string[], law_key?: string|null, limit?: number, only?: string }} [options]
 *   scope は探す範囲、only は当たったものの中から 1 種類だけを出すしぼり込み
 * @returns {{ query: string, parsedRefs: object[], expandedTerms: string[], total: number,
 *   mode: 'ref'|'match'|'fuzzy'|'none', counts: { exact: number, synonym: number, fuzzy: number }, results: object[] }}
 */
export function searchRoppo(index, query, options = {}) {
  const { scope = 'all', law_key = null, limit = 20 } = options || {};
  const maxLimit = Math.max(1, Math.min(200, Number(limit) || 20));
  const emptyCounts = { exact: 0, synonym: 0, fuzzy: 0 };

  const nq = normalizeQuery(query);
  if (!nq.compact) {
    return { query: nq.raw, parsedRefs: [], expandedTerms: [], total: 0, mode: 'none', counts: emptyCounts, results: [] };
  }

  const cache = getIndexCache(index);
  const refInfo = parseArticleQueryEx(nq.raw);
  const parsedRefs = refInfo.refs;
  const refIdSet = new Set(parsedRefs.map((r) => r.id.toLowerCase()));

  // scope 判定（文字列または配列）
  let scopeSet = null;
  if (Array.isArray(scope)) {
    const cleaned = scope.filter((s) => s && s !== 'all');
    if (cleaned.length > 0) scopeSet = new Set(cleaned);
  } else if (typeof scope === 'string' && scope !== 'all' && scope.trim() !== '') {
    scopeSet = new Set([scope.trim()]);
  }
  const inScope = (item) => (!scopeSet || scopeSet.has(item.type)) && (!law_key || item.law_key === law_key);

  const toResult = (item, score, matchReason, match) => ({
    id: item.id,
    type: item.type,
    shard: item.shard,
    law_key: item.law_key,
    law_name: item.law_name,
    num: item.num,
    title: item.title,
    snippet: item.snippet,
    // 今の扱いが先例と違うときの注。一覧だけ見て古い扱いを答えないように、検索結果にも付ける
    ...(item.status_note ? { status_note: item.status_note } : {}),
    tags: item.tags || [],
    tested_count: item.tested_count || 0,
    core_rank: item.core_rank ?? 3,
    score: Math.round(score * 100) / 100,
    matchReason,
    match,
  });

  // 1) 条番号・別表・ID だけの問い合わせは、その条だけ返す（関連は開いた先の相互参照に出る）
  if (refInfo.pure) {
    const results = [];
    for (const ref of parsedRefs) {
      const item = cache.itemById.get(ref.id);
      if (item && inScope(item)) results.push(toResult(item, 1000, '条番号・ID一致', 'ref'));
    }
    return {
      query: nq.raw,
      parsedRefs,
      expandedTerms: [],
      total: results.length,
      mode: results.length ? 'ref' : 'none',
      counts: emptyCounts,
      results: results.slice(0, maxLimit),
    };
  }

  // 問い合わせの語ごとの情報（語幹・条番号の指定・法令の略称・言い換え）
  const tokInfos = nq.tokens.map((tok) => {
    const stem = tok.replace(TRAILING_NOISE_RE, '').trim();
    const forms = [tok];
    if (stem && stem.length >= 2 && stem !== tok) forms.push(stem);
    // 法令は「滅失の登記」、ふだんの言い方は「滅失登記」。どちらでも当たるようにする
    const toki = /^([一-龠々]{2,})登記$/.exec(tok);
    if (toki) forms.push(`${toki[1]}の登記`);
    const tokRef = parseArticleQueryEx(tok);
    return {
      tok,
      forms,
      refIds: tokRef.pure ? new Set(tokRef.refs.map((r) => r.id.toLowerCase())) : null,
      lawKey: Object.prototype.hasOwnProperty.call(LAW_ALIASES, tok) ? LAW_ALIASES[tok] : null,
      syn: [],
      rel: [],
    };
  });
  attachSynonyms(tokInfos, cache.compiledSynonyms, nq.compact);

  // 近いものを探す段（3）と並び順の点に使う、ゆるい同義語展開
  const expanded = expandSynonymsCached(nq.tokens, cache.compiledSynonyms, nq.compact);
  const directTokens = expanded.directTokens;
  const expandedEntries = expanded.expandedEntries;
  // 同義語展開語に含まれる条番号参照（例: "農転" → "農地法4条" → nochi:4）も軽くブーストする
  const expandedRefIdSet = new Set();
  for (const se of expandedEntries) {
    const refs = parseArticleQuery(se.raw);
    for (const r of refs) expandedRefIdSet.add(r.id.toLowerCase());
  }
  const queryBigrams = buildBigrams(nq.compact);
  const queryBigramArr = [...queryBigrams];
  const queryHira = nq.hiragana.replace(/\s+/g, '');

  const strict = [];
  const loose = [];

  for (let i = 0; i < cache.entries.length; i++) {
    const ent = cache.entries[i];
    const item = ent.item;
    if (!ent.isFirst || !inScope(item)) continue;

    const refHit = refIdSet.has(ent.idLower);
    // 文をばらして引き直すときは、先例は件名と要旨だけを見る（長い全文に語が散らばって当たるのを数えない）
    const hay = options._split && item.type === 'senrei'
      ? (needle) => ent.titleCompact.includes(needle) || ent.snippetCompact.includes(needle) || ent.tagsCompact.includes(needle)
      : (needle) => ent.titleCompact.includes(needle) || ent.tagsCompact.includes(needle) || ent.searchCompact.includes(needle);

    // --- 語が全部当たるか（当たり方: 語そのもの / 言い換え）
    let allDirect = true;
    let allAny = true;
    const needles = [];
    for (let t = 0; t < tokInfos.length; t++) {
      const ti = tokInfos[t];
      let found = null;
      if (ti.refIds && ti.refIds.has(ent.idLower)) found = '';
      else if (ti.lawKey && item.law_key === ti.lawKey) found = '';
      if (found === null && !(ti.lawKey && ti.tok.length < 2)) {
        for (const form of ti.forms) {
          if (hay(form)) { found = form; break; }
        }
      }
      if (found !== null) {
        if (found) needles.push(found);
        continue;
      }
      allDirect = false;
      const viaSyn = ti.syn.find((x) => hay(x.norm));
      if (viaSyn) needles.push(viaSyn.norm);
      else allAny = false;
    }
    const tier = refHit || allDirect ? 'exact' : allAny ? 'synonym' : null;

    // --- 並び順の点
    let score = 0;
    const reasons = [];

    if (refHit) {
      score += 1000;
      reasons.push('条番号・ID一致');
    }

    // クエリ全体一致
    if (ent.titleCompact === nq.compact) {
      score += 220;
      reasons.push('タイトル完全一致');
    } else if (nq.compact.length >= 2 && ent.titleCompact.includes(nq.compact)) {
      score += 90;
      reasons.push('タイトル一致');
    }
    if (nq.compact.length >= 2 && ent.searchCompact.includes(nq.compact)) {
      score += 40;
      if (!reasons.includes('タイトル一致')) reasons.push('本文一致');
    }

    // 直接トークン一致（title > tags > 本文の頭 > 本文）
    let directHits = 0;
    for (let t = 0; t < directTokens.length; t++) {
      const tok = directTokens[t];
      if (!tok) continue;
      let hit = false;
      if (ent.titleCompact.includes(tok)) {
        score += 38;
        hit = true;
      } else if (ent.tagsCompact.includes(tok)) {
        score += 26;
        hit = true;
      } else if (ent.snippetCompact.includes(tok)) {
        score += 20;
        hit = true;
      } else if (ent.searchCompact.includes(tok)) {
        // 先例の全文（照会文や昔の様式の説明まで入って長い）の中だけの当たりは軽く見る
        score += item.type === 'senrei' ? 8 : 14;
        hit = true;
      } else if (tok.length >= 2) {
        const th = toHiragana(tok);
        if (ent.titleHira.includes(th)) {
          score += 22;
          hit = true;
        }
      }
      if (hit) {
        directHits++;
        // 本文に何度も出てくる項目を少し上げる（長い条で 1 回触れているだけのものと分ける）
        // 先例は全文が長く、それだけで回数が増えるので、件名と要旨の範囲で数える
        if (tok.length >= 2) {
          const field = item.type === 'senrei' ? ent.titleCompact + ent.snippetCompact : ent.searchCompact;
          let count = 0;
          let from = field.indexOf(tok);
          while (from !== -1 && count < 6) {
            count++;
            from = field.indexOf(tok, from + tok.length);
          }
          if (count > 1) score += (count - 1) * 2.5;
        }
      }
    }
    for (const ti of tokInfos) {
      if (ti.lawKey && item.law_key === ti.lawKey) {
        score += 30;
        if (!reasons.includes('法令名一致')) reasons.push('法令名一致');
      }
    }
    if (directHits > 0) {
      if (directHits >= nq.tokens.length && nq.tokens.length >= 2 && allDirect) {
        score += 45;
        reasons.push('全語一致');
      } else if (!reasons.includes('タイトル一致') && !reasons.includes('本文一致')) {
        reasons.push('語句一致');
      }
    }

    // 同義語一致（直接一致より低重み）
    let synScore = 0;
    if (expandedRefIdSet.has(ent.idLower)) synScore += 44;
    for (let s = 0; s < expandedEntries.length; s++) {
      const se = expandedEntries[s];
      const w = se.weight;
      if (ent.titleCompact.includes(se.norm)) {
        synScore += 28 * w;
      } else if (ent.tagsCompact.includes(se.norm)) {
        synScore += 18 * w;
      } else if (ent.snippetCompact.includes(se.norm)) {
        synScore += 14 * w;
      } else if (ent.searchCompact.includes(se.norm)) {
        synScore += 9 * w;
      }
    }
    if (synScore > 0) {
      score += Math.min(110, synScore);
      reasons.push(expanded.groups[0] ? `関連語(${expanded.groups[0].term})` : '関連語一致');
    }

    // 文字バイグラム類似度（送りがな・誤字・語順の揺れ）
    let bigramHit = false;
    if (queryBigramArr.length >= 2 && (score > 0 || nq.compact.length >= 3)) {
      let titleBg = 0;
      let bodyBg = 0;
      for (let b = 0; b < queryBigramArr.length; b++) {
        const bg = queryBigramArr[b];
        if (ent.titleBigrams.has(bg)) titleBg++;
        if (ent.searchCompact.includes(bg)) bodyBg++;
      }
      const titleRatio = titleBg / queryBigramArr.length;
      const bodyRatio = bodyBg / queryBigramArr.length;
      // 本文は全部入っているので、長い条ほど字面が偶然重なる。本文側は 6 割以上でだけ拾う
      if (titleRatio >= 0.4 || bodyRatio >= 0.6) {
        score += titleRatio * 28 + bodyRatio * 18;
        bigramHit = true;
        if (reasons.length === 0) reasons.push('曖昧一致');
      }
    } else if (score === 0 && queryHira.length >= 2 && ent.titleHira.includes(queryHira)) {
      score += 24;
      reasons.push('かな一致');
    }

    if (!tier && score <= 0) continue;

    // 今の条文（法令・準則）を、同じくらい当たっている先例より上に出す
    if (allDirect && (item.type === 'law' || item.type === 'junsoku')) score += CURRENT_RULE_BONUS;

    // core_rank / tested_count 補正
    if (item.core_rank === 1) score += 8;
    else if (item.core_rank === 2) score += 3;
    if (item.tested_count > 0) {
      score += Math.min(12, Math.log1p(item.tested_count) * 3.2);
    }

    if (tier) {
      const res = toResult(item, score, reasons.slice(0, 3).join(' / ') || (tier === 'synonym' ? '関連語一致' : '一致'), tier);
      res._needles = needles;
      strict.push(res);
    } else if (directHits > 0 || synScore > 0 || bigramHit || reasons.length > 0) {
      const res = toResult(item, score, reasons.slice(0, 3).join(' / ') || '曖昧一致', 'fuzzy');
      res._needles = directTokens.filter((tok) => tok && hay(tok));
      loose.push(res);
    }
  }

  const byScore = (a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (a.core_rank !== b.core_rank) return a.core_rank - b.core_rank;
    return (b.tested_count || 0) - (a.tested_count || 0);
  };

  let all;
  let mode;
  // 言葉ごとに決めてある条文。文を語に切って引き直すときは、引き直す前の問い合わせで引いたものを使う
  // 条番号を書いたとき（「不登法37 地積」）はその条だけ、法令名を書いたとき（「規則 地積測量図」）はその法令の条だけにする
  const main = options._split || tokInfos.some((t) => t.refIds) || parsedRefs.length ? null : pickMain(cache.main, nq);
  const namedLaws = new Set(tokInfos.filter((t) => t.lawKey && t.tok.length > 1 && /(?:法|令|則|規)$/.test(t.tok)).map((t) => t.lawKey));
  if (main && namedLaws.size) main.ids = main.ids.filter((id) => namedLaws.has(cache.itemById.get(id)?.law_key));
  const exact = strict.filter((r) => r.match === 'exact').sort(byScore);
  const related = strict.filter((r) => r.match === 'synonym').sort(byScore);
  // 1 本の通達の中で何項も当たっても、資料としては 1 つと数える（「公差」が 1 本の指針だけで埋まらないように）
  const exactSources = new Set(exact.map((r) => (r.type === 'directive' ? r.id.split(':').slice(0, 2).join(':') : r.id))).size;
  if (exact.length === 0 && !options._split) {
    // 空白なしの文で、文のままでは語そのものが当たらない。語に切って引き直す
    const terms = splitPhrase(nq.tokens);
    if (terms.length && terms.join(' ') !== nq.tokens.join(' ')) {
      const res = searchRoppo(index, terms.join(' '), { ...options, _split: true, _main: main });
      if (res.counts.exact > 0 || (res.mode === 'match' && related.length === 0)) {
        return { ...res, query: nq.raw, splitTerms: terms };
      }
    }
  }
  const exactRules = new Set(exact.filter((r) => r.type !== 'senrei').map((r) => (r.type === 'directive' ? r.id.split(':').slice(0, 2).join(':') : r.id))).size;
  if (exactSources >= FEW_MATCHES && exactRules < FEW_MATCHES && related.length) {
    // 2a') 当たりのほとんどが先例。今の条文・準則・通達・記録例は関連語での当たりも足す
    // 条文（法令・準則）の上位 2 つは、先例が並ぶ後ろに埋もれないように 3 番目のあとに入れる
    const rest = related.filter((r) => r.type !== 'senrei').slice(0, RELATED_MAX);
    const rules = rest.filter((r) => (r.type === 'law' || r.type === 'junsoku') && r.score >= exact[0].score * 0.5).slice(0, 2);
    all = [...exact.slice(0, 3), ...rules, ...exact.slice(3), ...rest.filter((r) => !rules.includes(r))];
    mode = 'match';
  } else if (exactSources >= FEW_MATCHES) {
    // 2a) 語そのものが全部当たる項目が十分ある。関連語での当たりは足さない（関連語は候補として返す）
    all = exact;
    mode = 'match';
  } else if (exact.length + related.length > 0) {
    // 2b) 語そのものの当たりがわずか。同義語辞書の関連語で当たる項目を、点の高い順に上位だけ足す
    all = exact.concat(related.slice(0, RELATED_MAX));
    mode = 'match';
  } else {
    // 3) 近いものだけ。いちばん近い項目の半分に届かないものは出さない
    loose.sort(byScore);
    const best = loose.length ? loose[0].score : 0;
    all = loose.filter((r) => r.score >= best * 0.5).slice(0, FUZZY_MAX);
    mode = all.length ? 'fuzzy' : 'none';
  }

  const lead = options._main || main;
  if (lead) {
    const found = new Map([...strict, ...loose].map((r) => [r.id, r]));
    const picked = lead.ids
      .map((id) => cache.itemById.get(id))
      .filter((item) => item && inScope(item))
      .map((item) => {
        // match は言葉の当たり方。main は、言葉は当たらないが表で決めてある条文
        const r = found.get(item.id) || toResult(item, 0, '', 'main');
        return { ...r, match: r.match === 'fuzzy' ? 'main' : r.match, main: true, matchReason: 'この言葉の主な条文' };
      });
    if (picked.length) {
      const ids = new Set(picked.map((r) => r.id));
      let lone = false; // 並べた言葉まで当たった項目が無い
      let others = mode === 'fuzzy' || mode === 'none' ? [] : all;
      if (!others.length && !options._split) {
        lone = true;
        // 「合筆登記 必要書類」のように全部の語が当たるものが無いときは、主になる言葉だけで当たるものを後ろに続ける
        const wide = searchRoppo(index, lead.words.join(' '), { ...options, only: undefined, limit: 50, _split: true });
        if (wide.mode === 'match') others = wide.results.filter((r) => r.match === 'exact').map(({ hit, ...r }) => ({ ...r, _needles: lead.words }));
      }
      others = others.filter((r) => !ids.has(r.id));
      // 表に無い言葉も入っているときは、その言葉まで当たっている項目を先に出す（表の条文で全部当たるもの → ほかの 1 つ）
      const full = picked.filter((r) => r.match === 'exact');
      all = lead.sure || lone ? [...picked, ...others]
        : full.length ? [...full, ...picked.filter((r) => r.match !== 'exact'), ...others]
          : [...others.slice(0, 1), ...picked, ...others.slice(1)];
      mode = 'match';
    }
  }

  // 種類ごとの件数は、しぼる前の全部で数える（画面の「法令 12・先例 30」のボタンに使う）
  const typeCounts = {};
  for (const r of all) typeCounts[r.type] = (typeCounts[r.type] || 0) + 1;
  if (options.only) all = all.filter((r) => r.type === options.only);

  const counts = { main: 0, exact: 0, synonym: 0, fuzzy: 0 };
  for (const r of all) counts[r.match] = (counts[r.match] || 0) + 1;

  // 当たった語が本文の後ろにあるときは、その前後を抜き出して見せる
  const results = all.slice(0, maxLimit).map((r) => {
    const { _needles, ...rest } = r;
    const item = cache.itemById.get(r.id);
    const { snippet, hit } = buildHitSnippet(item, _needles || []);
    return { ...rest, snippet, hit };
  });

  const usedTerms = [];
  for (const ti of tokInfos) {
    for (const x of ti.syn) if (!usedTerms.includes(x.raw)) usedTerms.push(x.raw);
  }
  for (const ti of tokInfos) {
    for (const raw of ti.rel) if (!usedTerms.includes(raw) && !nq.tokens.includes(normalizeQuery(raw).compact)) usedTerms.push(raw);
  }

  return {
    query: nq.raw,
    parsedRefs,
    expandedTerms: mode === 'match' ? usedTerms.slice(0, 24) : expanded.expandedTerms,
    total: all.length,
    typeCounts,
    mode,
    counts,
    results,
  };
}

/**
 * シャードJSONデータから指定IDの本体レコードを取り出す
 * @param {object} shardData
 * @param {string} id
 * @returns {object|null}
 */
export function resolveItemFromShard(shardData, id) {
  if (!shardData || !id) return null;

  // 1) 法令・手続準則
  if (Array.isArray(shardData.articles)) {
    const found = shardData.articles.find((a) => a.id === id);
    if (found) {
      return {
        ...found,
        law_key: shardData.law_key,
        law_id: shardData.law_id,
        law_name: shardData.name,
        revision: shardData.revision,
      };
    }
  }

  // 1') 法令の附則（<law_key>:s<何本目>[:<条番号>]）。本則とは別の並びで持っている
  if (Array.isArray(shardData.suppl)) {
    for (const block of shardData.suppl) {
      const found = (block.items || []).find((a) => a.id === id);
      if (found) {
        return {
          ...found,
          suppl_label: block.label,
          law_key: shardData.law_key,
          law_id: shardData.law_id,
          law_name: shardData.name,
          revision: shardData.revision,
        };
      }
    }
  }

  // 2) 別表（annex:rei:8項 および annex:kisoku_1 等）
  if (Array.isArray(shardData.annexes)) {
    if (id.startsWith('annex:rei:')) {
      const rei = shardData.annexes.find((a) => a.id === 'annex:rei');
      if (rei && Array.isArray(rei.rei_rows)) {
        const row = rei.rei_rows.find((r) => r.id === id)
          || rei.rei_rows.find((r) => `${r.id}` === `${id}項`);
        if (row) {
          return {
            ...row,
            law_name: rei.law_name,
            annex: rei.annex,
            source: rei.source,
          };
        }
      }
    }
    const foundAnnex = shardData.annexes.find((a) => a.id === id);
    if (foundAnnex) return foundAnnex;
  }

  // 3) 大型通達（dir:code:idx）
  if (Array.isArray(shardData.directives)) {
    for (const dir of shardData.directives) {
      if (!Array.isArray(dir.rules)) continue;
      const rule = dir.rules.find((r) => r.id === id);
      if (rule) {
        return {
          ...rule,
          directive_meta: {
            code: dir.code,
            directive: dir.directive,
            aliases: dir.aliases,
            title: dir.title,
            issued: dir.issued,
            issuer: dir.issuer,
            tested_in: dir.tested_in,
            source_type: dir.source_type,
          },
        };
      }
    }
  }

  // 4) 登記記録例
  if (Array.isArray(shardData.records)) {
    const rec = shardData.records.find((r) => r.id === id);
    if (rec) {
      return {
        ...rec,
        directive: shardData.directive,
        directive_title: shardData.title,
        issued: shardData.issued,
      };
    }
  }

  // 5) 先例 / 判例
  if (Array.isArray(shardData.items)) {
    const found = shardData.items.find((it) => it.id === id);
    if (found) return found;
  }

  return null;
}

/**
 * xref のIDから軽量種別を推測する（index未登録時のフォールバック）
 * @param {string} id
 */
function guessTypeFromId(id) {
  if (id.startsWith('junsoku:')) return 'junsoku';
  if (id.startsWith('annex:')) return 'annex';
  if (id.startsWith('dir:')) return 'directive';
  if (id.startsWith('kirokurei:')) return 'kirokurei';
  if (id.startsWith('senrei:')) return 'senrei';
  if (id.startsWith('hanrei:')) return 'hanrei';
  return 'law';
}

/**
 * ID配列を UI/LLM 表示用の軽量サマリー配列に変換する
 * @param {string[]|undefined} ids
 * @param {Map<string, object>} itemById
 */
function mapRelatedSummaries(ids, itemById) {
  if (!Array.isArray(ids) || ids.length === 0) return [];
  return ids.map((relId) => {
    const it = itemById.get(relId);
    if (!it) {
      return {
        id: relId,
        type: guessTypeFromId(relId),
        law_name: '',
        num: relId,
        title: relId,
        snippet: '',
      };
    }
    return {
      id: it.id,
      type: it.type,
      law_name: it.law_name,
      num: it.num,
      title: it.title,
      snippet: it.snippet,
      ...(it.status_note ? { status_note: it.status_note } : {}),
    };
  });
}

/**
 * 条文・準則・別表・通達・先例・判例・記録例の本文＋4層相互参照を一括取得する
 * @param {{ loadIndex: Function, loadXref: Function, loadManifest?: Function, loadShard: Function }} loader
 * @param {string} ref ID または自然文参照（例: "不登法37条", "規則93", "準則68", "令別表8項"）
 * @returns {Promise<object|null>}
 */
export async function getArticleBundle(loader, ref) {
  if (!loader || !ref) return null;
  const rawRef = String(ref).trim();
  if (!rawRef) return null;

  const [index, xref] = await Promise.all([
    loader.loadIndex(),
    loader.loadXref(),
  ]);
  const cache = getIndexCache(index);
  const { itemById } = cache;

  // 1) 直接ID一致
  let targetId = itemById.has(rawRef) ? rawRef : null;
  let item = targetId ? itemById.get(targetId) : null;

  // 2) 自然文解析
  if (!item) {
    const parsed = parseArticleQuery(rawRef);
    for (const cand of parsed) {
      if (itemById.has(cand.id)) {
        targetId = cand.id;
        item = itemById.get(cand.id);
        break;
      }
    }
  }

  // 3) 附則（検索インデックスに無いので、IDから法令のシャードを直接引く）
  if (!item) {
    const m = /^([a-z_]+):s\d+(?::[^:]+)?$/.exec(rawRef);
    if (m) {
      const shardName = `law_${m[1]}`;
      let supplShard = null;
      try {
        supplShard = await loader.loadShard(shardName);
      } catch {
        supplShard = null;
      }
      const supplContent = supplShard ? resolveItemFromShard(supplShard, rawRef) : null;
      if (supplContent) {
        return {
          found: true,
          id: rawRef,
          item: {
            id: rawRef,
            type: 'law',
            shard: shardName,
            law_key: m[1],
            law_name: supplContent.law_name,
            num: supplContent.no || '',
            title: (supplContent.caption || '').replace(/^[（(]|[）)]$/g, '') || supplContent.suppl_label,
            suppl: true,
          },
          content: supplContent,
          xref: {},
          related: {
            refs_to: [], referenced_by: [], directives: [], senrei: [],
            hanrei: [], kirokurei: [], tested_in: [], jobun_slug: null,
          },
        };
      }
    }
  }

  if (!item || !targetId) return null;

  // シャードから本体レコード取得
  const shardData = await loader.loadShard(item.shard);
  const content = resolveItemFromShard(shardData, targetId);

  const rawXref = (xref && xref[targetId]) || {};
  const related = {
    refs_to: mapRelatedSummaries(rawXref.refs_to, itemById),
    referenced_by: mapRelatedSummaries(rawXref.referenced_by, itemById),
    directives: mapRelatedSummaries(rawXref.directives, itemById),
    senrei: mapRelatedSummaries(rawXref.senrei, itemById),
    hanrei: mapRelatedSummaries(rawXref.hanrei, itemById),
    kirokurei: mapRelatedSummaries(rawXref.kirokurei, itemById),
    tested_in: Array.isArray(rawXref.tested_in) ? rawXref.tested_in : [],
    jobun_slug: rawXref.jobun_slug || null,
  };

  return {
    found: true,
    id: targetId,
    item,
    content,
    xref: rawXref,
    related,
  };
}

/**
 * 不動産登記令別表（annex:rei の rei_rows）から申請情報・添付情報を検索する
 * @param {object} annexesShard
 * @param {string} [query='']
 * @returns {{ total: number, items: Array<{ id: string, item: string, touki: string, shinsei: string, tenpu: string }> }}
 */
export function checkAttachments(annexesShard, query = '') {
  const rei = Array.isArray(annexesShard?.annexes)
    ? annexesShard.annexes.find((a) => a.id === 'annex:rei')
    : null;
  const rows = Array.isArray(rei?.rei_rows) ? rei.rei_rows : [];

  const nq = normalizeQuery(query);
  if (!nq.compact) {
    return {
      total: rows.length,
      items: rows.map((r) => ({
        id: r.id,
        item: r.item,
        touki: r.touki,
        shinsei: r.shinsei,
        tenpu: r.tenpu,
      })),
    };
  }

  // クエリ語 + 簡易同義語展開
  const baseTokens = [...nq.tokens, ...extractStemTokens(nq.tokens)];
  const expandedSet = new Set();
  for (const [key, list] of Object.entries(ATTACHMENT_SYNONYMS)) {
    const keyNorm = normalizeQuery(key).compact;
    if (nq.compact.includes(keyNorm) || baseTokens.some((t) => t.includes(keyNorm))) {
      for (const alias of list) {
        expandedSet.add(normalizeQuery(alias).compact);
      }
    }
  }
  const expandedTokens = [...expandedSet].filter((t) => !baseTokens.includes(t));

  // 別表項目番号指定（例: "8項", "別表8"）
  const itemNoMatch = nq.compact.match(/(?:別表)?([0-9〇零一二三四五六七八九十百]+)項?/);
  const targetItemNo = itemNoMatch && /^[0-9〇零一二三四五六七八九十百]+項?$/.test(nq.compact.replace(/^別表/, ''))
    ? `${kanjiNumberToInt(itemNoMatch[1])}項`
    : null;

  const scored = [];
  for (const r of rows) {
    const toukiNorm = normalizeQuery(r.touki).compact;
    const shinseiNorm = normalizeQuery(r.shinsei).compact;
    const tenpuNorm = normalizeQuery(r.tenpu).compact;
    const itemNorm = normalizeQuery(r.item).compact;
    const combined = `${itemNorm} ${toukiNorm} ${shinseiNorm} ${tenpuNorm}`;

    let score = 0;
    if (targetItemNo && r.item === targetItemNo) {
      score += 500;
    }
    if (toukiNorm.includes(nq.compact)) score += 100;
    else if (combined.includes(nq.compact)) score += 40;

    for (const tok of baseTokens) {
      if (!tok) continue;
      if (toukiNorm.includes(tok)) score += 45;
      else if (tenpuNorm.includes(tok)) score += 20;
      else if (shinseiNorm.includes(tok)) score += 15;
    }
    for (const et of expandedTokens) {
      if (toukiNorm.includes(et)) score += 18;
      else if (tenpuNorm.includes(et)) score += 10;
      else if (shinseiNorm.includes(et)) score += 8;
    }

    if (score > 0) {
      scored.push({
        score,
        row: {
          id: r.id,
          item: r.item,
          touki: r.touki,
          shinsei: r.shinsei,
          tenpu: r.tenpu,
        },
      });
    }
  }

  scored.sort((a, b) => b.score - a.score);
  return {
    total: scored.length,
    items: scored.map((s) => s.row),
  };
}

/**
 * 収録法令・手続準則の目録を返す
 * @param {object} manifest
 * @param {string|null} [category=null] core | related | peripheral
 */
export function listLaws(manifest, category = null) {
  const allLaws = Array.isArray(manifest?.laws) ? manifest.laws : [];
  const cat = category ? String(category).trim().toLowerCase() : null;
  const laws = cat && cat !== 'all'
    ? allLaws.filter((l) => l.category === cat)
    : allLaws;

  return {
    counts: manifest?.counts || {},
    laws,
    copyright_policy: manifest?.copyright_policy || null,
  };
}
