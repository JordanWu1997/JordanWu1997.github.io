---
title: "Local LLMs, RAG & Agentic AI Expert System"
category: "applied-ai"
period: "2023–2026"
organization: "C-LINK (訊力科技股份有限公司)"
role: "Lead Applied AI Engineer"
image: "/images/local-ai.jpg"
schematic: "/images/local-rag-schematic.png"
schematicDark: "/images/local-rag-schematic-dark.svg"
summary: "Led end-to-end delivery of a locally deployed expert system with retrieval-augmented generation (RAG), reusable knowledge-base workflows, speech interaction, and an agentic AI extension."
tags: ["Local LLM", "RAG", "VLM", "Agentic AI", "Whisper", "TTS/STT", "Python"]
featured: true
diagram: "rag-agent"
order: 1
highlights:
  - "Led a locally deployed expert system from proof of concept through completed delivery."
  - "Co-designed system architecture and implemented retrieval-augmented generation (RAG) pipelines."
  - "Established a reusable knowledge-base ingestion and construction workflow for internal teams."
  - "Designed an agentic AI extension and evaluated local LLM serving platforms and speech-enabled (Whisper / TTS / STT) interfaces."
---

## Overview

Modern organizations increasingly need language-model capabilities that run **entirely on-premises**—respecting data sensitivity, offline constraints, and predictable compute budgets. At **C-LINK**, I led the development of a locally deployed expert system from initial proof of concept through production delivery.

## System Architecture

The system pairs structured local document ingestion with hybrid retrieval, local language-model inference, and an extensible agentic tool loop. Separating knowledge-base construction from runtime serving made it straightforward for teams to refresh domain knowledge without retraining weights.

## Key Contributions

- **Knowledge-Base Engineering:** Established a reusable workflow for parsing, chunking, indexing, and validating domain documents so new projects could stand up a local RAG assistant rapidly.
- **RAG & Architecture:** Collaborated on retrieval strategies, citation grounding, and evaluation procedures to minimize hallucination across internal technical documentation.
- **Agentic AI Extension:** Began designing multi-step tool-calling extensions that let the expert system coordinate search, structured extraction, and downstream software actions.
- **Multimodal & Speech Exploration:** Evaluated local LLM platforms alongside speech-to-text (Whisper) and text-to-speech pipelines, demonstrating spoken local-LLM interaction and multimodal workflows combining speech, vision, and language.

## Why It Matters

Building local, privacy-preserving agentic systems requires balancing model capability, latency, memory footprint, and deterministic guardrails—constraints that directly inform how I design modern AI applications today.
