# F.A.L.C.O.N - FedEx Autonomous Log & Condition Observer Network

## Download and install

**[Download FALCON for Windows x64 (EXE, 133 MB)](https://github.com/harsh-spec-del/Falcon/releases/latest/download/Falcon-Setup-x64.exe)**

1. Click the download link above. If your browser asks where to save the installer, choose **Downloads**.
2. Open **Falcon-Setup-x64.exe**. The installer is unsigned, so Windows may show an unknown publisher warning. You can verify the file against the SHA-256 checksum on the [official release page](https://github.com/harsh-spec-del/Falcon/releases/latest).
3. Open **Falcon** from the Start menu. On first launch, the guided tour introduces the workflow. Select **Tour** in the top bar to replay it at any time.

The installer includes the desktop app and its local investigation service. You do not need Docker, Python, a local AI model or a personal API key. Connect to the internet to use Groq.

## Investigate your first incident

FALCON helps an engineer turn an alert into a reviewable change proposal. For your first run, follow **one signal** from generation to review. Keep its service name, timestamp and signal ID handy so you can recognise it across views.

### 1. Generate a signal in Overview

Select **Generate now**. The simulator creates a random incident with observations from a healthy run and a failing run. Find the newest entry under **Live monitoring** and note the reported symptom.

If you are following the tour, use **Generate event** on the first card. The tour follows that event through the investigation. You can drag the card by its header or minimise it to interact with the highlighted controls.

### 2. Read the visualisations

| View | What to look for |
| --- | --- |
| **World** | Drag the globe to rotate it. Each coloured dot represents a record or entity. Select a layer to highlight it, hover over a dot to inspect it, or click a dot to open its signal in Inbox. Lines show relationships. A large cluster alone says nothing about severity. |
| **Strata** | Select a layer to see which records belong to it. Use this view to connect an alert with the services, changes and observations available for investigation. |
| **Health** | Look for services or layers under pressure. Check their measurements before concluding that a service failed. |
| **Signals** | Press Play or drag the history slider to replay events. Follow the highlighted records across the lanes to see which symptoms appeared together or recurred. |

### 3. Check the incident in Inbox

Select the event under **Live monitoring**, or open **Inbox** and search by signal ID or service. Use the severity and status filters to narrow the queue.

Check the service, environment and detection time. Read the **Impact summary** to see which components have recorded symptoms and which measurements are missing. The incoming severity is the alert source’s assessment. FALCON evaluates it again during triage.

### 4. Trace the blast radius

Open **Blast radius** for the selected signal.

- **Radial** centres the service that raised the alert. Select another service to inspect its connection to the reporting service.
- **Hierarchical** groups services by dependency distance. Follow the arrows to distinguish direct dependencies from more distant ones.

Read the sequence from the healthy baseline through the suspected trigger, failure and downstream effects. Select a step and open its citations to check the underlying values. A dependency link shows where a failure could spread. A measured symptom is needed to establish actual impact.

### 5. Run the investigation

Choose **Investigate signal** in Blast radius or Inbox. FALCON evaluates the alert, collects available evidence, compares possible explanations and saves the result. Open **Investigations** to revisit a saved run without generating a new one.

| Tab | Question it answers |
| --- | --- |
| **Findings** | Did an incident occur? Which explanation best fits the evidence? Check the observed value against its threshold, the competing explanations and any missing information. |
| **Evidence** | What supports or challenges the diagnosis? Open a cited record to inspect its source, timestamp, redacted content and validation status. |
| **Timeline** | Did the suspected trigger happen before the failure? Look for gaps and conflicting timestamps. |
| **Trace** | How did FALCON reach the result? Review the investigation stages, provider, model calls, token usage and tool calls. |

**Detection confidence and root-cause evidence strength answer different questions.** A sustained increase in HTTP errors can establish that a service is failing. It does not establish that the latest deployment caused the failure. Compare the affected revision with a healthy one under similar load. If that comparison is missing, an **Inconclusive** diagnosis can be the right result.

### 6. Review the recommendation and record a decision

Open **Report & Action** and select the matching investigation. Check the recommendation against its cited evidence. Review the prerequisites, proposed change, expected impact, risks, validation steps and rollback conditions. Use **Full investigation** to return to the supporting records.

| Decision | When to use it |
| --- | --- |
| **Approve** | The evidence supports the plan and its prerequisites, risks and rollback conditions are understood. |
| **Defer** | The decision should wait for a dependency, change window or further review. |
| **Send back** | The engineer needs more evidence or a revised proposal. Specify what is missing. |
| **Reject** | The proposal is unsuitable or unsafe. Record why. |

Enter a justification and confirm the decision. Finishing the tour does not approve anything. If approval is unavailable, inspect the evidence gaps and any conditions listed in the report.

### 7. Export the handoff and verify recovery

Export **JSON** for the structured investigation package or **Markdown** for a readable engineering report. Export again after review to include the latest decision.

**Approval does not apply a fix or resolve the incident.** An engineer carries out any authorised work separately. After independently verifying recovery, return to the incident in **Inbox**, select **Confirm recovery** when available and record what you checked.

## Try a second investigation

- **Missing evidence** removes the comparison run. Check whether FALCON identifies the gap and qualifies its conclusion.
- **Factor test** varies two settings independently. In Findings, check which explanation survives the comparison and why the other was eliminated.
- **Add signal** in Inbox lets you enter your own observations or import a JSON signal. Use sanitised test data.

## Technology stack

| Component | Technology and role |
| --- | --- |
| Desktop | Electron and NSIS package the Windows application. PyInstaller bundles the local Python service. |
| Interface | React, TypeScript and Vite power the workspace. HTML Canvas renders the interactive World and Signals views. |
| Investigation service | Python, FastAPI, Uvicorn and Pydantic handle local requests, validation and investigation orchestration. |
| Storage | SQLAlchemy and SQLite store desktop investigation history and review decisions locally. |
| AI inference | A Cloudflare Worker sends constrained requests to Groq’s GPT-OSS 120B for follow-up evidence selection and hypothesis prioritisation. Local checks validate the selections against available evidence. |
| Fallback | MockLLM provides deterministic local behaviour when online inference is unavailable. |

## Important notes

- **Human control.** FALCON is a read-only advisor for investigated systems. It records decisions locally and cannot deploy changes, restart services or modify infrastructure.
- **Simulation.** Generated incidents use synthetic telemetry. Several records from the same simulation can share a common origin. They do not automatically count as independent confirmation.
- **Connectivity and quotas.** Online inference uses a shared allowance. If the network or service is unavailable, or the quota is exhausted, FALCON falls back to MockLLM. Check **Trace** to see what ran.
- **Privacy.** The shared inference service receives structured categories, observation fields and evidence aliases. Keep credentials and personal data out of imports, and review exported reports before sharing.
- **Confidence.** Confidence labels describe the available evidence. They are not calibrated probabilities. Where evidence is weak or contradictory, use the listed gaps to guide the next investigation.
