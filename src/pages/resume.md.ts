import type { APIRoute } from 'astro';
import { SITE } from '../data/site';

export const GET: APIRoute = async () => {
  const md = `# ${SITE.name}
**Applied AI & Data Science Engineer**
${SITE.location} | ${SITE.email} | [GitHub](${SITE.github}) | [LinkedIn](${SITE.linkedin})

## Summary
Applied AI & Data Science engineer grounded in physics and astrophysics. Experienced delivering production computer vision, OCR/LPR, VLM, local LLM/RAG, agentic AI, and edge-deployed systems from dataset curation and training through Linux/Docker packaging and on-site integration.

## Experience
### C-LINK 訊力科技股份有限公司 (2023–2026)
- **Local LLMs, RAG & Agentic AI:** Led end-to-end delivery of a locally deployed expert system from proof of concept through completed delivery. Co-designed architecture, implemented RAG and reusable knowledge-base construction workflows, began designing an agentic AI extension, and evaluated local LLM platforms and Whisper STT/TTS spoken interaction.
- **Video & Behavior Analysis:** Led initiatives combining computer vision, YOLO-Pose, and VLMs for activity recognition and workflow assessment. Built offline development environments, contributed to on-site implementation, established internal behavior datasets, and delivered documentation and training.
- **License Plate Recognition, OCR & Detection:** Developed and optimized LPR and OCR models for CPU/GPU deployment across document extraction, filing, sensitive-information redaction, and industrial identifier verification. Applied YOLO, OWL-ViT, YOLOE, DINO, torchreid, optical flow, and built an OWL-ViT-assisted annotation workflow.
- **Edge Deployment & Data Engineering:** Maintained Linux/Docker training environments, ported applications to OpenVINO and NVIDIA Jetson, wrote cross-platform benchmarking scripts, and implemented mathematical traffic-conflict indicators for aerial trajectory analysis.
- **Technical Leadership:** Led technical workstreams, mentored interns, gave invited AI talks, and contributed to Git workflows, Linux security configuration, vulnerability remediation, and ISO/IEC 27001 engineering documentation.

## Technical Skills
- **LLM & Agentic AI:** Local LLMs, RAG, VLMs, Ollama, Agentic Workflows, Whisper / STT / TTS
- **Computer Vision:** YOLO, YOLO-Pose, OWL-ViT, YOLOE, DINO, torchreid, OCR / LPR, Optical Flow
- **Deployment & Infra:** Python, Linux, Docker, OpenVINO, NVIDIA Jetson, Git, Benchmarking
- **Science & Data:** NumPy, Matplotlib, Jupyter, ALMA Data, RADMC-3D, Numerical Analysis

## Education & Research
### National Tsing Hua University (2020–2022)
- Physics & Astrophysics research:
  - Protoplanetary Disk Substructure (ALMA DSHARP survey, 2019–2022)
  - Young Stellar Object Identifier (multi-band photometry, 2018–2022)
  - HD 163296 Radiative Transfer Modeling (RADMC-3D, ALMA USSP)

## Selected Open-Source Projects
- **Local LLM Applications:** https://github.com/JordanWu1997/LLM_Application
- **Computer Vision Applications:** https://github.com/JordanWu1997/CV_Application
- **Protoplanetary Disk Substructure:** https://github.com/JordanWu1997/PPDisk_Substructures
- **Young Stellar Object Identifier:** https://github.com/JordanWu1997/YSO_Identifier
`;

  return new Response(md, {
    headers: { 'Content-Type': 'text/markdown; charset=utf-8' },
  });
};
