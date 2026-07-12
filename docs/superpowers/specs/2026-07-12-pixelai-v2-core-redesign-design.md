# PixelAI v2 — Core Redesign Design

**Date:** 2026-07-12
**Status:** Approved by owner (Alfred)
**Predecessors:** this repo's `main` branch (Next 14 + NextUI + Firebase prototype), `../ai-sdk-image-generator` (AI SDK v4 thumbnail-generator fork of Vercel's template)

## 1. Context and goal

PixelAI is an AI-powered thumbnail generator. Two prior codebases exist:

- **pixelai** — a working prototype with a dual-provider (Stability AI, HuggingFace) server-side generation pipeline and Firebase Auth, but with unenforced auth (commented-out `AuthWrapper`, unauthenticated public generation API), no persistence of generated images, stubbed pages, an architecturally broken Firebase static-hosting deploy (static export config vs. server API routes), and an abandoned Clerk migration in CI.
- **ai-sdk-image-generator** — a fork of Vercel's template extended into a YouTube thumbnail generator. Its multi-provider parallel fan-out core (provider registry, per-provider requests, timeout handling, per-provider retry) is the strongest architecture in either repo, but it is a stateless demo (no auth, no rate limiting, no persistence, base64-in-state images) on outdated majors (AI SDK v4, Next 15, Tailwind v3).

**Decision:** rebuild fresh *inside the `pixelai` repository* on the `v2-rebuild` branch — a wholesale replacement (new dependency tree, new app code) rather than an incremental evolution of the old code. The repo, remote, and git history are kept; the old app remains recoverable in history and consultable at `origin/main` while pieces are ported. The rebuild adopts the template's engine *design* on current dependency majors and adds the product layers neither repo has.

**Product scope:** a neutral image-generation engine with the **thumbnail experience as the first product surface**. Future surfaces (general image generation) reuse the engine untouched.

**V1 scope:** generation engine + thumbnail UI + enforced auth + history/storage + rate limiting/quotas. **Deferred to v2:** billing/subscriptions (Stripe), job-based generation service, video-scale outputs.

## 2. Stack

| Layer | Choice |
|---|---|
| Framework | Next.js App Router — latest stable major at scaffold time (16 as of this writing), React 19, TypeScript strict |
| UI | Tailwind v4 + shadcn/ui (replaces NextUI/HeroUI) |
| AI | AI SDK — latest stable major at scaffold time (v7 docs are current as of this writing; stable `generateImage` from `ai`) |
| Auth | Firebase Auth (email/password, Google, GitHub) — client SDK on the front end, `firebase-admin` ID-token verification on every protected API route |
| Data | Firestore (`users`, `generations`) |
| Image storage | Vercel Blob (public URLs) |
| Hosting | Vercel (replaces broken Firebase static hosting) |

At implementation time, verify exact current APIs against official docs (ai-sdk.dev, nextjs.org, vercel.com/docs) before writing code; do not rely on memorized signatures.

## 3. Repo layout

```
app/
  page.tsx                  # landing (ported branding/hero from pixelai)
  dashboard/                # generator surface
  history/                  # gallery of past generations
  api/generate/route.ts     # the one generation endpoint
lib/
  ai/                       # engine: registry.ts, adapters/, prompt-builder.ts
  firebase/                 # client.ts, admin.ts, auth helpers
  storage/                  # blob upload
  quota/                    # transactional quota check + plan config
components/
  ui/                       # shadcn primitives
  generator/                # form, provider select, result cards
  gallery/
  auth/                     # AuthGate, login/register forms
docs/superpowers/specs/     # this doc and successors
```

## 4. Generation core (the engine)

Neutral and thumbnail-agnostic. Three pieces:

### 4.1 Provider registry (`lib/ai/registry.ts`)

Each entry: display metadata (name, icon, color), model configs (performance/quality tiers, capability flags such as `img2img`), and a factory returning an AI SDK image model.

- **First-party AI SDK providers:** OpenAI (`@ai-sdk/openai`, gpt-image), Replicate (`@ai-sdk/replicate`, FLUX), Fal (`@ai-sdk/fal`) or Fireworks (`@ai-sdk/fireworks`) — pick per key availability at implementation.
- **Custom adapters:** Stability AI and HuggingFace have no first-party AI SDK image provider. Port pixelai's existing REST/inference code (`lib/ai/stability.ts`, `lib/ai/huggingface.ts`) behind the AI SDK `ImageModel` interface so the registry treats all providers uniformly.
- Dimension-format abstraction from the template (`size` vs `aspectRatio` per provider) is kept.

### 4.2 API route (`POST /api/generate`)

One provider per call; the client fans out N parallel requests (Approach A — chosen over single-provider and job-based alternatives). Per-request server flow:

