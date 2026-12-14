# Pawhaven: Animal Rescue & Adoption Platform

Community stray animal reporting, live status notifications, and permanent adoption management powered by Next.js, Tailwind CSS, and Firebase Firestore.

## Features
- **Public Stray Reporting**: Submit incident details, urgency level, injury status, photo, and location pin with a tracking code (`RP-XXXXXX`).
- **Live Adoption Catalog**: Real-time Firestore catalog of rescued pets with vaccination, anti-rabies, and spay or neuter records, plus a 4-step adoption application (`AD-XXXXXX`).
- **Account Profiles & Notification Bell**: Sign in with a Google account (synced across sessions) or create a guest profile to isolate your submissions and receive real-time status notifications in the header bell.
- **Staff Admin Console (`/admin`)**: Password-protected and Google-verified admin workspace with live dispatch queue, adoption screening, shelter animals and medical care management, and one-click CSV export.

## Deploy on Vercel
1. Push this repository to GitHub and import it into Vercel.
2. Add the environment variables from `.env.example` in **Vercel -> Project Settings -> Environment Variables**:
   - `ADMIN_PASSWORD`: Strong staff console password.
   - `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY`: Optional Google Maps JS API key for interactive map pinning (falls back cleanly to address/landmark + GPS input if omitted).
   - `NEXT_PUBLIC_HOTLINE`, `NEXT_PUBLIC_EMAIL`, `NEXT_PUBLIC_ADDRESS`: Shelter contact details.
3. Ensure your Vercel production domain is added to **Firebase Console -> Authentication -> Settings -> Authorized domains**.
4. Deploy. HTTPS and `Strict-Transport-Security` headers are configured automatically in `next.config.js`.
