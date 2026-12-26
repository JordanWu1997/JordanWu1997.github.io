---
title: "Video & Behavior Analysis with CV + VLMs"
category: "applied-ai"
period: "2023–2026"
organization: "C-LINK (訊力科技股份有限公司)"
role: "Technical Lead"
image: "/images/behavior-analysis.jpg"
summary: "Combined computer vision, YOLO-Pose landmarks, and vision-language models (VLMs) for activity recognition and workflow assessment in offline environments."
tags: ["Computer Vision", "VLM", "YOLO-Pose", "Video Analysis", "Python"]
featured: true
diagram: "video-vlm"
order: 2
highlights:
  - "Led video-analysis initiatives integrating classical CV, pose estimation (YOLO-Pose), and vision-language models."
  - "Built offline development environments and contributed directly to on-site implementation."
  - "Created internal behavior datasets, evaluation documentation, and user training for a completed proof of concept."
---

## Overview

Understanding human activity and operational workflows from raw video goes beyond single-frame object detection. At **C-LINK**, I led video-analysis initiatives combining **high-throughput computer vision** with **vision-language models (VLMs)** to capture both spatial geometry and semantic context.

## Pipeline Design

Rather than feeding every video frame into a heavyweight VLM, the pipeline uses lightweight detection and **YOLO-Pose** tracking to isolate salient events and motion patterns first. Structured visual cues and key frames are then routed to a VLM for higher-level activity recognition and workflow assessment.

## Key Contributions

- **Hybrid CV + VLM Architecture:** Bridged fast geometric vision models with semantic reasoning from VLMs for reliable action and workflow understanding.
- **Dataset & Offline Tooling:** Established internal behavior datasets and maintained fully offline development environments suitable for restricted deployment sites.
- **Delivery & Enablement:** Contributed to on-site implementation, wrote technical documentation, and delivered training to conclude a completed proof of concept.
