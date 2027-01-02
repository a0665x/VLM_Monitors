# VLM Monitor

**English** · [繁體中文](README.zh-TW.md)

A local-first, multi-camera AI monitoring console for Linux. Connect USB cameras or share a phone camera over WebRTC, then watch multiple feeds from a browser and configure visual events for each source. No cloud API key is needed for the local analysis modes.

[Use cases](#event-scenarios) · [Screenshots](#current-interface) · [Quick start](#quick-start-with-docker) · [Phone client](#phone-client) · [Models](#analysis-modes-and-models) · [Agent API](#agent-integration)

- **Multi-camera monitoring:** discover USB cameras while the service is running, view multiple USB and phone sources, and switch focus without losing the other feeds.
- **Per-camera analysis:** select CV, JEV (multi-scenario judgments), VLM (visual descriptions and prompts), or Off. Review the selected source's scores, inference FPS and latency.
- **Private WebRTC access:** scan a QR code to join over a private Tailscale network. Authorized clients can watch or share cameras; recording and account data stay on the host.

## Current interface

The server console brings live views, individual camera modes, scenario cards, inference scores and recording controls together.

![English server console showing two camera sources, individual detection modes, built-in and custom scenario cards](docs/assets/en/host-dashboard.jpg)

[View the full dashboard](docs/assets/en/host-dashboard-full.jpg) · [Screenshot provenance and reproducible capture](docs/DEMO_ASSETS.md)

> Screenshots taken from the actual current main WebUI (base `2011d58`, 2027-01-02). All camera images, scores, event intervals, account names and QR codes are isolated documentation fixtures. They do not show live inference, actual recordings or measured FPS.

## Event scenarios

Configure the visual cues that matter for your home or another authorized space. The built-in scenarios and user-defined examples use the same scenario-card interface.

| Category | Example event | Availability / scope |
| --- | --- | --- |
| Fire safety | Visible flame or smoke | Built-in: Fire, Smoke |
| Home security | Person appears | Built-in: Person |
| Home security | Possible intrusion or unexpected entry | Custom example; visible entry only, not an assessment of identity, permission or intent |
| Entrance | Person at the door / visitor | Custom example; requires the appropriate camera view |
| Baby care | Baby visibly crying or distressed | Built-in: Baby distress; visual cues only, not audio |
| Elder care | Possible fall / person on the floor | Custom example; requires human review, not a fall diagnosis |
| Pets | Cat or dog visible | Built-in: Pets |
| Other visual activity | Scene changes or a user-defined condition | CV or a custom scenario, depending on the chosen analysis mode |

An event can appear as a time interval for the corresponding camera. Use the source selector to switch between its scenario timeline and the all-camera overview, where each source has its own lane. The captures below show fictional intervals, not live surveillance data.

![Per-camera event timeline with scenario lanes](docs/assets/en/event-timeline.jpg)

![All-camera timeline with independent source lanes](docs/assets/en/all-cameras-timeline.jpg)

| Living-room example | Kitchen example |
| --- | --- |
| ![Illustrative person and pet scores](docs/assets/en/scores-person-pet.jpg) | ![Illustrative flame and smoke scores](docs/assets/en/scores-fire-smoke.jpg) |

Custom scenarios in the demo are configured examples, not additional pretrained or independently validated detectors. The sample scores for them remain unknown. Do not use VLM Monitor as a substitute for a certified smoke alarm, medical monitoring device, emergency response system or human supervision. Only monitor cameras and spaces you are authorized to use.

## Quick start with Docker

On an Ubuntu or Debian host, run from the repository root. You can start before connecting a USB camera, or use only phone camera sharing.

```bash
./run.sh
```

For a first installation, choose `w` (or press Enter in a fresh directory). The [guided setup](spec/SERVICE.md#docker-主機) checks Docker and permissions, lets you select a model, then builds and starts the monitor. To preview the steps without installing, run `./run.sh docker-first --dry-run`.

1. Multiple USB cameras and phones can appear together. The first connection prefers `/dev/video0` as the primary camera; use `VIDEO_DEVICE=/dev/video2 ./run.sh` to set a preference. Press Enter at model selection for SigLIP 2 (approximately 785 MB, CPU). Other selections install their own dependencies; no separate uv, pip or Ollama installation is required beforehand.
2. On the host, open [administrator setup](http://127.0.0.1:15050/setup) and use the one-time setup code displayed in the terminal. To retrieve the code again, run `./run.sh docker-account`. Never put setup codes in QR images or chat.
3. Sign in to the [server console](http://127.0.0.1:15050/), check the preview, choose a camera and scenarios, then enable **AI monitoring**. The edge animation indicates monitoring; an alert switches the border to red.
4. In **Recordings**, select a source and date. Enable recording only when needed. Playback samples scene changes and events; exports include MP4 and timestamp JSON.

| Daily operation | Command |
| --- | --- |
| Check services, video and models | `./run.sh docker-status` |
| Follow service logs | `./run.sh docker-logs` |
| Stop the service without deleting accounts or recordings | `./run.sh docker-down` |
| Restart using the existing image | `./run.sh docker-up --no-build` |
| Open the interactive menu | `./run.sh menu` |

For native installation, dependencies, environment variables, permissions and model setup, see [deployment](spec/SERVICE.md) and [runtime](spec/RUNTIME.md).

## Phone client

1. Connect the host and phone to the same private Tailscale network. Run `./run.sh docker-tailnet` on the host to enable private HTTPS. Open **Connect phones** and scan the QR code. The QR contains only the join URL; sign-in is still required. You can preview the [client page](http://127.0.0.1:15050/join) on the host.
2. Choose a feed in **All cameras** to enlarge it. Live playback uses WebRTC (WHEP); HLS is an optional compatibility mode.
3. Open **Share my camera**, enter a name, choose the lens and tap **Start sharing**. Allow camera access only when you intend to share. Microphone audio is off by default. Keep the page in the foreground while publishing via WebRTC (WHIP), and tap **Stop sharing** when finished.

![English phone connection page; demonstration QR only](docs/assets/en/qr-join.jpg)

| Multi-camera view | Single-camera playback |
| :---: | :---: |
| <img src="docs/assets/en/phone-watch.jpg" alt="English mobile multi-camera view" width="280"> | <img src="docs/assets/en/phone-focus.jpg" alt="English mobile enlarged feed and playback options" width="280"> |
| **Share a phone camera** | **Personal recordings and playback** |
| <img src="docs/assets/en/phone-share.jpg" alt="English camera sharing form" width="280"> | <img src="docs/assets/en/recordings.jpg" alt="English recording playback and event timeline" width="280"> |

These are responsive browser screenshots of the current WebUI, not native iOS App or physical-device acceptance tests.

## Analysis modes and models

| Mode | When to use it |
| --- | --- |
| CV | Monitor visual changes without model weights; five sensitivity levels |
| JEV | Compare a frame with multiple visual conditions; options include local SigLIP 2, SmolVLM or Laya |
| VLM | Describe scenes or evaluate a custom visual prompt with an available local vision model |
| Off | Watch a source without detection |

The settings page shows analysis type, model, frequency, scenarios, score threshold, sensitivity and recording capacity.

<details>
<summary>Expand the English settings screenshot</summary>

![English analysis settings and recording capacity](docs/assets/en/host-settings.jpg)

</details>

For Ollama, choose **Settings → Analysis mode → Vision engine → Ollama**, then select **Model → Add model…**. Choose a local model from the [Ollama vision catalog](https://ollama.com/search?c=vision), paste a name (such as `molmo3:4b`) or the full `ollama run molmo3:4b` command and select **Download model**. After installation, select the new model to switch. Docker uses the host network to share the weights at `127.0.0.1:11434`.

To install other models, run `./run.sh models` or choose `p` in the menu. Review the purpose, size and dependencies first; enter `0` to skip. Docker prepares SigLIP 2 by default; native installation defaults to Ollama's `qwen2.5vl:3b`. Installing an additional model does not switch the monitoring mode.

```bash
./run.sh models --dry-run
./run.sh models --model smolvlm --dry-run
```

| Requirement | Option |
| --- | --- |
| Visual changes or movement | [CV scene changes](spec/design.md#cv-畫面變化); keep the browser tab visible for browser CV |
| Local multi-scenario visual judgments | SigLIP 2, `smolvlm`, or `laya` |
| Visual description followed by text classification | `qwen` or `ollama:laya` with an additional vision model |
| Scene description or custom prompting | Ollama Qwen VL / Llama Vision, or an available vLLM backend |

See [model installation](spec/SERVICE.md#模型安裝引導), [analysis modes](spec/ANALYSIS.md) and [measured acceptance results](spec/ACCEPTANCE.md). SigLIP 2 scores are uncalibrated; insufficient visual evidence can produce an unknown result. Optional [TypeSafe Jev](https://docs.typesafe.ai/images) sends images to a third party and is disabled by default. It requires a host key, explicit transmission enablement and confirmation of the selected camera.

## Agent integration

[Agent integration guide](spec/AGENT_API.md) · [OpenAPI 3.1](spec/openapi-v1.json) · [MCP tools](scripts/monitor_agent.py)

Authorized agents can operate scoped monitor controls, check recording state and retrieve the user's own recordings. Unattended host CV can continue after closing the browser tab. Administrators create expiring keys with explicit permissions; no agent key exists by default.

## Architecture, demos and development

[Specification search](graphify-out/spec-graph.html) and [full graph](graphify-out/graph.html) are offline HTML views. On GitHub, see the [graph report](graphify-out/GRAPH_REPORT.md), [measured model acceptance](spec/ACCEPTANCE.md) and [design specification](spec/design.md). The [monitoring effects clip](docs/assets/ui-glass-20261227/monitor-demo.mp4) and [CV demo](docs/assets/ui-cv-20261227/monitor-demo.mp4) are earlier synthetic visualizations, not the current screenshot set.

For end-to-end validation with an available USB camera, Node.js 20+ and Chromium supporting H.264, stop any monitor service you have started, then run:

```bash
npm ci
./run.sh verify
```

The verifier uses an isolated test account. Live footage is used locally only for viewing and analysis; recording tests use a simulated phone. Reports are saved to `temp/verification/acceptance.md` and `acceptance.json`.

[BDD](spec/BDD.md) · [Testing methods](spec/TESTING.md) · [Project map](spec/PROJECT_MAP.md) · [Graphify](spec/GRAPHIFY.md) · [iOS integration notes](spec/IOS_CLIENT.md) · [Troubleshooting](spec/TROUBLESHOOTING.md)
