# Change Specification — CHG-YYYYMMDD-NN

| Field | Value |
|---|---|
| **Change ID** | `CHG-YYYYMMDD-NN` |
| **Title** | Short imperative summary |
| **Date** | `YYYY-MM-DD` |
| **Owner** | Kuan-Hsien Wu |
| **AI Co-Worker** | Antigravity (Gemini) |
| **Status** | `Draft` / `Approved` / `In Progress` / `Verified` / `Released` |
| **Related ADRs** | `ADR-XXX` (or `None`) |

---

## 1. Problem Statement & User Goal
Describe the concrete problem, user friction, or capability gap being addressed. Attach screenshots or reproduction steps for bugs.

## 2. Scope
### In Scope
- Bullet 1
- Bullet 2

### Out of Scope (Non-Goals)
- Explicitly state what will NOT be changed in this iteration.

## 3. Acceptance Criteria
- [ ] **Functional:** Specific verifiable behavior #1
- [ ] **Desktop (`≥ 1024px`):** Layout, keyboard shortcut, and interaction check
- [ ] **Mobile (`390×844`):** Thumb ergonomics, virtual keyboard behavior, zero horizontal overflow
- [ ] **Safety & Privacy:** Deletion approval intact; no private files exposed
- [ ] **Pipeline:** `npm run verify` passes all 5 gates

## 4. Technical Plan & Impacted Files
| File | Change Summary |
|---|---|
| `src/...` | What changes and why |

## 5. Risks & Rollback Plan
- **Risk:** Potential regression area.
- **Mitigation / Rollback:** `git checkout -- <files>` + `npm run build`.
