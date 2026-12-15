# Pawhaven: Animal Welfare, Rescue Coordination & Sanctuary Advocacy

**Pawhaven** is a personal animal welfare, rescue coordination, and sanctuary web platform built for accountable stray intake, documented veterinary milestones, and vetted permanent placement. It replaces scattered social-media posts with GPS-pinned emergency reporting, real-time cross-device case tracking, role-based operations management, and transparent regulatory compliance ahead of formal organizational establishment.

---

## Project Objectives

- Centralize stray animal sighting and emergency reporting with Google Maps GPS pinning, street auto-fill, urgency triage, and zero-PII reference codes (`RP-XXXXXX`).
- Eliminate unverified or undocumented placements through manual human screening, lifetime welfare commitments (`RA 8485 / RA 10631`), anti-rabies tracking (`RA 9482`), and permanent adoption or lifelong sanctuary care (no temporary fostering).
- Enforce role-based operational accountability across **Super Admin**, **Shelter Staff**, **Veterinarian**, **Verified Member**, and **Emergency Guest Reporter** tiers backed by Cloud Firestore security rules and immutable audit logs.
- Uphold citizen data privacy (`RA 10173`) with authenticated record access, correction, and deletion workflows and zero live public fundraising during the pre-establishment stage.

---

## Key Features

### For Citizens & Adopters
- **Fast Emergency Stray Reporting:** Submit sightings without creating an account using urgency triage (`Emergency`, `Urgent`, `Standard`), injury/hazard checks, client-compressed site photos, and current-GPS Google Maps pinning.
- **Animals in Care & Sanctuary Catalog:** Filter residents across `All Residents`, `Seeking Permanent Home`, `Recovering in Care`, and `Lifelong Sanctuary` with visible core vaccine, anti-rabies, spay/neuter, and quarantine logs.
- **Vetted Permanent Adoption Screening:** Verified Google Sign-In applicants submit household readiness details with clickable policy dialogs covering manual screening, `RA 8485 / RA 10631`, `RA 9482`, and `RA 10173`.
- **Cross-Device Case Tracking & Notification Bell:** Follow `RP-XXXXXX` and `AD-XXXXXX` codes in real time via a zero-PII tracking projection with unread counters (`9+` badge cap) and live status popups.
- **RA 10173 Privacy Rights Portal:** Verified members can submit formal data access, correction, or erasure requests and track their resolution status.

### For Operations Personnel (`/admin`)
- **Two-Factor Operations Gate:** Requires both a verified authorized Google account (`super_admin`, `staff`, or `vet`) and server-verified admin passcode bearer session.
- **Rescue Dispatch & Triage Queue:** Review GPS pins on Google Maps, filter by case status, advance incidents (`Received` -> `Verified` -> `Dispatched` -> `Rescued` -> `Case Closed`), and export CSV logs.
- **Veterinary & Compliance Registry:** Veterinarians and authorized staff maintain vaccinations, anti-rabies immunization dates, quarantine/isolation status, and bite incident notes.
- **Adoption Screening & Super Admin Governance:** Coordinators advance applications to screening, while Super Admins approve/decline placements, assign staff/vet roles, resolve RA 10173 requests, and inspect immutable audit logs.

---

## Scope & Limitations

### Covered Scope
1. **Stray Reporting & Live Tracking:** GPS-pinned intake, Google Geocoding API v4 address resolution, manual dispatch workflow, and zero-PII cross-device case lookup.
2. **Veterinary, Sanctuary & Permanent Adoption Management:** Centralized animal care stages, anti-rabies/quarantine records, manual adoption vetting, and CSV reporting.
3. **Governance, Privacy & RBAC:** Strict Firestore rules (`firestore.rules`), role separation (`super_admin`, `staff`, `vet`), append-only `audit_logs`, and `RA 10173` citizen privacy requests.

### Current Limitations
1. **No Live Monetary Processing:** Does not accept online payments, crowdfunding, or public donations while organizational and solicitation registrations are pending.
2. **No Temporary Fostering Workflow:** Placements are limited strictly to vetted permanent adoption or lifelong sanctuary care.
3. **No Automated Dispatch or Automated Adoption Approval:** All rescue reports and adoption screenings require manual human verification; platform logs support coordination and do not replace licensed veterinary diagnosis or emergency trauma clinics.

---

## Tech Stack

