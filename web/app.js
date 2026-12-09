import { computeInitialLayout } from "./layout/layoutEngine.js";
import { mountEditor } from "./editor/svgEditor.js";
import {
  deleteSavedLayout,
  loadOrComputeLayout,
  parseImportedJson,
  saveLayout,
  serializeLayout,
} from "./persistence/storage.js";
import { BUILTIN_DEMOS } from "./shared/demos.js";

const canvasEl = document.getElementById("diagram-canvas");
const statusEl = document.getElementById("status-text");
const demoSelect = document.getElementById("select-demo");
const addLifelineBtn = document.getElementById("btn-add-lifeline");
const addMessageBtn = document.getElementById("btn-add-message");
const addFragmentBtn = document.getElementById("btn-add-fragment");
const addRefBtn = document.getElementById("btn-add-ref");
const saveBtn = document.getElementById("btn-save");
const resetBtn = document.getElementById("btn-reset");
const exportSvgBtn = document.getElementById("btn-export-svg");
const exportBtn = document.getElementById("btn-export");
const importInput = document.getElementById("input-import");

let currentRaw = null;
let editor = null;
let hasUnsavedChanges = false;
const rawCache = new Map();

function setStatus(text, isDirty = false) {
  hasUnsavedChanges = isDirty;
  statusEl.textContent = text;
  saveBtn.classList.toggle("is-dirty", isDirty);
}

async function resolveDemoRaw(demo) {
  if (demo.raw) return JSON.parse(JSON.stringify(demo.raw));
  if (rawCache.has(demo.id)) return JSON.parse(JSON.stringify(rawCache.get(demo.id)));
  const res = await fetch(demo.rawUrl);
  if (!res.ok) {
    throw new Error(`Failed to load ${demo.rawUrl} (${res.status})`);
  }
  const data = await res.json();
  rawCache.set(demo.id, data);
  return JSON.parse(JSON.stringify(data));
}

async function loadDemoById(demoId) {
  const demo = BUILTIN_DEMOS.find((d) => d.id === demoId) || BUILTIN_DEMOS[0];
  currentRaw = await resolveDemoRaw(demo);

  const { model, source } = loadOrComputeLayout(currentRaw, computeInitialLayout);

  if (!editor) {
    editor = mountEditor(canvasEl, model, {
      onChange() {
        setStatus("Unsaved edits (click Save Layout to persist)", true);
      },
    });
  } else {
    editor.setModel(model);
  }

  if (source === "saved") {
    const savedTime = model.savedAt ? ` (${new Date(model.savedAt).toLocaleTimeString()})` : "";
    setStatus(`Restored saved layout for "${model.diagramId}"${savedTime}`, false);
  } else {
    const costInfo =
      model.layoutMeta?.cost !== undefined
        ? `, unwanted lifelines: ${model.layoutMeta.cost.unwantedLifelines}`
        : "";
    setStatus(
      `Computed initial layout for "${model.diagramId}" (${model.layoutMeta?.orderingMethod || "auto"}${costInfo})`,
      false
    );
  }
}

function populateDemoSelect() {
  if (!demoSelect) return;
  demoSelect.innerHTML = "";
  for (const demo of BUILTIN_DEMOS) {
    const opt = document.createElement("option");
    opt.value = demo.id;
    opt.textContent = demo.name;
    demoSelect.appendChild(opt);
  }
}

async function init() {
  populateDemoSelect();
  await loadDemoById(BUILTIN_DEMOS[0].id);
}

demoSelect?.addEventListener("change", () => {
  loadDemoById(demoSelect.value).catch((err) => {
    setStatus(`Failed to load preset: ${err.message}`, hasUnsavedChanges);
  });
});

addLifelineBtn?.addEventListener("click", () => {
  editor?.openAddLifeline();
});

addMessageBtn?.addEventListener("click", () => {
  editor?.openAddMessage();
});

addFragmentBtn?.addEventListener("click", () => {
  editor?.startDrawMode("alt");
});

addRefBtn?.addEventListener("click", () => {
  editor?.startDrawMode("ref");
});

saveBtn.addEventListener("click", () => {
  if (!editor) return;
  const saved = saveLayout(editor.getModel());
  setStatus(`Saved "${saved.diagramId}" at ${new Date(saved.savedAt).toLocaleTimeString()}`, false);
});

resetBtn.addEventListener("click", () => {
  if (!editor || !currentRaw) return;
  deleteSavedLayout(currentRaw.diagramId);
  const fresh = computeInitialLayout(currentRaw);
  editor.setModel(fresh);
  setStatus(`Reset "${fresh.diagramId}" to automatic layout`, false);
});

exportSvgBtn?.addEventListener("click", () => {
  if (!editor) return;
  const model = editor.getModel();
  const svgString = editor.exportSvg();
  const blob = new Blob([svgString], { type: "image/svg+xml;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${model.diagramId || "diagram"}.svg`;
  a.click();
  URL.revokeObjectURL(url);
  setStatus(`Exported ${a.download}`, hasUnsavedChanges);
});

exportBtn.addEventListener("click", () => {
  if (!editor) return;
  const model = editor.getModel();
  const blob = new Blob([serializeLayout(model)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${model.diagramId || "diagram"}-layout.json`;
  a.click();
  URL.revokeObjectURL(url);
  setStatus(`Exported ${a.download}`, hasUnsavedChanges);
});

importInput.addEventListener("change", async (e) => {
  const file = e.target.files?.[0];
  if (!file || !editor) return;
  try {
    const text = await file.text();
    const { model, source } = parseImportedJson(text, computeInitialLayout);
    editor.setModel(model);
    setStatus(
      source === "imported-layout"
        ? `Imported saved layout "${model.diagramId}" (not yet saved to browser storage)`
        : `Imported raw diagram "${model.diagramId}" with auto layout`,
      true
    );
  } catch (err) {
    setStatus(`Import error: ${err.message}`, hasUnsavedChanges);
  } finally {
    importInput.value = "";
  }
});

init().catch((err) => {
  setStatus(`Initialization error: ${err.message}`);
});
