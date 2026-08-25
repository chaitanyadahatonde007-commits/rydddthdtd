# StudioNova — human-approved YouTube creator system

A local-first creator intelligence dashboard and backend foundation for researching topics, producing original video packages, queueing render work, and recording an explicit approval before publishing.

> **Important:** StudioNova is not an engagement bot. It does not automate views, likes, comments, subscriptions, copyright circumvention, or unattended channel publishing. Those practices can violate platform rules and make a channel less safe. Publishing is intentionally behind an explicit human approval gate.

## What is working now

- Polished responsive creator dashboard
- Project/production briefs persisted locally in `data/studio.json`
- Web-research endpoint that uses Tavily when configured, with a useful offline editorial research mode when it is not
- AI editorial package generator using an OpenAI-compatible endpoint when configured, with a deterministic local fallback
- Production render queue lifecycle: research → develop → queue → review → human approval
- Workspace settings panel for channel identity, niche, audience, brand voice, and Channel ID
- Latest-public-video dashboard sync through the free YouTube Data API
- Key-presence integration display; secrets are never sent to the browser
- Explicit approval endpoint as the required hand-off point for an eventual official YouTube OAuth uploader

## Run locally

```bash
cp .env.example .env
npm install
npm run dev
```

Then open `http://localhost:4173`.

## API keys and setup

Edit your **local** `.env` file; never paste secrets into chat or commit them to Git.

| Capability | Environment variables | Notes |
| --- | --- | --- |
| Live web research | `TAVILY_API_KEY` | Optional. Without it, StudioNova provides an offline research outline. |
| Editorial AI | `OPENAI_API_KEY`, optionally `OPENAI_MODEL` | Optional. If absent, the system generates a safe, structured local fallback. |
| Local LLM | `OLLAMA_BASE_URL` | Presently detected in the UI; add a provider adapter when ready. |
| Read latest public channel videos | `YOUTUBE_API_KEY` + Channel ID in StudioNova Settings | A free Google Cloud/YouTube Data API key is sufficient. |
| Official channel publishing | `YOUTUBE_CLIENT_ID`, `YOUTUBE_CLIENT_SECRET`, `YOUTUBE_REDIRECT_URI` | Use OAuth for the channel owner. Do not use browser-cookie upload bots for a production channel. |

## Recommended production architecture

```text
Tavily / trusted sources ────────┐
                                  ├─ Research agent ─ Editorial agent ─ Fact / rights review
Local or hosted LLM ─────────────┘                              │
                                                                  ▼
Licensed assets + original material ─ Video renderer (FFmpeg/Remotion) ─ QA review
                                                                  │
                                                                  ▼
                                      Explicit human approval ─ Official YouTube OAuth upload
```

### Best next implementation slices

1. **Source ledger:** save URLs, excerpts, dates, and citations with every researched claim.
2. **Provider router:** add Ollama and Gemini adapters behind the same editorial interface.
3. **Render worker:** implement a separate job worker using FFmpeg or Remotion, a licensed media library, local TTS, captions, and a brand kit.
4. **Quality gates:** plagiarism/similarity review, claim-source mapping, licensing checks, profanity/audience checks, title/thumbnail review, and rendered-video QC.
5. **OAuth publishing adapter:** implement the official YouTube Data API upload only after the approval record; keep an audit log of who approved what and when.
6. **Analytics:** ingest channel-owner-authorized metrics and use them to improve future briefs—not to manufacture engagement.

## Security rules

- Keep `.env`, OAuth tokens, and browser profiles out of Git.
- Use only original or properly licensed scripts, narration, music, footage, images, and voices.
- Treat web research as leads, not facts; verify material claims with authoritative sources.
- Disclose synthetic/altered content where YouTube or the audience requires it.
- Use API keys you own and are permitted to use; set budgets, rate limits, and per-provider logging before operating at scale.

## Limits by design

No system can reliably “generate anything” or make the “best” outcome without a defined audience, source quality, brand direction, and human editorial judgment. The system is designed to automate repeatable production work while preserving that judgment where it matters.