- **Frontend:** Next.js 14 (App Router), React 18, TypeScript, Tailwind CSS v4, Lucide Icons
- **Backend & APIs:** Next.js Route Handlers (`/api/admin/auth`, `/api/maps/config`, `/api/maps/geocode`), Node.js `crypto` (`scrypt` + HMAC-SHA256 bearer sessions)
- **Database & Auth:** Firebase Authentication (Google Sign-In) & Cloud Firestore with role-based `firestore.rules`
- **Maps & Geolocation:** Google Maps Platform (`@vis.gl/react-google-maps`, Places Autocomplete, Geocoding API v4)

---

## Project Structure

```text
pawhaven/
├── app/
│   ├── admin/
│   │   └── page.tsx               # Role-gated Operations Portal (Dispatch, Vetting, Vet Logs, Governance)
│   ├── api/
│   │   ├── admin/auth/route.ts    # Scrypt + HMAC admin passcode verification endpoint
│   │   └── maps/
│   │       ├── config/route.ts    # Runtime Google Maps browser key configuration endpoint
│   │       └── geocode/route.ts   # Server-side Google Geocoding API v4 proxy
│   ├── globals.css                # Tailwind CSS v4 theme tokens and motion keyframes
│   ├── icon.svg                   # Application favicon
│   ├── layout.tsx                 # Root layout, typography, metadata, and providers
│   ├── not-found.tsx              # Custom 404 fallback page
│   └── page.tsx                   # Public landing page entry
├── components/
│   ├── AccountModal.tsx           # Google Sign-In & role status modal
│   ├── AccountProvider.tsx        # Auth, active role, and tracked code sync context
│   ├── AdoptionCatalog.tsx        # Animals in care directory and adoption screening modal
│   ├── ErrorBoundary.tsx          # Client React error boundary
│   ├── Header.tsx                 # Sticky navigation bar and Operations shortcut
│   ├── HomeView.tsx               # Hero, What Is Pawhaven, How It Works, sections, and footer
│   ├── MapPicker.tsx              # Interactive Google Map, Places autocomplete, and GPS capture
│   ├── MapsQuotaBanner.tsx        # Quota exhaustion fallback notice banner
│   ├── NotificationBell.tsx       # Real-time case notification dropdown and status popups
│   ├── PoliciesHub.tsx            # Pre-establishment compliance pillars & RA 10173 request portal
│   ├── PolicyModal.tsx            # Interactive modal for clickable consent agreements
│   ├── ReportForm.tsx             # Stray sighting & emergency fast-track reporting form
│   └── TrackingLookup.tsx         # Zero-PII RP-XXXXXX / AD-XXXXXX status timeline lookup
├── lib/
│   ├── firebase.ts                # Firebase app, Auth, Firestore, and Super Admin bootstrap config
│   ├── firestoreErrors.ts         # Structured Firestore permission/operation error handler
│   ├── types.ts                   # Shared TypeScript interfaces and starter resident records
│   └── utils.ts                   # Validation, image resizing, status metadata, and site config
├── public/
│   └── images/                    # Static resident and community photography
├── .env.example                   # Environment variable template
├── eslint.config.mjs              # Firebase security rules ESLint configuration
├── firebase-applet-config.json    # Firebase project and Firestore database configuration
├── firebase-blueprint.json        # Firestore collection schema blueprint
├── firestore.rules                # Production role-based Cloud Firestore security rules
├── next.config.js                 # Next.js standalone build and security headers configuration
├── package.json                   # Dependencies and npm scripts
├── security_spec.md               # Security invariants and adversarial rules checklist
└── tsconfig.json                  # TypeScript configuration
```

---

## Local Setup & Execution

### Prerequisites
- **Node.js `20+` or `22+`**
- **npm**

### 1. Install Dependencies
```bash
npm install
```

### 2. Configure Environment Variables
Copy `.env.example` to `.env` and fill in your credentials as needed:
```bash
cp .env.example .env
```

Available variables in `.env.example`:
- `ADMIN_PASSWORD`: Operations Portal passcode (if omitted, first-run password setup is offered at `/admin`)
- `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY`: Google Maps Platform API key for map pinning, Places autocomplete, and geocoding (falls back cleanly to device GPS and manual address input if omitted)
- `NEXT_PUBLIC_EMAIL`: Public coordination desk email address
- `NEXT_PUBLIC_HOTLINE`: Optional coordination hotline number
- `NEXT_PUBLIC_FACEBOOK_URL`: Optional official community page URL

### 3. Run Locally
```bash
npm run dev
```
Open `http://localhost:3000` in your browser.

### 4. Type-Check, Rules Lint & Production Build
```bash
npm run lint
npx eslint firestore.rules
npm run build
npm start
```
