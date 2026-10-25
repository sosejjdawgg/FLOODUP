# Aether IQ: your pocket IQ University

> **Measure** your capabilities with an adaptive IQ test. **Learn** the concepts behind every puzzle. **Grow** with targeted training.

An adaptive reasoning assessment where you **build** answers as well as pick them. It shows a live ability trajectory, records how you solve each item, generates and verifies every item on the fly, and ends with a Claude-powered conversational debrief.

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # engine tests (generators, verifiers, IRT, full simulated session)
npm run build      # static site in dist/ (deployable anywhere)
```

## What's inside

| Feature | Where |
|---|---|
| **Constructive items**: drag shapes into a canvas, twist or use the dial to rotate, pinch or tap S/M/L to scale, pick a fill; draw line overlays segment by segment; type series answers; load a figure-weights scale and release the lock to see real spring physics; quarter-turn a 3D polycube by swipe, twist or arrow keys | `src/components/items/` |
| **Eight procedural generators with verifiers**: attribute matrices, line-overlay (OR/XOR/AND/difference), number series, figure weights, mental rotation, orientation, spatial span and symbol search | `src/engine/{matrix,sequence,weights,spatial,memory,speed}.ts` |
| **Verification**: every visible-cell interpretation must predict the same hidden cell; series are fitted against 7 rule families; weight equations must have rank k−1; rotation distractors are checked as mirror images or non-congruent via canonical forms. Matrix distractors are a balanced 2×2×2 factorial, so feature frequency never gives the answer away | same |
| **Adaptive 3PL IRT** with grid EAP, domain estimates shrunk toward the overall estimate, IQ = 100 + 15θ with a 95% interval | `src/engine/{irt,bank,session}.ts` |
| **Live trajectory + domain heat**: an ability curve whose band tightens, and domain orbs that brighten or dim. No numbers until the end | `src/components/Hud.tsx` |
| **Process trace**: timestamped actions, first-action latency, revisions, steps and option dwell, feeding a decision-style persona | `src/components/useTrace.ts`, `src/engine/profile.ts` |
| **Session-unique style**: each seed gets its own palette, material (glass/clay/neon) and background pattern; the rules stay identical | `src/engine/style.ts` |
| **Explainable score**: per-domain item contributions (Fisher-information share plus up/down push), an item review with rules, answers and a trace strip | `src/components/Results.tsx` |
| **Cognitive debrief**: a local analyst (works offline) plus a Claude chat (`claude-opus-5-5`) that receives only a structured session summary. Generates targeted, verified practice items with instant feedback | `src/engine/debrief.ts`, `profile.ts` |
| **Pulse mode**: 5 items a day, streaks, and a decay-weighted long-term estimate | `src/components/Screens.tsx`, `src/engine/storage.ts` |
| **Feel**: synthesised WebAudio sounds, haptics, springy chunky UI, Pip the mascot, confetti, keyboard support (Enter, Q/E, arrows, F/J), reduced-motion support | `src/fx/feedback.ts`, `src/styles.css` |

### Claude debrief
Add an Anthropic API key in Settings. It is stored only in this browser's localStorage, and the browser calls the API directly, so use a key you're comfortable keeping on this device. For a public deployment, put the call behind a small server proxy instead. The SDK is lazy-loaded only when a debrief starts.

### Players, Pip and the Study Hall
- **Three player slots**, each with its own name, Pip colour, history, XP and study progress (`src/components/Profiles.tsx`, `src/engine/storage.ts`).
- **Pip evolves** with XP from tests, pulses, practice, lessons and word games: Egg → Pip → Glow Pip → Sage Pip → Astral Pip (big veiny brain, halo, wings). See `src/components/Avatar.tsx` and `src/engine/progress.ts`.
- **Study Hall** (bottom of the main menu): a lesson for every puzzle type, each with an explanation, a strategy, an X-ray view that colour-codes the hidden rule, and three worked examples (easy → hard) with free hints. Plus 54 vocabulary words in 8 sheets, each with four minigames (pick the meaning, true/false, fill the blank, unscramble) and a whole-sheet quiz with combo streaks (`src/content/`, `src/components/learn/`).
- Every puzzle has a **?** button explaining the format (never the answer).

### Developer menu
Tap the version number in the bottom-right corner of the home screen **5 times** to unlock it, then once to open it. It has cheats (reveal answers, debug overlay, no speed deadline, skip intro, short tests), an in-test dev bar (⚡ Solve, ✗ Fail, ⏭ Skip, ⏩ Finish), simulated results at any ability, an item playground (any kind, level or build mode), XP and evolution-stage controls, fake pulse streaks, learning-progress shortcuts, sound tests, data export and wipe. The 🛠 button reopens it from any screen; "Disable dev mode" hides it again.

## Free plan and the University Pass
Fair free allowances, counted per device so extra player slots don't multiply them (`src/engine/access.ts`):

| | Free | University Pass (£3.99 once, forever) |
|---|---|---|
| Full assessment | 1 per rolling 7 days | Unlimited |
| Quick estimate | 1 per day | Unlimited |
| Study Hall lessons | 3 per day (counted when finished) | Unlimited |
| Word games | 20 wins per day | Unlimited |
| Targeted growth set | 1 per day | Unlimited |
| Daily Pulse | 1 per day | Plus unlimited replays |

**Selling it.** Set `CHECKOUT_URL` in `src/config.ts` to your Stripe Payment Link, Gumroad, Ko-fi or itch.io page, and send each buyer an unlock code:

```bash
node scripts/make-unlock-codes.ts 50   # prints 50 codes like AIQ-YAG4J-NKZWB-4A285
```

Codes are checked offline, so this deters casual sharing but can't stop someone who edits browser storage. For real enforcement use store billing or a server. **Google Play builds must use Google Play Billing** for this unlock (Play policy forbids external payment links for digital content); itch.io and the web can use the link + code flow. The developer menu can grant or revoke the Pass, reset allowances, or use them all up for testing.

## Honest limits
- Item difficulties are **provisional design-time calibrations**, not norms from a standardisation sample. Scores are an educational estimate, not a clinical instrument such as the WAIS.
- AR camera anchoring and voice input are not implemented. Spatial items support touch, mouse, keyboard and an optional device-tilt parallax.

## Single-file HTML (itch.io)
```bash
npm run build:single   # → dist-single/index.html, everything inlined
```
Zip that `index.html` and upload it to itch.io as an HTML game ("This file will be played in the browser"). Saves use the browser's localStorage, so they persist per browser.

## Android APK
The `android/` folder is a Capacitor wrapper around the web build. With the Android SDK installed (`ANDROID_HOME` set) and JDK 21:

```bash
npm run android:apk   # → android/app/build/outputs/apk/debug/app-debug.apk
```

This produces a debug-signed APK for sideloading. A Play Store release needs your own signing key (`./gradlew assembleRelease` with a keystore configured).
