import { computeInitialLayout } from "./layout/layoutEngine.js";
import { mountEditor } from "./editor/svgEditor.js";
import {
  deleteSavedLayout,
  loadOrComputeLayout,
  parseImportedJson,
  saveLayout,
  serializeLayout,
} from "./persistence/storage.js";

const canvasEl = document.getElementById("diagram-canvas");
const statusEl = document.getElementById("status-text");
const saveBtn = document.getElementById("btn-save");
const resetBtn = document.getElementById("btn-reset");
const exportBtn = document.getElementById("btn-export");
const importInput = document.getElementById("input-import");

let currentRaw = null;
let editor = null;
let hasUnsavedChanges = false;

function setStatus(text, isDirty = false) {
  hasUnsavedChanges = isDirty;
  statusEl.textContent = text;
  saveBtn.classList.toggle("is-dirty", isDirty);
}

async function init() {
  const res = await fetch("./web/shared/sample-raw.json");
  if (!res.ok) {
    setStatus(`Failed to load sample-raw.json (${res.status})`);
    return;
  }
  currentRaw = await res.json();

  const { model, source } = loadOrComputeLayout(currentRaw, computeInitialLayout);

  editor = mountEditor(canvasEl, model, {
    onChange() {
      setStatus("Unsaved edits (click Save Layout to persist)", true);
    },
  });

  if (source === "saved") {
    const savedTime = model.savedAt ? ` (${new Date(model.savedAt).toLocaleTimeString()})` : "";
    setStatus(`Restored saved layout for "${model.diagramId}"${savedTime}`, false);
  } else {
    setStatus(`Computed initial layout for "${model.diagramId}" (${model.layoutMeta?.orderingMethod || "auto"})`, false);
  }
}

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
