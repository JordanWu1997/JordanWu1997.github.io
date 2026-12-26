# Content Authoring Guide

All content lives as plain Markdown files under `src/content/`. After adding or editing a file, rebuild with:

```bash
export PATH="$HOME/.local/node/bin:$PATH"
npm run build
```

You can also message your Antigravity agent from your phone (e.g., *"Add a 4.5-star movie note for Past Lives..."* or *"Add this photo to the Cat Album..."*) and let it create the Markdown file, copy the image, and run `npm run build`.

---

## 1. Movie Note (`src/content/notes/<slug>.md`)

```markdown
---
title: "Past Lives"
date: 2026-12-23
type: "movie"
lang: "bilingual" # "en" | "zh-Hant" | "bilingual"
summary: "A quiet meditation on timing, memory, and the lives we don't live."
tags: ["Drama", "Cinema"]
rating: 5 # 1–5
creator: "Celine Song"
year: 2023
status: "finished" # optional: "watching" | "finished"
---

English thoughts here...

<div lang="zh-Hant">

繁體中文心得寫在這裡…

</div>
```

## 2. Book Note (`src/content/notes/<slug>.md`)

```markdown
---
title: "Book Title"
date: 2026-12-23
type: "book"
lang: "en"
summary: "Short one-line takeaway."
tags: ["Non-fiction", "AI"]
rating: 4
creator: "Author Name"
year: 2025
status: "reading" # "reading" | "finished"
---

Notes, quotes, and reflections...
```

## 3. Diary Entry (`src/content/notes/<slug>.md`)

```markdown
---
title: "今天的隨筆"
date: 2026-12-23
type: "diary"
lang: "zh-Hant"
summary: "一句話摘要。"
tags: ["生活", "隨筆"]
---

<div lang="zh-Hant">

今天發生的事與想法…

</div>
```

## 4. Cat Album Photo (`src/content/cats/<slug>.md`)

1. Save your image (`.jpg`, `.png`, `.webp`) into `public/images/cats/`.
2. Create a matching Markdown file:

```markdown
---
title: "Window Sunbeam"
album: "Everyday" # Album name used for filtering
date: 2026-12-23
caption: "Sleeping through the afternoon breeze."
image: "/images/cats/window-sunbeam.jpg"
catName: "Cat's Name"
tags: ["sleepy", "window"]
---
```

## 5. Music Sheet (`src/content/sheets/<slug>.md`)

1. Save each scanned/photographed page into `public/images/sheets/<piece>/p1.jpg`, `p2.jpg`, etc.
2. Create a Markdown entry:

```markdown
---
title: "Asturias (Leyenda)"
composer: "Isaac Albéniz"
instrument: "guitar" # "guitar" | "piano" | "classical" | "other"
tuning: "Standard (E A D G B E)"
difficulty: "advanced" # "beginner" | "intermediate" | "advanced"
pages:
  - "/images/sheets/asturias/p1.jpg"
  - "/images/sheets/asturias/p2.jpg"
practiceNotes: "Start slow with a metronome; keep the right-hand thumb steady."
tags: ["classical-guitar", "spanish"]
dateAdded: 2026-12-23
---

Optional notes about this piece or arrangement.
```

## 6. Project / Case Study (`src/content/projects/<slug>.md`)

```markdown
---
title: "Project Title"
category: "side-project" # "applied-ai" | "side-project" | "astrophysics" | "coursework"
period: "2026"
organization: "Optional"
role: "Optional"
summary: "Concise 1–2 sentence summary."
tags: ["Python", "LLM"]
featured: false
repoUrl: "https://github.com/JordanWu1997/..."
diagram: "none" # "rag-agent" | "video-vlm" | "edge-ocr" | "alma-disk" | "none"
highlights:
  - "First key outcome"
order: 40
---

Detailed write-up here.
```
