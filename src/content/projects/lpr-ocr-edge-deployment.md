---
title: "Recognition, Open-Vocab Detection & Edge AI"
category: "applied-ai"
period: "2023–2026"
organization: "C-LINK (訊力科技股份有限公司)"
role: "Applied AI Engineer"
image: "/images/recognition-ocr.jpg"
schematic: "/images/edge-ai.jpg"
summary: "Developed and optimized LPR, OCR, and detection pipelines (YOLO, OWL-ViT, DINO, torchreid) and ported inference workloads to Linux, Docker, OpenVINO, and NVIDIA Jetson."
tags: ["LPR", "OCR", "YOLO", "OWL-ViT", "OpenVINO", "NVIDIA Jetson", "Docker", "Linux"]
featured: true
diagram: "edge-ocr"
order: 3
highlights:
  - "Developed and optimized license plate recognition (LPR) and OCR models for both CPU and GPU deployment."
  - "Built OCR workflows for document extraction, filing, sensitive-information redaction, and industrial identifier verification."
  - "Created a reusable OWL-ViT-assisted annotation workflow to reduce manual labeling effort."
  - "Ported AI services to edge hardware and built cross-platform benchmarking scripts across CPUs, GPUs, and accelerators."
---

## Overview

Real-world computer vision lives at the intersection of model accuracy, data efficiency, and hardware constraints. At **C-LINK**, I built production recognition and detection pipelines and engineered the Linux/edge deployment stack that keeps them running reliably in the field.

## Key Workstreams

### License Plate Recognition & OCR
- Developed and optimized recognition models for CPU and GPU inference, collaborating closely with software teams to integrate them into operational systems.
- Built OCR pipelines for document extraction and filing, sensitive-information redaction, and industrial identifier verification.
- Integrated production-line validation, alerting, service packaging, and ongoing model updates.

### Detection, Feature Engineering & Traditional CV
- Developed detection and image-similarity prototypes combining modern models (**YOLO**, **OWL-ViT**, **YOLOE**, **DINO**, **torchreid**) with traditional vision methods such as background detection and optical flow.
- Evaluated open-vocabulary detection and built a reusable **OWL-ViT-assisted annotation workflow** to cut manual dataset curation effort.

### System Design & Edge Deployment
- Designed and maintained Linux training environments using Docker.
- Ported vision applications to embedded and edge devices (**OpenVINO**, **NVIDIA Jetson**).
- Wrote cross-platform benchmarking scripts to compare CPU, GPU, and accelerator inference performance and supported field troubleshooting.