1. Verify Firebase ID token (`firebase-admin`). Unauthenticated → 401. No exceptions.
2. Validate input (prompt length, provider/model whitelist, dimension whitelist).
3. Transactional quota check (see §7). Over quota → 429 with clear message.
4. `generateImage` with a 55-second `abortSignal` timeout (under Vercel's function cap).
5. Upload the image to Vercel Blob.
6. Write a `generations` doc to Firestore.
7. Return `{ url, generationId, provider, timing }`.

The image is persisted **before** the client sees it — history is never a separate code path. Failures return classified, sanitized errors (timeout / auth / rate-limit / content-policy / quota); full detail goes to server logs with a per-request ID.

### 4.3 Prompt layer (`lib/ai/prompt-builder.ts`)

A neutral `buildPrompt(spec)` core that assembles positive/negative prompts from a structured spec. The thumbnail surface composes it with 16:9 defaults, style presets, emotion presets, and overlay-text guidance (ported from the template fork's `prompt-builder.ts`). Style/negative-prompt strings live in one place — no duplication across provider files (a pixelai defect).

## 5. Auth and security

- Firebase Auth flows ported from pixelai (email/password, Google, GitHub). **Every** auth method writes/merges `users/{uid}` on sign-in (fixes pixelai's social-login TODO).
- Enforcement is server-side: ID token on every generation/history-mutation request, verified with `firebase-admin`. Client-side `AuthGate` on `/dashboard` and `/history` is UX only, not security.
- Exactly **one** dev auth-bypass mechanism: a single server-checked env flag, active only outside production. Replaces pixelai's two conflicting flags.
- Password reset via Firebase's built-in email flow (replaces the `export {}` stubs).
- No diagnostic endpoint equivalent to pixelai's `/api/test-ai` (it disclosed key configuration and burned quota publicly).

## 6. Data model and storage

**Firestore:**

- `users/{uid}`: `displayName`, `email`, `photoURL`, `plan` (`"free"` initially), `quotaUsedToday`, `quotaResetAt`, `createdAt`.
- `generations/{id}`: `uid`, `prompt` (final string), `spec` (structured form input), `provider`, `model`, `width`/`height` or `aspectRatio`, `blobUrl`, `timingMs`, `status` (`"succeeded"` | `"failed"`), `createdAt`. One doc per provider result.

**Vercel Blob:** actual images at `pixelai/{uid}/{generationId}.png`, public access. No base64 in React state, Firestore, or API responses beyond the transient server-side handoff.

Firestore security rules: users read/write only their own `users` doc; `generations` readable/deletable only by their `uid` owner; writes to `generations` come only from the server (admin SDK bypasses rules).

## 7. Quotas / rate limiting

Firestore transaction on `users/{uid}` before generation:

- Lazily reset `quotaUsedToday` to 0 when `quotaResetAt` has passed (set next reset to next UTC midnight).
- Increment and compare against the per-plan daily cap. Each provider result counts as 1 (a 3-provider fan-out consumes 3).
- Over cap → transaction aborts → 429; the UI shows an honest quota message.

Plan caps live in `lib/quota/plans.ts` (e.g. `free: 10/day`) so v2 billing only changes plan assignment, never enforcement.

## 8. Product surfaces (v1)

- **Landing:** pixelai's branding and hero, prompt box that routes into the dashboard through the auth gate. Router navigation (no `window.location` full reloads).
- **Dashboard/generator:** thumbnail form (title, subject, style preset, emotion preset, overlay text — ported from the template fork), provider multi-select, parallel result cards with per-provider status/timing/retry, download button. Every successful result is already in history automatically. YouTube URL import (oEmbed) and LLM title inference are **ported behind a feature flag** (`FEATURE_YT_IMPORT`) — nice-to-haves, OpenAI-key-dependent.
- **History:** grid of the user's past generations (Firestore query, newest first), filter by provider/date, re-run prompt (pre-fills the form), delete (removes Blob file + Firestore doc).

## 9. Error handling

- Server: per-request IDs for log correlation; sanitized user-facing messages; error classification (timeout, provider auth, provider rate-limit, content policy, quota).
- Client: a mounted top-level error boundary (pixelai built one and never mounted it); per-provider failure cards with individual retry; toasts via a shadcn/sonner-style queue (fixes the single-message toast limitation).

## 10. Testing

Targeted at the money paths, not coverage theater:

- Unit: provider registry (config integrity, capability flags), prompt builder (spec → prompt snapshots), quota transaction logic (Firebase emulator), API route input validation (401/400/429 paths with mocked verify).
- E2E: one Playwright smoke — sign in (emulator), submit generation (mocked provider), see result card, see it in history.

## 11. Explicitly dropped from the old repos

Firebase Hosting config + `firebase-hosting-*.yml` CI workflows, Clerk CI secrets, `stability-ai` npm SDK (raw REST kept instead), `sharp`, `react-slick`, `/api/test-ai`, static-export assumptions, NextUI/HeroUI, cogo-toast.

## 12. Alternatives considered

- **Single-provider pipeline** (pixelai's model): simpler and cheaper, but discards the side-by-side comparison UX that is the template core's main product value. Rejected.
- **Job-based generation service** (status docs + durable workflow + realtime listeners): most robust, natural fit for long jobs; overkill for 5–30s image generations in v1. Revisit for v2 alongside billing or video-scale outputs.
- **Evolving either existing repo in place:** rejected — the template fork requires an AI SDK v4→v6+ and Tailwind v3→v4 migration before feature work; pixelai carries NextUI legacy, broken deploy config, and stubbed pages.
