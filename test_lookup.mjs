// Minimal test: fetch cedict-json term files and convert numeric pinyin to tone marks.

function pinyinNumberToMarks(input) {
  const toneMap = {
    a: ["a", "ā", "á", "ǎ", "à"],
    e: ["e", "ē", "é", "ě", "è"],
    i: ["i", "ī", "í", "ǐ", "ì"],
    o: ["o", "ō", "ó", "ǒ", "ò"],
    u: ["u", "ū", "ú", "ǔ", "ù"],
    v: ["ü", "ǖ", "ǘ", "ǚ", "ǜ"],
    ü: ["ü", "ǖ", "ǘ", "ǚ", "ǜ"],
  };
  const pickVowelIndex = (syllable) => {
    const lower = syllable.toLowerCase();
    const vowels = ["a", "e", "o", "i", "u", "v", "ü"];
    if (lower.includes("a")) return lower.indexOf("a");
    if (lower.includes("e")) return lower.indexOf("e");
    if (lower.includes("ou")) return lower.indexOf("o");
    for (let i = lower.length - 1; i >= 0; i--) if (vowels.includes(lower[i])) return i;
    return -1;
  };
  const convertSyllable = (syl) => {
    const m = syl.match(/^([a-zA-ZüÜvV:]+)([1-5])$/);
    if (!m) return syl;
    let base = m[1].replace(/u:/gi, "v");
    const tone = Number(m[2]);
    if (tone === 5) return base.replace(/v/g, "ü");
    const idx = pickVowelIndex(base);
    if (idx < 0) return base.replace(/v/g, "ü");
    const chars = base.split("");
    const vowel = chars[idx];
    const key = vowel.toLowerCase();
    const table = toneMap[key];
    if (!table) return base.replace(/v/g, "ü");
    const marked = table[tone];
    chars[idx] = vowel === vowel.toUpperCase() ? marked.toUpperCase() : marked;
    return chars.join("").replace(/v/g, "ü");
  };
  return String(input)
    .split(/\s+/)
    .filter(Boolean)
    .map(convertSyllable)
    .join(" ");
}

function pickBestDefinition(defMap) {
  const bad = ["also written", "variant", "see ", "surname", "abbr.", "also pr."];
  let best = null;
  let bestScore = -Infinity;
  for (const [p, def] of Object.entries(defMap || {})) {
    const d = String(def || "");
    const lower = d.toLowerCase();
    let penalty = 0;
    for (const k of bad) if (lower.includes(k)) penalty += 40;
    const lengthScore = Math.min(d.length, 180);
    const senseBonus = (d.match(/;/g) || []).length * 10;
    const score = lengthScore + senseBonus - penalty;
    if (score > bestScore) {
      bestScore = score;
      best = { pinyinRaw: p, defRaw: d };
    }
  }
  return best;
}

async function lookup(term) {
  const url = `https://cdn.jsdelivr.net/gh/infinyte7/cedict-json/v2/${encodeURIComponent(term)}.json`;
  const res = await fetch(url);
  if (!res.ok) return null;
  const data = await res.json();
  const best = pickBestDefinition(data?.definitions || {});
  if (!best) return null;
  const p = pinyinNumberToMarks(best.pinyinRaw);
  const parts = String(best.defRaw || "")
    .split(";")
    .map((x) => x.trim())
    .filter(Boolean);
  const skipStarts = ["see ", "also written", "also pr.", "variant"];
  let def = "";
  for (const part of parts) {
    const lower = part.toLowerCase();
    if (skipStarts.some((s) => lower.startsWith(s))) continue;
    def = part;
    break;
  }
  if (!def) def = parts[0] || "";
  return { term, pinyin: p, meaning: def };
}

const terms = ["你", "好", "水", "家", "见"];
for (const t of terms) {
  const r = await lookup(t);
  console.log(r);
}
