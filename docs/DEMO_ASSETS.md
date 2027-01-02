# Documentation screenshots and generated scenarios

Scenes generated on 2026-09-26. UI recaptured on 2027-01-02 from main `2011d58`. See [acceptance results](../spec/ACCEPTANCE.md) for performance measurements.

## Provenance

- Camera scenes: generated using the built-in **imagegen** tool; fictional people and rooms, no live camera capture.
- Screenshots: actual repository HTML/CSS/JavaScript served by `scripts/docs_preview.py`, captured by [Playwright](../scripts/capture-demo.cjs) in Chinese.
- Mobile images: responsive browser viewport **390 × 844**, with **390 × 1320** for recordings. This is not a physical iPhone/Safari test or a native iOS app.
- Desktop: 1480 × 970 CSS pixels, full-page host/settings captures; 1480 × 600 QR page, cropped score and timeline panels. Screenshot sizes can differ from CSS viewport dimensions due to scrolling/device scale.
- The preview has isolated HTTP fixture routes, a dummy socket adapter, static image frames, and explicitly synthetic per-source scores, recording settings, and timeline intervals. It imports no production camera, model or Tailscale services. Sharing does not request camera permission in this preview.
- The demo QR encodes `https://example.com/vlm-monitor-demo`. It intentionally grants no access to a real host.

## Assets

| File in `assets/` | Purpose |
| --- | --- |
| `host-dashboard.jpg` | Latest host dashboard: two sources, per-camera mode, cards, scores and timeline |
| `host-settings.jpg` | Analysis modes, sensitivity, threshold and storage settings |
| `event-timeline.jpg` | Event timeline with fictional intervals and recording coverage |
| `qr-join.jpg` | Host QR and phone connection instructions |
| `phone-watch.jpg` | Mobile gallery after opening the QR entry page |
| `phone-focus.jpg` | Mobile single-source view with playback options |
| `phone-share.jpg` | Mobile camera sharing form, synthetic preview |
| `recordings.jpg` | Scene-change timeline, simulated event and recording controls |
| `scores-person-pet.jpg` | Presence bars for a person and pet fixture |
| `scores-fire-smoke.jpg` | Presence bars for a fire and smoke fixture |
| `scenario-person-pet.png` | Generated living-room frame |
| `scenario-fire-smoke.png` | Generated kitchen frame |

## December 27 UI checks

The `ui-*-20261227` folders contain browser test captures with synthetic scenes. [Monitoring effects](assets/ui-glass-20261227/monitor-demo.mp4) and [CV overlay](assets/ui-cv-20261227/monitor-demo.mp4) are silent H.264 clips at 390 × 844. The [temporal comparison](assets/ui-temporal-20261227/comparison.png) shows the later CV revision. See the [design notes](../spec/design.md) for the test conditions.

## Illustrative values

Screenshots use fixed values. The [offline model check](../scripts/benchmark_decisions.py) uses the same images separately. Hand-authored fixture scores keep UI documentation deterministic. Each scenario has its own present/absent/unknown distribution, not one softmax across all scenarios.

| Fixture | Person | Baby distress | Fire | Smoke | Pets |
| --- | ---: | ---: | ---: | ---: | ---: |
| Host / living room | 97% | 1% | 1% | 2% | 93% |
| Phone / kitchen | 1% | 1% | 94% | 88% | 2% |

Unknown is 1% per field in these fixtures; absent is the remainder. Timeline intervals, recording capacity, and zero or unavailable timing values are fixture placeholders, not measured speed or actual recordings. Actual inference scores are uncalibrated; uncertain evidence can yield no numeric distribution.

## Reproduce

```bash
npm ci
npm run docs:shots
# Optional interactive preview
.venv/bin/python scripts/docs_preview.py
```

Use a project Python environment with Flask and qrcode, Node 20+, and Chromium. Override `VLM_DOCS_PYTHON`, `VLM_CHECK_CHROMIUM` and `VLM_DOCS_OUTPUT` as needed.

1. Open `http://127.0.0.1:5055/#monitor` for the host, `#connect` for the QR guide, or `/join` for the phone.
2. The default selected fixture is the living room. Use the camera focus button to switch the view, or POST `{"source_id":"phone-kitchen"}` to the preview's `/api/sources/select` endpoint.
3. Capture desktop full page and the Scenario scores panel; use a 390 × 844 viewport for mobile gallery/sharing captures. Keep the demo disclosure visible or preserve the fixture label in cropped charts.
4. Close the preview server when finished. The production service on port 15050 is unaffected.

Only mode bootstrap and selection of the two fixture sources are supported POST actions. Other changes return 403. These demo routes are not mounted by the production server.

## Generation prompts (verbatim)

### Person and pet

> Generate one photorealistic wide 16:9 synthetic home security camera example photograph for an open source monitoring software README. Fixed elevated corner camera viewpoint, bright modern living room, adult parent in casual clothing entering through doorway on the left, a golden retriever sitting near couch on the right, realistic natural afternoon light, entire room visible, uncluttered, ordinary lived-in home. No fire, no smoke, no children, no distress. No words, no logos, no overlays, no UI. This is a fictional staged scenario to demonstrate person and pet detection; no real person likeness. High photographic fidelity, surveillance wide-angle but no heavy distortion.

### Fire and smoke

> Create a single photorealistic 16:9 fictional camera frame for a software documentation demo of fire and smoke detection. Wide fixed smartphone camera view of an empty residential kitchen in daylight. A small pan on the stove has clearly visible orange flames and a visible modest plume of gray smoke rising toward the extractor hood. No people, no pets, no children, no injuries, no ruined building. Clearly staged synthetic incident scenario, realistic photographic materials and light, flames and smoke readily visible at thumbnail size. Kitchen mostly undamaged, panoramic view includes countertop and cabinets. No text, no logos, no security camera overlays, no UI.
