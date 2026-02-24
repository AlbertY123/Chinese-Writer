const $ = (sel) => document.querySelector(sel);

const STORAGE_KEY = "cvht_custom_banks_v1";

const BUILTIN_BANKS = {
  easy: {
    label: "Easy",
    entries: [
      { hanzi: "你", pinyin: "nǐ", meaning: "you" },
      { hanzi: "好", pinyin: "hǎo", meaning: "good" },
      { hanzi: "水", pinyin: "shuǐ", meaning: "water" },
      { hanzi: "家", pinyin: "jiā", meaning: "home, family" },
      { hanzi: "再", pinyin: "zài", meaning: "again" },
      { hanzi: "见", pinyin: "jiàn", meaning: "see" },
      { hanzi: "谢", pinyin: "xiè", meaning: "thanks" },
    ],
  },
  hard: {
    label: "Hard",
    entries: [
      { hanzi: "赢", pinyin: "yíng", meaning: "win" },
      { hanzi: "懂", pinyin: "dǒng", meaning: "understand" },
      { hanzi: "谢", pinyin: "xiè", meaning: "thanks" },
      { hanzi: "热", pinyin: "rè", meaning: "hot" },
      { hanzi: "冷", pinyin: "lěng", meaning: "cold" },
      { hanzi: "骑", pinyin: "qí", meaning: "ride" },
      { hanzi: "楼", pinyin: "lóu", meaning: "building" },
      { hanzi: "镜", pinyin: "jìng", meaning: "mirror" },
      { hanzi: "餐", pinyin: "cān", meaning: "meal" },
    ],
  },
};

const state = {
  bankId: "easy",
  vocab: [],
  idx: 0,
  writer: null,
  completed: false,
  revealed: false,
  hintStrokeIdx: 0,
  customBanks: {},
};

function setStatus(text, kind = "info") {
  const el = $("#status");
  el.textContent = text;
  el.dataset.kind = kind;
  el.style.color =
    kind === "ok" ? "var(--ok)" : kind === "warn" ? "var(--warn)" : "var(--muted)";
}

function current() {
  return state.vocab[state.idx];
}

function renderPrompt() {
  const item = current();
  if (!item) return;

  const prompt = state.revealed ? `${item.pinyin} · ${item.hanzi}` : item.pinyin;
  $("#prompt").textContent = prompt;
  $("#meta").textContent = item.meaning ? `Meaning: ${item.meaning}` : "";
  $("#progress").textContent = `${state.idx + 1}/${state.vocab.length}`;
}

function clearWriterContainer() {
  $("#writer").innerHTML = "";
}

function ensureHanziWriter() {
  if (window.HanziWriter) return true;
  setStatus(
    "HanziWriter failed to load (network/CDN blocked).",
    "warn"
  );
  return false;
}

function buildWriter() {
  const item = current();
  if (!item) return;
  if (!ensureHanziWriter()) return;

  clearWriterContainer();
  state.completed = false;
  state.hintStrokeIdx = 0;

  const showOutline = $("#toggleShowOutline").checked;

  state.writer = HanziWriter.create("writer", item.hanzi, {
    width: 280,
    height: 280,
    padding: 10,

    // Keep the answer hidden by default.
    showCharacter: false,
    showOutline,

    strokeColor: "#eef7f1",
    outlineColor: "rgba(212,175,55,.35)",
    highlightColor: "#d4af37",
    drawingWidth: 6,

    strokeFadeDuration: 250,
    delayBetweenStrokes: 120,
  });
}

function startQuiz() {
  if (!state.writer) buildWriter();
  if (!state.writer) return;

  setStatus("Write the character in the box.", "info");

  state.writer.quiz({
    onComplete: (summaryData) => {
      state.completed = true;
      const mistakes = summaryData?.mistakes ?? 0;
      setStatus(mistakes ? `Correct (mistakes: ${mistakes})` : "Correct", "ok");
    },
    onMistake: (mistakeData) => {
      const { strokeNum } = mistakeData || {};
      const s = typeof strokeNum === "number" ? `Stroke ${strokeNum + 1}` : "That stroke";
      setStatus(`${s} wasn’t quite right — try again.`, "warn");
    },
    showHintAfterMisses: 3,
    highlightOnComplete: true,
    leniency: 1.2,
  });
}

