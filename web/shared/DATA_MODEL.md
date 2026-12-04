# Diagram Data Model Specification

All three modules (**Part 1: Layout Engine**, **Part 2: Interactive Editor**, **Part 3: Persistence & App Shell**) share this JSON contract.

## 1. `RawDiagram` (Input to Layout Engine)

```json
{
  "diagramId": "example1",
  "lifelines": ["A", "B", "C", "D", "E", "F"],
  "messages": [
    {
      "id": "occ1",
      "interaction": "i1",
      "sender": "A",
      "receiver": "B"
    }
  ],
  "fragments": [
    {
      "id": "frag1",
      "type": "alt",
      "origin": "generated",
      "messageIds": ["occ1", "occ2"],
      "lifelineIds": [],
      "interactions": [],
      "label": "alt"
    }
  ]
}
```

### Field Notes
- `lifelines`: Array of string IDs (`"A"`) or objects `{ "id": "A", "label"?: "Actor A" }`.
- `messages`:
  - `id`: Unique **message occurrence** ID (the same `interaction` may appear multiple times).
  - `interaction`: Process-algebra interaction identifier (e.g. `"i1"`).
  - `sender`, `receiver`: Lifeline IDs.
- `fragments`:
  - `id`: Unique fragment ID.
  - `type`: `"alt" | "par" | "loop" | "opt" | "break" | "neg" | "critical" | "assert" | "ignore" | "consider"`.
  - `origin`: `"generated"` (from process algebra / initial diagram) or `"user"` (drawn interactively).
  - `messageIds`: Optional array of message occurrence IDs enclosed by this fragment.
  - `lifelineIds`: Optional explicit lifeline IDs (useful if a fragment has no messages yet).
  - `interactions`: Array of interaction names (used especially by `"ignore"` and `"consider"` fragments).
  - `label`: Optional display label.

---

## 2. `LayoutModel` (Output of Layout Engine / Input & Output of Editor & Persistence)

```json
{
  "diagramId": "example1",
  "lifelines": [
    { "id": "C", "x": 100 },
    { "id": "D", "x": 260 },
    { "id": "E", "x": 420 },
    { "id": "A", "x": 580 },
    { "id": "B", "x": 740 },
    { "id": "F", "x": 900 }
  ],
  "messages": [
    {
      "id": "occ1",
      "interaction": "i1",
      "sender": "A",
      "receiver": "B",
      "y": 120
    }
  ],
  "fragments": [
    {
      "id": "frag1",
      "type": "alt",
      "origin": "generated",
      "x": 540,
      "y": 88,
      "width": 400,
      "height": 116,
      "messageIds": ["occ1", "occ2"],
      "interactions": []
    }
  ],
  "layoutMeta": {
    "orderingMethod": "exhaustive",
    "cost": {
      "total": 12,
      "fragmentWidth": 4,
      "messageLength": 4,
      "unwantedLifelines": 0
    }
  }
}
```

---

## 3. Module Integration Contract

- **Part 1 (`web/layout/layoutEngine.js`)**:
  - `computeInitialLayout(rawDiagram, config?) -> LayoutModel`
- **Part 2 (`web/editor/...`)**:
  - Renders `LayoutModel` in SVG, mutates/produces updated `LayoutModel` on drag, resize, right-click `ignore`/`consider` creation, and interaction-list edits.
- **Part 3 (`web/persistence/...` + `index.html`)**:
  - Calls `computeInitialLayout(rawDiagram)` only when no saved `LayoutModel` exists for `diagramId` (or when the user explicitly clicks Reset Layout).
  - Restores saved `LayoutModel` directly on reopen without re-running initial layout.
