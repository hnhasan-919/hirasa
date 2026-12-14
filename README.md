# Hirasa · حراسة

**Keeping our masjid a place of safety.**

Hirasa (Arabic for "guarding, keeping watch") is a calm, multilingual app that helps mosques coordinate volunteer security, respond to emergencies, and train volunteers.

> Hirasa helps you call 911 faster. It does not replace calling 911.

## What's in this repo

| Folder | What it is | Where it runs |
|---|---|---|
| `apps/mobile` | The phone app (Expo / React Native, Expo Router) | Expo Go for demos; EAS Build for iOS/Android |
| `apps/web` | Backend API + admin web dashboard (Next.js) | Vercel |
| `packages/shared` | Theme colors, translations (13 languages, RTL), data types, the "Help now" rules | Used by both apps |

**Live web app:** https://hirasa.vercel.app (deploys automatically from `main`)

## Run it on your computer

You need Node.js and pnpm (`brew install pnpm`).

```bash
pnpm install
pnpm mobile        # starts Expo — scan the QR code with Expo Go on your phone
pnpm web           # starts the web app at http://localhost:3000
pnpm test          # all tests
pnpm typecheck
```

Practice mode is **on** by default: nothing dials 911 or alerts anyone outside the mosque until an admin turns it off in Settings.

## Safety rules the code enforces

- "Help now" opens the phone's **own dialer** with `tel:911`. The app never places calls itself.
- In practice mode, nothing dials and no one outside the mosque is contacted. See `packages/shared/src/emergency.test.ts` and `apps/mobile/src/__tests__/`.
- Hirasa never invents phone numbers. Demo data is fictional and uses 555-01xx numbers.
- Reports describe behavior, vehicles and events, never what someone looks like.

## Translations

English is the source. Arabic is translated but **needs review by a native speaker** before real use. The other 11 languages (Urdu, Bengali, Somali, Persian, Turkish, Bosnian, French, Spanish, Indonesian, Swahili, Pashto) fall back to English for now. Strings live in `packages/shared/src/i18n/locales/`.

## Database choice

We plan to use **Neon Postgres** (Phase 2). It's available from the Vercel Marketplace, so connecting it sets `DATABASE_URL` in Vercel automatically. It has a free tier, and its serverless driver works well with Vercel Functions.

## Setup steps you do by hand

These touch your accounts, so they're done by you (or with your OK):

1. **Vercel: done.** The `hirasa` project is linked to this repo with Root Directory `apps/web`, and every push to `main` deploys to https://hirasa.vercel.app.
2. **Expo account: done.** The project is registered as `@hnhasan.919/hirasa` (https://expo.dev/accounts/hnhasan.919/projects/hirasa). To open the app in Expo Go, sign in to the same Expo account on your phone and on your Mac (`pnpm exec expo login`).
3. **Expo ↔ GitHub:** in expo.dev → Project → GitHub, install the Expo GitHub App and link the repo. Set the **base directory** to `apps/mobile`. Run one build from your computer first (`npx eas-cli@latest build --profile preview --platform android`).
4. **Apple (later):** installing on other people's iPhones or publishing to the App Store needs an Apple Developer Program membership ($99/year). Android test builds and Expo Go don't.

## Build phases

- **Phase 1 (done):** theme, translations with RTL, role-based tabs, the "Help now" flow with practice mode
- **Phase 2 (done):** admin onboarding with team codes, offline contacts directory, volunteer Today and Report tabs, incident log synced through the web API. Team sharing turns on once `DATABASE_URL` (Neon) is set in Vercel; until then, everything is saved on the phone.
  - **Incident write-ups:** after Help now, whoever is holding the phone can note what happened and where. The admin opens any record to add who was involved, what the team did, police (and report number), injuries, damage and follow-up, then taps **Email PDF report**: the phone makes the PDF and the server emails it to the admin email saved at setup (never to any other address). Needs `BREVO_API_KEY` + `EMAIL_FROM` (or `RESEND_API_KEY`) in Vercel. Practice records are never emailed.
- **Phase 3 (built):** a week of services from AlAdhan prayer times and the Hijri calendar (the five prayers, Jumu'ah, and in Ramadan iftar, Tarawih, Laylat al-Qadr and Eid, plus custom events). Risk sets the posts needed (low 1, medium 2, high 4). Volunteers claim posts once they finish 3 required lessons (each with a quiz); admins assign posts, set risk, and track roles and certifications (CPR, Stop the Bleed, first aid) with expiry dates. Reminders go out 2 hours before a shift as local notifications on the phone. Not yet built: floor plan photo with pins (needs file storage), the optional lessons, and texted sign-in codes.
- **Masjid setup (built):** four steps: details; prayer times read from the masjid's website (or, with no website, worked out from the phone's location); nearby emergency contacts (police, hospital, CAIR, fire, FBI) suggested with Exa web search, confirmed by the admin, filled in, then confirmed again; and the volunteer invite. Web search needs `EXA_API_KEY` in Vercel; without it, admins enter these by hand.
- **Phase 4 (built, admin only):** a readiness score out of 100 on the admin's Home with the next step to take; a 25-question security self-assessment organized around the topics in CISA's guidance for houses of worship (Hirasa's own checklist, not CISA's official one), saved on the admin's phone; a starting draft for a FEMA Nonprofit Security Grant Program application, built only from what the admin entered, with [Fill in: …] for anything unknown (never guessed facts or costs); and teach mode, where the admin leads a lesson in person and marks who attended so it counts for them.
- **Set aside for now:** the masjid-goer role (congregant alerts and "I'm safe"). Hirasa is for volunteers and the admin.