function goTo(index) {
  state.idx = (index + state.vocab.length) % state.vocab.length;
  state.revealed = false;
  renderPrompt();
  buildWriter();
  startQuiz();
}

function next() {
  const requireCorrect = $("#toggleRequireCorrect").checked;
  if (requireCorrect && !state.completed) {
    setStatus("Finish it correctly before Next (or turn off the setting).", "warn");
    return;
  }
  goTo(state.idx + 1);
}

function retry() {
  state.revealed = false;
  renderPrompt();
  buildWriter();
  startQuiz();
}

function reveal() {
  state.revealed = true;
  renderPrompt();
  setStatus("Answer revealed in the prompt.", "info");
}

function hint() {
  if (!state.writer) return;

  // Implement hint ourselves: animate one stroke, then restart quiz so drawing continues.
  try {
    const data = state.writer.getCharacterData();
    const strokeCount = data?.strokes?.length ?? 0;

    if (!strokeCount) {
      state.writer.animateCharacter({ onComplete: () => startQuiz() });
      setStatus("Hint shown.", "info");
      return;
    }

    const strokeNum = state.hintStrokeIdx % strokeCount;
    state.hintStrokeIdx = (strokeNum + 1) % strokeCount;

    state.writer.animateStroke(strokeNum, {
      onComplete: () => {
        // Re-start quiz to keep the input responsive after animation.
        startQuiz();
      },
    });

    setStatus(`Hint: stroke ${strokeNum + 1}/${strokeCount}.`, "info");
  } catch (e) {
    console.error(e);
    setStatus("Hint failed.", "warn");
  }
}

function loadCustomBanks() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    state.customBanks = raw ? JSON.parse(raw) : {};
    if (!state.customBanks || typeof state.customBanks !== "object") state.customBanks = {};
  } catch {
    state.customBanks = {};
  }
}

function saveCustomBanks() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state.customBanks));
}

function allBanks() {
  const out = {};
  for (const [id, b] of Object.entries(BUILTIN_BANKS)) out[`builtin:${id}`] = { ...b, id: `builtin:${id}` };
  for (const [id, b] of Object.entries(state.customBanks)) out[`custom:${id}`] = { ...b, id: `custom:${id}` };
  return out;
}

function setBank(bankKey) {
  const banks = allBanks();
  const bank = banks[bankKey];
  if (!bank) return;

  state.bankId = bankKey;
  state.vocab = bank.entries.slice();
  state.idx = 0;
  state.revealed = false;

  renderPrompt();
  buildWriter();
  startQuiz();
}

function renderBankSelect() {
  const sel = $("#bankSelect");
  const banks = allBanks();

  sel.innerHTML = "";

  const builtins = Object.keys(BUILTIN_BANKS).map((id) => ({
    key: `builtin:${id}`,
    label: BUILTIN_BANKS[id].label,
  }));

  const customs = Object.entries(state.customBanks).map(([id, b]) => ({
    key: `custom:${id}`,
    label: b.label || id,
  }));

  const addOpt = (key, label) => {
    const opt = document.createElement("option");
    opt.value = key;
    opt.textContent = label;
    sel.appendChild(opt);
  };

  addOpt(builtins[0].key, `Easy (default)`);
  if (builtins[1]) addOpt(builtins[1].key, builtins[1].label);

  if (customs.length) {
    const sep = document.createElement("option");
    sep.disabled = true;
    sep.textContent = "────────";
    sel.appendChild(sep);

    for (const c of customs) addOpt(c.key, c.label);
  }

  // Ensure current selection exists.
  if (!banks[state.bankId]) state.bankId = builtins[0].key;
  sel.value = state.bankId;
}

