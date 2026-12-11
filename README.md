# HeroFit

A personal training app for Android and iOS. You describe your goal in your own words, and HeroFit builds a safe home-training plan from the equipment you actually own. It then coaches you through each workout and tracks your progress.

## What it does

- **Goal from plain text.** Type or dictate a goal, for example "V-shaped body, one dumbbell, 4 x 45 min". The AI, or an offline keyword parser when no AI is configured, fills in your profile. You confirm every field before a plan is built.
- **Safety screening.** Questions paraphrased from the PAR-Q+ decide between clear, caution (light work only, see a doctor) and stop (no plan until a doctor clears you). Painful areas, pregnancy, children and older adults each have their own rules.
- **Deterministic plan engine** (`src/domain/engine.ts`). The AI never picks exercises. The rules come from WHO 2020, ACSM, NSCA (youth), ACOG and published meta-analyses on volume and load, and every rule names its source in the code.
- **Workout player.** In-app looping video or GIF for each exercise, a rest timer, rep and reps-in-reserve logging, a pain flag, voice cues, a screen that stays awake, and a list of warning signs to stop.
- **Progression for a fixed load.** With a single dumbbell or bodyweight the app progresses in this order: more reps, one more set, a slower tempo, then a harder variant. A set flagged as painful switches the exercise to an easier variant. Every fifth week is a deload week.
- **Progress tracking.** Weight, waist, shoulder and chest measurements, the shoulder-to-waist (V) ratio, and workout history.
- **Coach chat** with a free LLM (Gemini or Groq). It knows your profile and plan, and its safety rules forbid diagnosis, drugs and extreme diets.

## Stack

Expo SDK 58 (React Native 0.88, New Architecture, React Compiler), Expo Router with native tabs, TypeScript, and Zustand persisted to expo-sqlite kv-store. It also uses expo-video, expo-image, expo-secure-store, expo-speech, expo-haptics and expo-keep-awake. Zod validates AI output, and Vitest tests the domain layer.

```
src/domain   pure TypeScript: catalog, safety, engine, progression, intent parser (unit-tested)
src/ai       Gemini / Groq providers, intent extraction, coach chat
src/state    persisted store, secure API keys
src/ui       theme, components, media player, plan views
src/app      screens (expo-router)
```

## Run

```bash
npm install
npm test               # domain unit tests
npx expo start         # then press "a" for an Android emulator, or scan the QR code with Expo Go
```

All native modules used are part of Expo Go, so Expo Go is enough for development.

### Android APK (local, no account)

```bash
npx expo prebuild --platform android
cd android && ./gradlew assembleRelease   # app/build/outputs/apk/release/app-release.apk
```

### iOS without a Mac

1. Push the project to a private GitHub repository.
2. Run the workflow **iOS unsigned IPA** (Actions tab, Run workflow). It builds on a free macOS runner and uploads `HeroFit-unsigned.ipa`.
3. On Windows, open Impactor (github.com/CLARATION/Impactor). Plug in the iPhone, sign in with a free secondary Apple ID, and install the .ipa.
4. Free Apple ID signing expires after 7 days. To renew it, plug the phone in and re-sign with Impactor.

## AI (free)

Open Settings and choose a provider:

- **Gemini** (aistudio.google.com/apikey). Best Vietnamese of the free options. On the free tier, Google may use what you send to improve its products.
- **Groq** (console.groq.com/keys). Groq states that it does not train on customer data. Its Vietnamese is somewhat weaker than Gemini's.

Use **Test connection** to list the models your key can use. The key is stored encrypted on the device, which is acceptable only because this is a personal app.

## Media credits

Exercise videos come from wger.de and are by Goulart, licensed CC BY-SA 4.0. Animated GIFs come from Wikimedia Commons; most are by Wensceslao (CC BY-SA 4.0), plus others credited per file. Credits are shown on each exercise and in Settings, and sources are listed in `src/domain/catalog.ts`.

## Not medical advice

HeroFit supports training. It is not a medical device and does not replace a doctor.
