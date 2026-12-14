# Pawhaven: Sta. Mesa Stray Animal Reporting Prototype

Community stray animal reporting with live staff review notifications, powered by Next.js, Tailwind CSS, and Firebase Firestore.

## Features
- **Public Stray Reporting**: Submit incident details, urgency level, visible injury status, photo, and location pin or street landmark with a tracking code (`RP-XXXXXX`).
- **Bilingual Interface (`EN | FIL`)**: Instant English and Filipino language switcher for field reporters.
- **Account Profiles & Notification Bell**: Sign in with a Google account (synced across sessions) or submit with contact details to receive live status notifications in the header bell.
- **Staff Admin Console (`/admin`)**: Protected by passcode and verified Google admin account, featuring a live report dispatch queue, shelter animal records, and CSV export.

## Deploy on Vercel
1. Push this repository to GitHub and import it into Vercel.
2. Add the environment variables from `.env.example` in **Vercel -> Project Settings -> Environment Variables**:
   - `ADMIN_PASSWORD`: Strong staff console password.
   - `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY`: Optional Google Maps JS API key for interactive map pinning (falls back cleanly to address/landmark + GPS input if omitted).
   - `NEXT_PUBLIC_EMAIL`, `NEXT_PUBLIC_FACEBOOK_URL`, `NEXT_PUBLIC_HOTLINE`, `NEXT_PUBLIC_ADDRESS`: Project contact details.
3. Ensure your Vercel production domain is added to **Firebase Console -> Authentication -> Settings -> Authorized domains**.
4. Deploy. HTTPS and `Strict-Transport-Security` headers are configured automatically in `next.config.js`.
