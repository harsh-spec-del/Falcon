# Falcon 5.7 · Incident intelligence

**[Download Falcon 5.7 for Windows x64 (EXE, 133 MB)](https://github.com/harsh-spec-del/Falcon/releases/download/v5.7.0/Falcon-5.7-Setup-x64.exe)**

Run `Falcon-5.7-Setup-x64.exe` to install. Windows may show an unknown publisher warning because the installer is unsigned. No Docker, Python, local model or API key is required.

## Try an investigation

1. Generate a simulated signal on the overview page.
2. Open **Blast radius**, select the signal and choose **Investigate signal**.
3. Review the findings, evidence and confidence. Open **Report & Action** to review the recommendation, risk, impact and rollback plan.

Falcon records the engineer’s decision and never executes remediation.

## Inference and privacy

Online investigations send structured incident categories and evidence aliases through a shared Cloudflare service to Groq GPT-OSS 120B. When the service is unavailable or the shared quota is reached, Falcon uses the deterministic MockLLM fallback.

[Release details](https://github.com/harsh-spec-del/Falcon/releases/tag/v5.7.0) · IITM FedEx SMART Center Hackathon

**Installer SHA-256**

```text
79cb653f2e4d544f6329913745331cd548caef8eba32b2d0f5f7afcd02538782
```
