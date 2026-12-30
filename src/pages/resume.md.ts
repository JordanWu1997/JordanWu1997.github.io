import type { APIRoute } from 'astro';
import { profileMarkdown } from '../data/profile';
import { SITE } from '../data/site';

export const GET: APIRoute = async () => {
  const md = `# ${SITE.name}
${SITE.location} | ${SITE.email} | [GitHub](${SITE.github}) | [LinkedIn](${SITE.linkedin})

${profileMarkdown()}

## Technical Skills
- **LLM & Agentic AI:** Local LLMs, RAG, VLMs, Ollama, Agentic Workflows, Whisper / STT / TTS
- **Computer Vision:** YOLO, YOLO-Pose, OWL-ViT, YOLOE, DINO, torchreid, OCR / LPR, Optical Flow
- **Deployment & Infra:** Python, Linux, Docker, OpenVINO, NVIDIA Jetson, Git, Benchmarking
- **Science & Data:** NumPy, Matplotlib, Jupyter, ALMA Data, RADMC-3D, Numerical Analysis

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