function parseBankLines(text) {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith("#"));

  const entries = [];
  for (const line of lines) {
    const parts = line.split(",").map((p) => p.trim());
    const [hanzi, pinyin, meaning] = parts;
    if (!hanzi || !pinyin) continue;
    // Only support single-character practice in this MVP.
    entries.push({ hanzi: hanzi[0], pinyin, meaning: meaning || "" });
  }
  return entries;
}

function upsertCustomBank(label, entries) {
  // Use a stable ID based on label.
  const id = label
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "")
    .slice(0, 40) || `bank-${Date.now()}`;

  state.customBanks[id] = { label, entries };
  saveCustomBanks();
  return `custom:${id}`;
}

function deleteCustomBank(id) {
  delete state.customBanks[id];
  saveCustomBanks();
}

function openDialog() {
  const dlg = $("#bankDialog");
  if (typeof dlg.showModal === "function") dlg.showModal();
  else dlg.setAttribute("open", "open");
  renderBankList();
  $("#bankHelp").textContent = "";
}

function closeDialog() {
  const dlg = $("#bankDialog");
  if (typeof dlg.close === "function") dlg.close();
  else dlg.removeAttribute("open");
}

function renderBankList() {
  const list = $("#bankList");
  list.innerHTML = "";

  const entries = Object.entries(state.customBanks);
  if (!entries.length) {
    const empty = document.createElement("div");
    empty.className = "tiny";
    empty.textContent = "No custom banks yet.";
    list.appendChild(empty);
    return;
  }

  for (const [id, b] of entries) {
    const row = document.createElement("div");
    row.className = "bankRow";

    const left = document.createElement("div");
    const name = document.createElement("div");
    name.className = "name";
    name.textContent = b.label || id;
    const count = document.createElement("div");
    count.className = "count";
    count.textContent = `${b.entries?.length || 0} words`;
    left.appendChild(name);
    left.appendChild(count);

    const actions = document.createElement("div");
    actions.className = "actions";

    const useBtn = document.createElement("button");
    useBtn.className = "ghost";
    useBtn.type = "button";
    useBtn.textContent = "Use";
    useBtn.addEventListener("click", () => {
      setBank(`custom:${id}`);
      renderBankSelect();
      closeDialog();
    });

    const delBtn = document.createElement("button");
    delBtn.className = "ghost";
    delBtn.type = "button";
    delBtn.textContent = "Delete";
    delBtn.addEventListener("click", () => {
      deleteCustomBank(id);
      renderBankList();
      renderBankSelect();
    });

    actions.appendChild(useBtn);
    actions.appendChild(delBtn);

    row.appendChild(left);
    row.appendChild(actions);
    list.appendChild(row);
  }
}

function wireUI() {
  $("#btnRetry").addEventListener("click", retry);
  $("#btnHint").addEventListener("click", hint);
  $("#btnReveal").addEventListener("click", reveal);
  $("#btnNext").addEventListener("click", next);

  $("#bankSelect").addEventListener("change", (e) => {
    setBank(e.target.value);
  });

  $("#btnManageBanks").addEventListener("click", openDialog);
  $("#btnCloseDialog").addEventListener("click", (e) => {
    e.preventDefault();
    closeDialog();
  });

  $("#btnSaveBank").addEventListener("click", (e) => {
    e.preventDefault();

    const name = $("#bankName").value.trim();
    const raw = $("#bankEntries").value;

    if (!name) {
      $("#bankHelp").textContent = "Please enter a bank name.";
      return;
    }

    const entries = parseBankLines(raw);
    if (!entries.length) {
      $("#bankHelp").textContent = "No valid entries found. Use lines like: 你,nǐ,you";
      return;
    }

    const key = upsertCustomBank(name, entries);
    renderBankSelect();
    setBank(key);

    $("#bankHelp").textContent = `Saved. (${entries.length} words)`;
  });

  $("#toggleShowOutline").addEventListener("change", () => {
    buildWriter();
    startQuiz();
  });
}

function init() {
  loadCustomBanks();
  renderBankSelect();

  // Initialize with the selected/default bank.
  setBank(state.bankId);
}

function main() {
  wireUI();
  init();
}

main();
