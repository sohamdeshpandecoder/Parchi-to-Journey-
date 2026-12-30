<div align="center">

# Parchi-to-Journey

### *"Speak or upload. Plan your journey. Travel safer."*

**An AI-powered, inclusive urban mobility and passenger safety web application built for Chhatrapati Sambhajinagar (formerly Aurangabad), Maharashtra.**

[![React 19](https://img.shields.io/badge/React-19.0.1-61DAFB?logo=react&logoColor=white)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-7.0.2-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Vite 8](https://img.shields.io/badge/Vite-8.3.0-646CFF?logo=vite&logoColor=white)](https://vite.dev/)
[![Tailwind CSS v4](https://img.shields.io/badge/Tailwind_CSS-4.3.3-06B6D4?logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Express 4](https://img.shields.io/badge/Express-4.21.2-000000?logo=express&logoColor=white)](https://expressjs.com/)
[![Google Gemini](https://img.shields.io/badge/Google_GenAI_SDK-2.4.0-4285F4?logo=google&logoColor=white)](https://ai.google.dev/)
[![Leaflet](https://img.shields.io/badge/Leaflet-1.9.4-199900?logo=leaflet&logoColor=white)](https://leafletjs.com/)
[![PDF.js](https://img.shields.io/badge/PDF.js-6.5.438-EC1C24?logo=adobeacrobatreader&logoColor=white)](https://mozilla.github.io/pdf.js/)

[Features](#key-features) • [How It Works](#how-the-platform-works) • [Architecture](#system-architecture) • [API Docs](#api-documentation) • [Setup](#installation-instructions) • [Limitations](#limitations-and-current-implementation-status)

</div>

---

> **GitHub Repository Description**  
> AI-powered inclusive urban transit planner for Chhatrapati Sambhajinagar with multilingual voice assistance (EN/HI/MR), exam/hospital slip extraction via Gemini, multimodal routing, Marathi conductor cards, emergency SOS tools, and a priority-based demo ride scheduler.

> **Suggested GitHub Topics**  
> `urban-mobility` `accessibility` `womens-safety` `google-gemini` `react` `typescript` `vite` `express` `leaflet` `openstreetmap` `osrm` `multilingual` `voice-assistant` `pdf-extraction` `chhatrapati-sambhajinagar` `hackathon`

> **Built With Google AI Studio Build Mode**  
> This application was developed using Google AI Studio Build mode with server-side Gemini API integration via `@google/genai`.

---

## Table of Contents

1. [Introduction](#introduction)
2. [Problem Statement](#problem-statement)
3. [Our Solution](#our-solution)
4. [Why Parchi-to-Journey?](#why-parchi-to-journey)
5. [Key Features](#key-features)
6. [Detailed Feature Explanations](#detailed-feature-explanations)
7. [How the Platform Works](#how-the-platform-works)
8. [AI Voice Assistant Workflow](#ai-voice-assistant-workflow)
9. [AI Document Extraction Workflow](#ai-document-extraction-workflow)
10. [Passenger Safety and Women's Safety](#passenger-safety-and-womens-safety)
11. [Intelligent Journey Planning](#intelligent-journey-planning)
12. [Inclusive Mobility](#inclusive-mobility)
13. [Centralized Priority Scheduling](#centralized-priority-scheduling)
14. [Technology Stack](#technology-stack)
15. [System Architecture](#system-architecture)
16. [Application Workflow Diagrams](#application-workflow-diagrams)
17. [Project Folder Structure](#project-folder-structure)
18. [Installation Instructions](#installation-instructions)
19. [Environment Variable Configuration](#environment-variable-configuration)
20. [Running Locally & Google AI Studio Deployment](#running-locally--google-ai-studio-deployment)
21. [API Documentation](#api-documentation)
22. [Testing Instructions](#testing-instructions)
23. [Screenshots and Demo](#screenshots-and-demo)
24. [Limitations and Current Implementation Status](#limitations-and-current-implementation-status)
25. [Future Scope](#future-scope)
26. [Contributing Guidelines](#contributing-guidelines)
27. [License](#license)

---

## Introduction

**Parchi-to-Journey** (*"parchi"* means a printed slip or ticket in Hindi/Marathi) is an AI-powered, inclusive urban mobility and passenger safety web application tailored for **Chhatrapati Sambhajinagar (formerly Aurangabad), Maharashtra**.

It bridges the gap between everyday travel documents — like exam hall tickets and hospital appointment slips — or natural spoken requests in **English, Hindi, and Marathi**, and clear, step-by-step multimodal journey plans. The platform places strong emphasis on **women's safety**, **accessibility for elderly passengers and persons with disabilities**, **punctuality for time-critical appointments**, and **transparent emergency preparedness**.

> **Honesty & Demo Data Notice**  
> Because Chhatrapati Sambhajinagar Smart City Bus (ASCDCL) does not publish a public GTFS feed or live bus GPS API, bus stops, schedules, fares, and stop accessibility flags come from an explicitly labeled illustrative dataset (`src/data/routes.json`). Cab/auto driver profiles, ratings, reviews, and category verification approvals are **simulated demo data**. Gemini document extraction, Gemini voice conversation, OpenStreetMap Nominatim geocoding, OSRM street routing, Web Speech API voice capture/playback, and browser GPS (`navigator.geolocation`) for SOS are real integrations.

---

## Problem Statement

Commuters in tier-2 Indian cities like Chhatrapati Sambhajinagar face several compounding challenges when traveling for important appointments:

- **Manual data entry friction:** Students and patients often struggle to read dense English exam hall tickets or hospital appointment slips and translate them into actionable departure times and landmarks.
- **Language barriers:** First-time riders and elderly commuters may prefer speaking in **Marathi or Hindi**, or need a clear way to communicate their destination and stop to a local bus conductor.
- **Missing accessibility context:** Standard maps rarely help passengers filter for step-free boarding, low-floor buses, minimal walking, extra boarding time, or wheelchair-compatible vehicles.
- **Safety uncertainty, especially at night:** Women and solo commuters traveling after dusk need well-lit stop considerations, female-driver preference options (where available), quick access to helplines, and one-tap location sharing with trusted contacts.
- **Anxiety around reporting times:** Generic route planners show duration from "now" rather than working backward from a strict reporting time with a safety buffer and a backup option in case a bus is missed.
- **Lack of priority-aware ride allocation:** Standard ride queues treat urgent accessibility or elderly mobility needs identically to standard trips.

---

## Our Solution

Parchi-to-Journey combines **Google Gemini AI** (for document reading and natural multi-turn multilingual voice interaction) with a **deterministic TypeScript planning engine**, **real OpenStreetMap/OSRM mapping**, **browser-native emergency tools**, and a **verification-gated priority scheduling queue**:

1. **Upload a slip (*parchi*) or speak naturally** in English, Hindi, or Marathi.
2. **Review and confirm** the AI-extracted venue, full address, date, reporting time, and accessibility preferences before any route is planned.
3. **Receive a deterministic multimodal journey plan** covering city bus, walking, walking + bus (direct and 1-transfer), auto-rickshaw, and cab — with main and backup departure options, leave-home breakdowns, and a 20-minute early buffer.
4. **Communicate effortlessly** using the bilingual **Marathi Conductor Card** with copyable and speakable instructions.
5. **Travel more safely** with **Night Travel Mode** (19:00–06:00 IST), emergency contact management, confirmation-gated **SOS live GPS sharing**, and Indian emergency helplines (`112`, `108`, `100`, `1091`, `181`, `1098`).
6. **Request accessibility- and safety-aware demo rides** through a centralized **priority scheduling queue** with simulated passenger verification and automatic exclusion of low-rated (`< 3.5★`) demo providers.

---

## Why Parchi-to-Journey?

| Capability | Typical Map App | Typical Ride-Hailing App | Parchi-to-Journey |
| :--- | :---: | :---: | :---: |
| Exam hall ticket / hospital slip upload (`JPG`, `PNG`, `WEBP`, `PDF`) | ❌ | ❌ | ✅ Gemini multimodal extraction + editable review |
| Multilingual voice-to-journey (`EN` / `HI` / `MR`) | Partial | ❌ | ✅ Multi-turn Gemini chat + offline rule fallback |
| Works backward from reporting time (20-min buffer + backup) | Partial | ❌ | ✅ Deterministic leave-home & backup calculator |
| Bilingual Marathi Conductor Card (display + copy + audio) | ❌ | ❌ | ✅ Built-in card (`MarathiConductorCard`) |
| Step-free / low-floor / less-walking filtering (`true`/`false`/`null`) | Limited | Limited | ✅ Honest verification labels + strict filtering |
| Night Travel Mode (`19:00–06:00 IST`) & last return bus alert | ❌ | ❌ | ✅ Auto-activates on evening/night legs |
| Emergency SOS with confirmation + real GPS + multi-channel share | Partial | Partial | ✅ WhatsApp, SMS, Web Share API & `tel:112` |
| Verification-gated priority ride queue (demo prototype) | ❌ | ❌ | ✅ Tiers 1–4 with FIFO & strict WAV matching |

---

## Key Features

### 1. AI Voice-to-Text Assistant
- Multilingual speech input and spoken output in **English (`en-IN`)**, **Hindi (`hi-IN`)**, and **Marathi (`mr-IN`)**.
- Natural multi-turn conversation powered by Gemini (`POST /api/voice-chat`) that remembers context across turns (up to 12 recent messages) and knows the user's active planned journey.
- Extracts origin, destination, arrival time, arrival date (resolving relative expressions like *"tomorrow"* in IST), travel mode preference, and accessibility flags across turns.
- Requires explicit user confirmation on an editable card before planning, and explicit on-screen confirmation before sensitive actions (`ask_sos_confirm`, `ask_demo_ride`).
- Includes a **Hands-free conversation** toggle that stops mic capture before TTS playback (avoiding self-capture) and resumes listening after a `350 ms` settle delay.
- Falls back cleanly to a local deterministic parser (`src/lib/voiceAssistant.ts`) when Gemini is unavailable, with honest **`Gemini AI`** vs. **`Offline Fallback`** labeling.

### 2. AI Document-to-Journey (*Parchi* Reader)
- Supports **`JPG`**, **`JPEG`**, **`PNG`**, **`WEBP`**, and **`PDF`** (up to **10 MB**, up to **5 selected pages** per PDF).
- Client-side PDF inspection via `pdfjs-dist` with page thumbnails, embedded text detection, and hybrid rendering for scanned PDFs; server-side fallback via `pdfjs-dist/legacy/build/pdf.mjs` or direct Gemini PDF vision.
- Extracts **`name`** (optional), **`exam_or_hospital_name`** (optional), **`type`** (`exam` / `hospital` / `other`), **`venue`**, **full `address`**, calendar-validated **`date`** (`YYYY-MM-DD`), and **`reporting_time`** (24-hour `HH:MM`, preferring earlier reporting/gate-entry time).
- Strict privacy filtering: prompts instruct Gemini to **ignore** roll numbers, Aadhaar/PAN/ID numbers, phone numbers, emails, diagnoses, symptoms, and prescriptions.
- Never invents missing fields (`null` is returned for unreadable values) and always routes extracted data to an editable confirmation form before planning.

### 3. Passenger Safety & Women's Safety
- **Women's safety emphasis:** Female-driver preference option on demo rides (preferred when available — **not guaranteed**), privacy-safe queue labels (gender and disability identity are never shown publicly in the queue), and Night Travel Mode prioritization.
- **Emergency Contact Management:** Add, edit, delete, and select exactly which contacts receive SOS alerts; supports the browser **Contact Picker API** (`navigator.contacts.select`) when available; saved strictly in `localStorage`.
- **Confirmation-Gated SOS Modal:** Prevents accidental activation. Requests real GPS coordinates via `navigator.geolocation`, constructs a Google Maps link with actual coordinates, includes an IST timestamp, destination, and optional custom note, and handles `idle` / `loading` / `success` / `denied` / `error` + retry states (allows sending without GPS if unavailable).
- **Multi-Channel Alert Sharing:** Opens **WhatsApp** (`wa.me`), **SMS** (`sms:`), native **Web Share API** (`navigator.share`), and direct **`tel:112`** emergency calling. Never claims a message was delivered unless confirmed by the user's app.
- **Quick Indian Helplines:** One-tap `tel:` links for `112` (National Emergency), `108` (Ambulance), `100` (Police), `1091` (Women Helpline), `181` (Women Safety Support), and `1098` (Student/Child Helpline).
- **Night Travel Mode (`19:00–06:00 IST`):** Automatically activates when an outbound or return leg falls between 19:00 and 06:00 (or can be toggled manually), highlighting well-lit stops, last return bus availability, safety checklist tips, and WhatsApp trip-summary sharing.

### 4. Intelligent Multimodal Mobility
- Compares **City Bus**, **Walking**, **Walking + Bus** (direct & 1-transfer hub connections), **Auto-Rickshaw**, and **Cab/Taxi**.
- Five ranking modes: **`best`**, **`fastest`**, **`cheapest`**, **`least_walking`**, and **`most_accessible`**.
- **Smart Arrival Planner** (`src/lib/smartArrival.ts`): Works backward from reporting time using a default **20-minute early buffer** (configurable 0–90 min) and a **5-minute boarding buffer**, producing statuses `ON_TIME`, `TIGHT`, `AT_RISK`, `WILL_BE_LATE`, or `INSUFFICIENT_DATA`.
- **Main & Backup Journey Planning:** Computes a main option, a backup option, outbound/return options, and a **"Missed My Bus"** recalculator that advances to the next qualifying scheduled departure.
- **Interactive Maps:** Powered by **Leaflet** + **OpenStreetMap** tiles with route polylines from **OSRM** (`/api/route`, Haversine fallback when offline), live address search via **Nominatim** (`/api/geocode`), reverse geocoding (`/api/reverse-geocode`), and optional user GPS marker.

### 5. Inclusive Mobility
- Accessibility toggles across the planner:
  - **Wheelchair / step-free access** (excludes routes explicitly marked `low_floor: false`; honestly labels `low_floor: null` as unverified)
  - **Low-floor bus preferred**
  - **Elderly pace**
  - **Less walking**
  - **Minimize transfers**
  - **Priority seating**
  - **Well-lit stops only**
- Demo ride assistance options: **wheelchair-accessible vehicle**, **female driver preference**, **less walking (doorstep pickup)**, **boarding assistance**, **extra boarding time**, and **luggage assistance**.
- **Marathi Conductor Card:** Large, high-contrast bilingual card showing boarding stop, destination stop, route code, fare, transfer note, and accessibility lines in Marathi + English, with one-tap **Copy** (with `execCommand` fallback) and audio readout.

### 6. Centralized Priority Ride Scheduling *(Simulated Demo)*
- **16 fictional demo providers** (8 cabs and 8 autos; 6 rated `≥ 3.5★` and 2 rated `< 3.5★` per mode).
- Average ratings are dynamically computed from simulated review arrays; providers below **`3.5★`** are **automatically excluded** from normal recommendations and scheduling.
- **Verification-gated 4-tier priority queue** (`src/lib/demoRide.ts`):
  - **Tier 1:** Verified persons with disabilities / accessibility needs (`HIGH PRIORITY`, score `390`–`433`)
  - **Tier 2:** Verified elderly passengers aged `60+` (`HIGH PRIORITY` `300+` with mobility/boarding needs, `MEDIUM PRIORITY` `280` otherwise)
  - **Tier 3:** Verified women passengers (`MEDIUM PRIORITY`, score `200` / `210` with driver preference)
  - **Tier 4:** General, `NOT VERIFIED`, `PENDING`, or `REJECTED` passengers (`NORMAL PRIORITY`, score `100`)
- Strict **FIFO tie-breaking** (`createdAtMs`, then monotonic `requestSeq`) within the same priority tier.
- **Strict wheelchair compatibility:** Wheelchair requests are only assigned to WAV-capable vehicles — otherwise they remain `WAITING FOR VEHICLE` with an explicit explanation and estimated wait.
- **Automatic queue reprocessing & cancellation:** Every state change or cancellation immediately releases the assigned demo vehicle back to the pool and recalculates queue positions and assignments.

---

## Detailed Feature Explanations

### Navigation Tabs
The app provides six views across desktop header and mobile bottom navigation:
- **`home` (Landing Page):** Overview, quick entry points, and hero visual.
- **`explore` (Map Planner):** Multimodal planner with Origin/Destination search (local 16-place directory + Nominatim), GPS current location, trip presets (`standard`, `budget`, `exam`, `accessible`), ranking toggles, interactive Leaflet map, Smart Arrival Card, and Saved Journeys.
- **`plan` (Slip Upload):** Upload exam hall ticket / hospital slip (`JPG`/`JPEG`/`PNG`/`WEBP`/`PDF`) or load one of 3 sample demo slips, then verify/edit extracted details and accessibility options.
- **`journey` (Journey View):** Full deterministic bus journey plan (main, backup, return, last return bus), leave-home timeline breakdown, Night Travel panel, and Demo Ride booking & priority queue (`DemoRideSection` + `PassengerVerificationPanel`).
- **`marathi` (Marathi Card):** High-contrast bilingual card ready to show or read aloud to a bus conductor.
- **`safety` (Safety):** Night Travel Mode toggle, trusted emergency contacts CRUD + Contact Picker, confirmation-gated SOS modal with live GPS, and Indian emergency helplines.

A floating **Voice Assistant Drawer** (`VoiceAssistantDrawer`) is accessible across views for hands-free or typed EN/HI/MR interaction.

### Fare Estimation Rules (Indicative Estimates)
| Mode | Formula / Source | Night Surcharge (`22:00–05:00`) |
| :--- | :--- | :--- |
| **City Bus** | Fixed `fareRs` from `src/data/routes.json` (`DEMO DATA`) | None listed |
| **Auto-Rickshaw (Route Planner)** | `₹25` base (first 1.5 km) + `₹17/km` (`ESTIMATE`) | `+25%` |
| **Cab/Taxi (Route Planner)** | `₹50` base (first 1.5 km) + `₹22/km` (`ESTIMATE`) | `+25%` |
| **Demo Cab / Auto Providers** | Provider-specific `baseFareRs + max(0.8, distanceKm) * perKmFareRs` (`SIMULATED DEMO DATA`) | N/A |

### Walking & Speed Assumptions
- Walking pace: `72 m/min` (~4.3 km/h accessible urban walk pace)
- Auto fallback speed (when OSRM is unavailable): `22 km/h`
- Taxi fallback speed (when OSRM is unavailable): `26 km/h`
- Maximum walk to/from nearest bus stop: `3,000 m` (beyond 3 km, the planner honestly reports bus unavailability)

---

## How the Platform Works

1. **Input:** Users choose one of three entry paths — **upload a slip**, **speak/type to the multilingual voice assistant**, or **search origin/destination directly on the Map Planner**.
2. **Extraction & Grounding:**
   - Slips are validated (MIME type + magic bytes + 10 MB limit), optionally parsed with PDF.js, and sent to `POST /api/extract-slip` using Gemini with a strict JSON schema.
   - Voice turns are captured via the Web Speech API (with explicit `getUserMedia({ audio: true })` permission handling) and sent to `POST /api/voice-chat` with recent conversation history, active journey context, and the city place directory (`src/data/places.json`).
3. **Human-in-the-Loop Confirmation:** Extracted slip fields and voice-parsed journey slots are placed into an editable confirmation UI. Nothing is planned or triggered automatically without user confirmation.
4. **Deterministic Planning & Mapping:** Confirmed inputs feed directly into the real planning engines (`src/lib/planner.ts`, `src/lib/multimodal.ts`, `src/lib/smartArrival.ts`) paired with OSRM street geometry (`/api/route`) and Leaflet map rendering.
5. **Action & Safety:** Users can review the Marathi Conductor Card, save trips locally, share trip summaries, activate Night Travel Mode, open the SOS modal with fresh GPS, or place a simulated ride request through the priority queue.
6. **Client-Side Persistence:** All user preferences, saved journeys, emergency contacts, verification state, and demo bookings stay strictly in the browser's `localStorage`:
   - `ptj_lang`, `ptj_night_mode`, `ptj_prefs`, `ptj_start_stop`
   - `ptj_saved_journeys`, `ptj_emergency_contacts` (with legacy migration from `ptj_trusted_contact`)
   - `ptj_passenger_verification`, `ptj_demo_bookings`

---

## AI Voice Assistant Workflow

The voice engine (`src/hooks/useSpeechEngine.ts` + `src/components/VoiceAssistantDrawer.tsx`) handles microphone permissions, speech capture, multi-turn AI reasoning, and TTS playback without self-capture:

1. Clicking the mic button explicitly checks secure context (`HTTPS` or `localhost`), verifies `SpeechRecognition`/`webkitSpeechRecognition` support separately from permission, and calls `navigator.mediaDevices.getUserMedia({ audio: true })` inside the click handler.
2. Live permission states (`prompt`, `granted`, `denied`, `unsupported`, `insecure`) display clear instructions and a **Retry** button on errors.
3. Microphone tracks are stopped immediately once listening ends.
4. Transcripts (or typed fallback messages) are sent to **`POST /api/voice-chat`** with up to 12 recent conversation turns, the active journey summary, today's IST date, and preferred language.
5. Gemini returns a strict JSON object with a **plain-text TTS reply** (markdown stripped), extracted slots, `suggestedAction`, and `readyToPlan`.
6. Slots merge across turns (e.g., *"I have an exam tomorrow at 10 AM"* followed by *"At Government Medical College"* preserves tomorrow's date and `10:00`).
7. Before calling `speechSynthesis.speak()`, the engine **aborts active recognition and stops mic tracks** so the assistant never hears itself. When hands-free mode is enabled, listening resumes after a `350 ms` settle delay upon natural TTS completion.
8. Sensitive actions (`ask_sos_confirm`, `ask_demo_ride`) never execute silently — they prompt the user for explicit on-screen confirmation.
9. If `/api/voice-chat` is unavailable (missing key, `429`, or timeout after `18s`), the UI transparently falls back to local rule matching (`src/lib/voiceAssistant.ts`) and labels the bubble **`Offline Fallback`**.

---

## AI Document Extraction Workflow

1. User uploads a `JPG`, `JPEG`, `PNG`, `WEBP`, or `PDF` file (max 10 MB) in `SlipUploadPanel.tsx` (or picks one of 3 sample demo slips).
2. `src/lib/documentProcessor.ts` verifies both MIME type/extension and file **magic bytes** (`JPEG`, `PNG`, `WEBP`, `%PDF-`).
3. For PDFs, `pdfjs-dist` renders page thumbnails so the user can select up to **5 pages**. Pages with `>= 35` embedded characters contribute text; sparse/scanned pages are rendered as images for hybrid vision extraction.
4. The payload is sent to **`POST /api/extract-slip`** with a **25-second timeout** (`AbortSignal.timeout(25000)`).
5. The server re-validates magic bytes, handles direct raw PDFs using `pdfjs-dist/legacy/build/pdf.mjs` (or passes scanned PDFs as `type: 'document'` to Gemini), and wraps all extracted text inside `<untrusted_document_text>` tags to mitigate prompt injection.
6. Gemini extracts strict JSON via `EXTRACTION_SCHEMA` with **zero permanent server storage** (`storedPermanently: false`). Dates are calendar round-trip validated (`normalizeDateOrNull`) and times are normalized to 24-hour `HH:MM`.
7. The server returns both strict null-safe `data` and form-ready `extracted` objects, plus `meta` (`extractionMethod`, `processedPages`, `storedPermanently`, `modelUsed`).
8. The user reviews and edits the extracted details inside `TripDetailsForm.tsx` before running the deterministic planner.

---

## Passenger Safety and Women's Safety

- **Important Accuracy Disclosure:**
  - Selecting a **female driver preference** prioritizes compatible female demo drivers when available, **but does NOT guarantee a female driver**. If none is available, the scheduler notes this clearly and assigns the highest-rated compatible demo vehicle.
  - **Emergency SOS does NOT automatically dispatch police, ambulance, or emergency services.** After explicit confirmation in the SOS modal, it prepares a message and provides one-tap links for WhatsApp, SMS, Web Share API, and `tel:112` calling so the user remains in full control.
- **Privacy Protection in Queue:** Public queue entries use `priorityReasonPublic` and `getPublicAssistanceLabel()` so passenger gender and disability identities are never displayed publicly in the scheduling table.
- **Real GPS Only:** The SOS modal calls `navigator.geolocation.getCurrentPosition()` and never fabricates coordinates. If GPS is denied, times out, or is unsupported, users can retry or proceed without a location link.
- **No False Delivery Claims:** Because `wa.me` and `sms:` links hand off to external apps, the UI explicitly avoids claiming a message was delivered unless confirmed by the user.

---

## Intelligent Journey Planning

Two deterministic engines power route calculation:
- **`src/lib/planner.ts`** (Slip-to-Journey): Matches slip venues to `DEMO_VENUE_MAPPINGS`, filters `routes.json` by date/IST time and accessibility flags, excludes already-passed departures for today in `Asia/Kolkata`, computes leave-home breakdowns (`departure - walkToStart - 5 min`), selects main (2nd-latest qualifying) and backup (latest qualifying) departures, calculates return options and last return bus, generates the Marathi Conductor Card, and builds the Night Travel Advisory.
- **`src/lib/multimodal.ts`** (Map Planner): Evaluates bus, walking, walking + bus (direct and 1-transfer hubs), auto, and cab across user-selected origin/destination points, fetches street polylines from `/api/route` (OSRM) with Haversine fallback, applies the selected ranking mode (`best`, `fastest`, `cheapest`, `least_walking`, `most_accessible`), and supports next-departure recalculation for missed buses.
- **`src/lib/smartArrival.ts`**: Computes backward timelines from the required reporting time with a configurable early buffer (default `20 min`) and `5 min` boarding wait, surfacing explicit `liveTrafficConnected: false` and `liveBusTrackingConnected: false` flags.

---

## Inclusive Mobility

- **Honest Accessibility Data:** Bus routes carry tri-state `low_floor: true | false | null`. When a user enables step-free / cannot-climb-steps filtering, `false` routes are excluded while `null` routes are retained and explicitly labeled *"Accessibility not verified"*.
- **Elderly Support:** Demo elderly verification automatically calculates age from date of birth with calendar round-trip validation and rejects future dates; eligibility threshold is **`60` years**.
- **Disability Support:** Supports attaching a supporting document (metadata name/size **only** — raw medical files are never uploaded or saved) for `PENDING` status, or explicit `SIMULATED DEMO VERIFICATION`.
- **Language & Readability:** Supports English, Marathi, and Hindi voice interaction, `Noto Sans Devanagari` + `Plus Jakarta Sans` + `JetBrains Mono` typography, and high-contrast Night Travel Mode.

---

## Centralized Priority Scheduling

Implemented in `src/lib/demoRide.ts`, `src/components/DemoRideSection.tsx`, `src/components/PassengerVerificationPanel.tsx`, and `src/data/demoRideProviders.ts`.

| Tier | Verified Category | Priority Level | Base / Score Range | Scheduling Rule |
| :---: | :--- | :---: | :---: | :--- |
| **1** | Persons with disabilities *(Verified)* | `HIGH PRIORITY` | `390` – `433` | Processed first; wheelchair requests **strictly** require WAV-capable vehicles |
| **2** | Elderly passengers aged `60+` *(Verified)* | `HIGH` / `MEDIUM` | `280` or `300+` | Processed after Tier 1; boosts boarding assistance & extra boarding time |
| **3** | Women passengers *(Verified)* | `MEDIUM PRIORITY` | `200` / `210` | Processed after Tier 2; prefers female demo drivers when available |
| **4** | General / Unverified / Pending / Rejected | `NORMAL PRIORITY` | `100` | Processed last; standard FIFO queue |

**Key Scheduler Guarantees:**
- Every queue pass **re-validates** `verification` state before calculating tier and score, preventing priority bypass via tampered `localStorage` values.
- **FIFO tie-breaking** orders equal-tier requests by `createdAtMs`, then monotonic `requestSeq`.
- **Fleet quality filter:** Computed average rating `< 3.5★` automatically excludes a provider from recommendations and assignment (`2` cabs and `2` autos are intentionally rated `< 3.5★` to demonstrate this filter).
- **Resource conservation:** Non-wheelchair requests receive a `-30` score penalty on WAV vehicles so accessible vans remain reserved for wheelchair riders when possible; similarly, non-women/non-preference requests receive a `-15` score penalty on female-driver vehicles.
- **Instant reclamation:** Cancelling any booking returns its vehicle to the available pool and re-runs `processDemoRideQueue()`.
- **Duplicate click guard:** Prevents accidental duplicate ride submissions within `2.5s`.

---

## Technology Stack

Only technologies actually present in `package.json` and the source code:

| Layer | Technology | Version | Purpose |
| :--- | :--- | :--- | :--- |
| **UI Framework** | React & React DOM | `^19.0.1` | Modular SPA components & hooks |
| **Language** | TypeScript | `^7.0.2` | End-to-end static typing & tests |
| **Build Tool** | Vite (`@vitejs/plugin-react`) | `^8.3.0` | Fast dev middleware & production bundling |
| **Styling** | Tailwind CSS (`@tailwindcss/vite`) | `^4.3.3` | Utility-first styling & dark/night mode |
| **Icons** | Lucide React | `^0.546.0` | Clean vector UI icons |
| **Backend Server** | Express | `^4.21.2` | API routes, proxies, static serving & Vite dev mount |
| **AI SDK** | `@google/genai` | `^2.4.0` | Server-side Gemini Interactions API (`gemini-3.5-flash-lite` primary, `gemini-helium` fallback) |
| **PDF Processing** | `pdfjs-dist` | `^6.5.438` | Client & server PDF inspection, text extraction & thumbnail rendering |
| **Maps & Routing** | Leaflet + OpenStreetMap + OSRM | `^1.9.4` | Interactive map tiles, Nominatim geocoding & street route geometry |
| **Voice I/O** | Web Speech API (`SpeechRecognition` / `speechSynthesis`) | Browser native | Multilingual EN/HI/MR speech-to-text & text-to-speech |
| **Env Config** | `dotenv` | `^17.2.3` | Loads server-side environment variables |
| **Runtime / Test Runner** | `tsx` (`node:test`) | `^4.21.0` | Runs `server.ts` in dev and TypeScript unit test suites |

### Google Gemini Model Configuration
Configured strictly server-side inside `server.ts` using `ai.interactions.create()` (`stream: false`, `store: false`):
- **Primary model:** `gemini-3.5-flash-lite` (`thinking_level: 'minimal'`)
- **Fallback model:** `gemini-helium` (`thinking_level: 'low'`)
- **Resilience:** Automatic fallback on `429`, `500`, `503`, or `404` responses, with a **10-minute cooldown** (`GEMINI_COOLDOWN_MS`) on any rate-limited model.
- **Security:** `GEMINI_API_KEY` is never exposed to the browser bundle or client code; `User-Agent: aistudio-build` header is applied server-side.

---

## System Architecture

```mermaid
flowchart TB
    subgraph Client["Browser Client (React 19 + Vite + Tailwind v4)"]
        UI["Pages & Components\n(Map Planner · Slip Upload · Journey · Marathi Card · Safety)"]
        VoiceUI["VoiceAssistantDrawer\n+ useSpeechEngine (Web Speech API)"]
        DocProc["documentProcessor.ts\n(pdfjs-dist client PDF inspector)"]
        Engines["Deterministic Engines\n(planner · multimodal · smartArrival · demoRide)"]
        Map["JourneyMap (Leaflet + OSM Tiles)"]
        LS[("localStorage\n(Prefs, Saved Trips, Contacts,\nVerification, Demo Queue)")]
    end

    subgraph Server["Node.js / Express Backend (server.ts, Port 3000)"]
        API_Health["GET /api/health"]
        API_Slip["POST /api/extract-slip\n(pdfjs-dist legacy + magic bytes)"]
        API_VI["POST /api/voice-interpret"]
        API_VC["POST /api/voice-chat"]
        API_Geo["GET /api/geocode\nGET /api/reverse-geocode\n(TTL cache)"]
        API_Route["GET /api/route\n(TTL cache)"]
        Runner["runGeminiInteraction()\nPrimary: gemini-3.5-flash-lite\nFallback: gemini-helium (10m 429 cooldown)"]
    end

    subgraph External["External Services"]
        Gemini["Google Gemini API\n(@google/genai Interactions API)"]
        Nominatim["OpenStreetMap Nominatim\n(Geocoding)"]
        OSRM["OSRM Public Router\n(Foot & Driving Geometry)"]
        OSMTiles["OpenStreetMap Tile Server"]
    end

    subgraph BrowserAPIs["Browser Device APIs"]
        Mic["getUserMedia + SpeechRecognition\n+ speechSynthesis"]
        GPS["navigator.geolocation"]
        Share["WhatsApp / SMS / Web Share / tel:"]
    end

    UI --> DocProc --> API_Slip
    UI --> Engines
    UI --> LS
    UI --> Map
    Map --> OSMTiles
    UI --> API_Geo
    UI --> API_Route
    UI --> GPS
    UI --> Share
    VoiceUI --> Mic
    VoiceUI --> API_VC
    VoiceUI --> API_VI

    API_Slip --> Runner
    API_VI --> Runner
    API_VC --> Runner
    Runner --> Gemini
    API_Geo --> Nominatim
    API_Route --> OSRM
```

---

## Application Workflow Diagrams

### 1. Voice-Based Journey Creation (Multi-Turn)

```mermaid
flowchart TD
    A["User clicks Mic button"] --> B{"Secure context?\n(HTTPS / localhost)"}
    B -- No --> B1["Show HTTPS requirement notice"]
    B -- Yes --> C{"SpeechRecognition\nsupported?"}
    C -- No --> C1["Offer manual text input fallback"]
    C -- Yes --> D["Request getUserMedia({ audio: true })"]
    D -- Denied / Error --> D1["Show permission instructions + Retry"]
    D -- Granted --> E["Listen in EN / HI / MR\nStop mic tracks on end"]
    E --> F["POST /api/voice-chat\n(message + 12-turn history + activeJourney + IST date)"]
    F -- OK --> G["Gemini returns reply + merged slots\n+ suggestedAction + readyToPlan"]
    F -- 429 / Timeout / Missing Key --> G1["Local rule fallback\n(labeled 'Offline Fallback')"]
    G --> H["Abort recognition before TTS\nspeak(reply) via speechSynthesis"]
    G1 --> H
    H --> I{"Hands-free enabled\n& voice turn?"}
    I -- Yes --> J["350 ms settle delay -> Auto-resume listening"]
    I -- No --> K{"Suggested action?"}
    J --> K
    K -- confirm_plan --> L["Editable Confirmation Card\nUser reviews & confirms"]
    L --> M["Existing Deterministic Planner\n(Explore / Journey View)"]
    K -- ask_sos_confirm / ask_demo_ride --> N["Require explicit on-screen confirmation"]
```

### 2. Document-to-Journey Planning (*Parchi* Extraction)

```mermaid
flowchart TD
    A["User uploads JPG / JPEG / PNG / WEBP / PDF\n(Max 10 MB)"] --> B["Client validation\nMIME + extension + magic bytes"]
    B -- Invalid --> B1["Show clear format/size error"]
    B -- Valid PDF --> C["pdfjs-dist renders thumbnails\nUser selects up to 5 pages"]
    B -- Valid Image --> D["Base64 encode in memory"]
    C --> E["Hybrid extract:\nText (>=35 chars) + scanned page images"]
    D --> F["POST /api/extract-slip\n(25s timeout, no permanent storage)"]
    E --> F
    F --> G["Server re-validates magic bytes\n& runs pdfjs-dist legacy if raw PDF"]
    G --> H["Gemini Extraction (EXTRACTION_SCHEMA)\nTreats document as untrusted data\nIgnores IDs, roll nos, phones, diagnoses"]
    H --> I["Calendar-validate date (YYYY-MM-DD)\nNormalize time (HH:MM)\nReturn data + extracted + meta"]
    I --> J["Editable TripDetailsForm\n(Name, Exam/Hospital, Venue, Full Address, Date, Time)"]
    J --> K["User confirms & selects accessibility flags"]
    K --> L["Deterministic Journey Planner\nMain + Backup + Return + Leave-Home Breakdown"]
    L --> M["Marathi Conductor Card · Map · Night Advisory · SOS Ready"]
```

### 3. Priority Ride Scheduling Queue *(Simulated Demo)*

```mermaid
flowchart LR
    Req["New Demo Ride Request"] --> Val["Re-validate Verification State\n(Unverified/Pending/Rejected -> General)"]
    Val --> Tier["Assign Priority Tier (1-4)\n1: Verified Disabled · 2: Verified Elderly 60+\n3: Verified Women · 4: General"]
    Tier --> Sort["Sort Queue:\nTier ASC -> createdAtMs ASC -> requestSeq ASC (FIFO)"]
    Sort --> Filter["Exclude Demo Drivers < 3.5★\nEnforce WAV if Wheelchair Requested"]
    Filter --> Match{"Compatible Free\nDemo Vehicle?"}
    Match -- Yes --> Assigned["DEMO ASSIGNED\n(Prefer female driver if requested,\nreserve WAV/female when not needed)"]
    Match -- No --> Wait["WAITING FOR VEHICLE\n(Show queue position & est. wait)"]
    Cancel["Cancel Booking"] --> Reclaim["Release Vehicle -> Re-run Queue"]
```

---

## Project Folder Structure

```text
.
├── .env.example                 # Environment variable template (no real secrets)
├── index.html                   # HTML entry point, fonts & SEO metadata
├── metadata.json                # AI Studio app metadata, mic permission & Gemini capability
├── package.json                 # Dependencies and npm scripts
├── server.ts                    # Express backend, Gemini runner, OSM/OSRM proxies & Vite mount
├── tsconfig.json                # TypeScript configuration
├── vite.config.ts               # Vite 8 + React + Tailwind v4 + asset copy plugin
├── public/
│   └── assets/                  # Static public assets
└── src/
    ├── main.tsx                 # React entry point
    ├── index.css                # Global Tailwind v4 import & base styles
    ├── App.tsx                  # Root app shell, tab routing, state & localStorage persistence
    ├── assets/
    │   └── images/
    │       └── sambhajinagar_transit_hero_1798611661786.jpg
    ├── types/
    │   └── journey.ts           # All shared TypeScript interfaces & types
    ├── data/
    │   ├── places.json          # 16 curated Chhatrapati Sambhajinagar landmarks & keywords
    │   ├── routes.json          # 10 demo bus stops & 24 demo route records (ASCDCL placeholder)
    │   ├── demoTransport.ts     # Exports stops, routes, venue mappings, helplines & sample slips
    │   └── demoRideProviders.ts # 16 fictional demo cab/auto drivers (8 cabs, 8 autos) & reviews
    ├── hooks/
    │   └── useSpeechEngine.ts   # Mic permission flow, SpeechRecognition, TTS abort & auto-resume
    ├── lib/
    │   ├── documentProcessor.ts # Client file validation, magic bytes & pdfjs-dist inspection
    │   ├── i18n.ts              # Instruction copy helper
    │   ├── planner.ts           # Deterministic slip-to-journey bus planner & Night Mode logic
    │   ├── planner.test.ts      # Unit tests for planner & date validation
    │   ├── multimodal.ts        # Multimodal route builder, fares, ranking & missed-bus logic
    │   ├── multimodal.test.ts   # Unit tests for multimodal planning
    │   ├── smartArrival.ts      # Backward arrival calculator, timeline & punctuality status
    │   ├── smartArrival.test.ts # Unit tests for smart arrival
    │   ├── voiceAssistant.ts    # Multilingual local parser, spoken readout & mic error classifier
    │   ├── voiceAssistant.test.ts # Unit tests for voice parsing & commands
    │   ├── demoRide.ts          # Verification gate, priority tiers, FIFO queue & rating filter
    │   └── demoRide.test.ts     # Unit tests for priority scheduler & verification
    └── components/
        ├── Header.tsx
        ├── LandingPage.tsx
        ├── LocationSearchInput.tsx
        ├── MultimodalPlannerView.tsx
        ├── JourneyMap.tsx
        ├── SmartArrivalCard.tsx
        ├── SlipUploadPanel.tsx
        ├── TripDetailsForm.tsx
        ├── JourneyResultView.tsx
        ├── MarathiConductorCard.tsx
        ├── NightTravelPanel.tsx
        ├── SafetyEmergencyView.tsx
        ├── DemoRideSection.tsx
        ├── PassengerVerificationPanel.tsx
        └── VoiceAssistantDrawer.tsx
```

---

## Installation Instructions

### Prerequisites
- **Node.js** `20+` (or `22+` recommended if invoking `node server.ts` directly via `npm start`)
- **npm** (or Bun — a `bun.lock` file is also present in the repository)
- A **Google Gemini API key** (from [Google AI Studio](https://aistudio.google.com/)) for live document extraction and conversational voice AI

### Clone & Install Dependencies

```bash
git clone <YOUR_GITHUB_REPOSITORY_URL>
cd <YOUR_REPOSITORY_FOLDER>
npm install
```

---

## Environment Variable Configuration

Copy `.env.example` to `.env` and populate your key locally. **Never commit `.env` or expose `GEMINI_API_KEY` in frontend code or screenshots.**

From `.env.example`:

```env
# GEMINI_API_KEY: Required for Gemini AI API calls.
# AI Studio automatically injects this at runtime from user secrets.
# Users configure this via the Secrets panel in the AI Studio UI.
GEMINI_API_KEY="MY_GEMINI_API_KEY"

# APP_URL: The URL where this applet is hosted.
# AI Studio automatically injects this at runtime with the Cloud Run service URL.
# Used for self-referential links, OAuth callbacks, and API endpoints.
APP_URL="MY_APP_URL"
```

| Variable | Required? | Description |
| :--- | :---: | :--- |
| `GEMINI_API_KEY` | For AI features | Server-side key used in `server.ts` by `@google/genai`. Without it, `/api/extract-slip`, `/api/voice-interpret`, and `/api/voice-chat` return HTTP `503` (`KEY_MISSING`), while manual entry, deterministic planning, maps, SOS, and offline voice rules still work. |
| `APP_URL` | Optional locally | Hosted URL automatically injected by Google AI Studio on Cloud Run. |
| `PORT` | Optional | Server port; defaults to `3000`. |
| `NODE_ENV` | Optional | Set to `production` to serve static files from `dist/` instead of Vite dev middleware. |

---

## Running Locally & Google AI Studio Deployment

### Local Development

```bash
# Start full-stack server (Express API + Vite dev middleware on http://localhost:3000)
npm run dev
```

Open `http://localhost:3000` in Chrome or Edge for full Web Speech API voice support (`localhost` counts as a secure context for microphone and GPS permissions).

### Production Build & Start

```bash
# Type-check TypeScript
npm run lint

# Build frontend assets into dist/
npm run build

# Start production Express server (serves dist/ + /api/* on port 3000)
NODE_ENV=production npm start
```

> **Note:** `package.json` defines `"start": "node server.ts"`. If your local Node.js version does not execute `.ts` files natively, run `NODE_ENV=production npx tsx server.ts` instead.

### Deploying With Google AI Studio Build
This project includes `metadata.json` with `"requestFramePermissions": ["microphone"]` and `"majorCapabilities": ["MAJOR_CAPABILITY_SERVER_SIDE_GEMINI_API"]`.

1. Open the project in **Google AI Studio Build**.
2. Add **`GEMINI_API_KEY`** under **Settings → Secrets** (AI Studio injects it securely at runtime).
3. Use **Share / Publish** in AI Studio to deploy the Cloud Run preview or published web app over HTTPS (required for browser microphone and GPS APIs outside `localhost`).

---

## API Documentation

All backend routes are defined in `server.ts`. Responses include `X-Content-Type-Options: nosniff`. JSON body limit is `20mb`.

### `GET /api/health`
Reports server status, whether `GEMINI_API_KEY` is configured, supported upload formats, and file size limit.

```json
{
  "ok": true,
  "geminiConfigured": true,
  "supportedFormats": ["jpg", "jpeg", "png", "webp", "pdf"],
  "maxFileBytes": 10485760
}
```

### `POST /api/extract-slip`
Extracts structured journey fields from an exam hall ticket or hospital appointment slip without storing the file permanently.

- **Request body (either direct file OR preprocessed PDF pages):**
  ```json
  {
    "base64": "<base64-file-content>",
    "mimeType": "image/jpeg | image/png | image/webp | application/pdf",
    "dataUrl": "<optional data: URI fallback>",
    "extractedText": "<optional PDF.js embedded text, max 18000 chars>",
    "pageImages": [{ "base64": "...", "mimeType": "image/jpeg", "pageNumber": 1 }],
    "pageNumbers": [1, 2]
  }
  ```
- **Success (`200 OK`):**
  ```json
  {
    "data": {
      "name": "Aarav Deshmukh",
      "exam_or_hospital_name": "MHT-CET 2027",
      "venue": "Government College of Engineering Aurangabad",
      "address": "Station Road, Osmanpura, Chhatrapati Sambhajinagar 431005",
      "date": "2027-01-20",
      "reporting_time": "08:30",
      "type": "exam"
    },
    "extracted": {
      "documentType": "exam_hall_ticket",
      "candidateName": "Aarav Deshmukh",
      "departmentOrExam": "MHT-CET 2027",
      "venue": "Government College of Engineering Aurangabad",
      "address": "Station Road, Osmanpura, Chhatrapati Sambhajinagar 431005",
      "date": "2027-01-20",
      "reportingTime": "08:30",
      "specialInstructions": "",
      "confidenceNote": ""
    },
    "meta": {
      "extractionMethod": "pdf_text | pdf_document_vision | pdf_hybrid | pdf_vision | vision_image",
      "processedPages": [1],
      "storedPermanently": false,
      "modelUsed": "gemini-3.5-flash-lite"
    }
  }
  ```
- **Error codes:** `400` (`INVALID_INPUT`, `UNSUPPORTED_MIME`, `CORRUPTED_FILE`, `INVALID_FILE_DATA`, `INVALID_PDF_PAGES`), `413` (`FILE_TOO_LARGE`), `422` (`PASSWORD_PROTECTED_PDF`, `CORRUPTED_PDF`), `429` (`RATE_LIMITED`), `502` (`EMPTY_RESPONSE`, `EXTRACTION_FAILED`), `503` (`KEY_MISSING`), `400`/`403` (`API_AUTH_ERROR`).

### `POST /api/voice-interpret`
Single-turn structured intent parser for English, Hindi, and Marathi travel requests.

- **Request body:**
  ```json
  {
    "text": "I need to reach Government Medical College by 9 AM",
    "preferredLanguage": "en",
    "todayDate": "2026-12-30"
  }
  ```
- **Success (`200 OK`):** Returns `{ "parsed": { rawText, language, command, originText, destinationText, matchedOriginId, matchedDestinationId, arrivalTime, arrivalDate, preferredMode, accessibility: { stepFree, lessWalking, wellLitOnly }, confidenceNote, parserSource: "gemini", needsConfirmation } }`.
- **Error codes:** `400` (`EMPTY_TRANSCRIPT`), `429` (`RATE_LIMITED`), `502` (`EMPTY_RESPONSE`, `INTERPRET_FAILED`), `503` (`KEY_MISSING`), `400`/`403` (`API_AUTH_ERROR`).

### `POST /api/voice-chat`
Multi-turn conversational voice endpoint with history, active journey context, and confirmation-gated action suggestions.

- **Request body:**
  ```json
  {
    "message": "At Government Medical College.",
    "history": [
      { "role": "user", "text": "I have an exam tomorrow at 10 AM." },
      { "role": "assistant", "text": "Good luck! Where is your exam venue?" }
    ],
    "preferredLanguage": "en",
    "todayDate": "2026-12-30",
    "activeJourney": {
      "originName": "Railway Station",
      "destinationName": "Government Medical College",
      "activeModeLabel": "City Bus DEMO-101",
      "departureLabel": "09:10 AM",
      "arrivalLabel": "09:35 AM",
      "fareRs": 15,
      "durationMin": 25,
      "boardingStop": "Railway Station Road (DEMO)",
      "backupSummary": "Auto-Rickshaw · ₹78 · 18 min"
    }
  }
  ```
- **Success (`200 OK`):**
  ```json
  {
    "response": {
      "reply": "Got it! I have Government Medical College for tomorrow at 10:00 AM. Please check and confirm the trip details on screen to plan your route.",
      "language": "en",
      "suggestedAction": "confirm_plan",
      "readyToPlan": true,
      "extractedJourney": {
        "originText": null,
        "destinationText": "Government Medical College",
        "matchedOriginId": null,
        "matchedDestinationId": "place-gmc",
        "arrivalTime": "10:00",
        "arrivalDate": "2026-12-31",
        "preferredMode": "any",
        "accessibility": {
          "stepFree": false,
          "lessWalking": false,
          "wellLitOnly": false
        }
      }
    },
    "meta": {
      "source": "gemini",
      "modelUsed": "gemini-3.5-flash-lite"
    }
  }
  ```
- **Supported `suggestedAction` values:** `none`, `confirm_plan`, `show_backup`, `missed_bus`, `repeat_instructions`, `less_walking`, `switch_mode_bus`, `switch_mode_auto`, `switch_mode_taxi`, `ask_emergency_contacts`, `ask_sos_confirm`, `ask_demo_ride`.

### `GET /api/geocode?q=<query>`
Proxies OpenStreetMap Nominatim bounded to Chhatrapati Sambhajinagar (`viewbox=75.15,20.00,75.50,19.75`, max `6` results, 5-minute TTL cache). Returns `{ results: PlaceLocation[], source: "nominatim" }` or `503` on upstream unavailability.

### `GET /api/reverse-geocode?lat=<lat>&lng=<lng>`
Converts GPS coordinates into a human-readable neighborhood/road label using Nominatim (10-minute TTL cache). Gracefully falls back to formatted coordinates if Nominatim is unreachable.

### `GET /api/route?mode=<foot|driving>&fromLat=...&fromLng=...&toLat=...&toLng=...`
Proxies OSRM street/foot routing (`router.project-osrm.org`, 15-minute TTL cache) and converts GeoJSON `[lng, lat]` coordinates to Leaflet `[lat, lng]`. Returns `{ distanceMeters, durationSeconds, coordinates, source: "osrm" }` or `503` (client falls back to Haversine estimates).

---

## Testing Instructions

All unit tests use Node's built-in test runner executed through `tsx`:

```bash
# Run all 5 unit test suites
npm test

# Type-check with TypeScript (no emit)
npm run lint

# Verify production bundle
npm run build
```

Current verified suite coverage (**54 tests, 54 passed, 0 failed**):
- `src/lib/planner.test.ts` — target arrival, leave-home breakdown, IST past-departure filtering, `low_floor` accessibility logic, return buses, Night Travel Mode, Marathi Conductor Card, `isValidIsoDate` calendar validation.
- `src/lib/multimodal.test.ts` — multimodal route options, ranking, 1-transfer hubs, missed-bus advancement, 3 km stop cutoff.
- `src/lib/smartArrival.test.ts` — punctuality statuses, manual departure recalculation, unavailable route handling, honest live-data flags.
- `src/lib/voiceAssistant.test.ts` — EN/HI/MR detection, time & Devanagari digit extraction, command matching, spoken summaries, mic error classification.
- `src/lib/demoRide.test.ts` — average ratings, `< 3.5★` exclusion, DOB age validation, verification gating, 4-tier priority queue + FIFO, WAV compatibility, cancellation reclamation.

---

## Screenshots and Demo

### Live Preview Links *(Google AI Studio)*
- **Shared Preview:** [Parchi-to-Journey Shared App](https://ais-pre-uqn3xo46ovh3kpcftsh73b-775126039047.asia-southeast1.run.app)
- **Development Preview:** [Parchi-to-Journey Dev App](https://ais-dev-uqn3xo46ovh3kpcftsh73b-775126039047.asia-southeast1.run.app)

> *(Note: AI Studio preview URLs may require access permissions depending on sharing settings.)*

### Screenshots *(Placeholders — add captures before publishing to GitHub)*

| View | Screenshot |
| :--- | :--- |
| **Landing Page** | `<!-- TODO: Add docs/screenshots/landing.png -->` |
| **Multimodal Map Planner** | `<!-- TODO: Add docs/screenshots/map-planner.png -->` |
| **Slip Upload & Extraction Review** | `<!-- TODO: Add docs/screenshots/slip-upload.png -->` |
| **Multilingual Voice Assistant** | `<!-- TODO: Add docs/screenshots/voice-assistant.png -->` |
| **Marathi Conductor Card** | `<!-- TODO: Add docs/screenshots/marathi-card.png -->` |
| **Safety, SOS & Live GPS Modal** | `<!-- TODO: Add docs/screenshots/safety-sos.png -->` |
| **Priority Ride Queue & Verification** | `<!-- TODO: Add docs/screenshots/priority-queue.png -->` |

---

## Limitations and Current Implementation Status

| Feature / Area | Status | Honest Notes |
| :--- | :---: | :--- |
| Gemini Document Extraction (`JPG`/`JPEG`/`PNG`/`WEBP`/`PDF`) | **Implemented (Live AI)** | Uses `gemini-3.5-flash-lite` (fallback `gemini-helium`). Subject to Gemini API rate limits/quotas. |
| Gemini Conversational Voice (`EN`/`HI`/`MR`) | **Implemented (Live AI)** | Local rule fallback is clearly labeled `Offline Fallback`. Browser `SpeechRecognition` and OS Hindi/Marathi TTS voices vary by device/browser (Chrome/Edge recommended). |
| Map Tiles, Geocoding & Street Routing | **Implemented (Live OSM/OSRM)** | Depends on public Nominatim/OSRM availability; falls back to local 16-place directory and Haversine estimates. |
| Bus Stops, Routes, Timetables & Fares | **Demo Data** | `src/data/routes.json` contains **10 illustrative stops** and **24 sample routes** (ASCDCL has no public GTFS/live GPS feed). |
| Real-Time Traffic & Live Bus GPS Tracking | **Not Implemented** | Explicitly flagged as `liveTrafficConnected: false` and `liveBusTrackingConnected: false`. |
| Cab/Auto Drivers, Ratings, Reviews & Ride Queue | **Simulated Demo** | 16 fictional drivers (8 cabs, 8 autos); no real ride-hailing provider dispatch or payment gateway. |
| Female Driver Availability | **Preference Only** | Preferred when available in the demo fleet — **not guaranteed**. |
| Passenger Category Verification | **Simulated Demo** | Local-only verification prototype (no government/DigiLocker/UIDAI APIs); documents are never uploaded or stored. |
| Emergency SOS & Helplines | **Client-Side Only** | Real GPS + confirmation modal + `wa.me`/`sms:`/Web Share/`tel:112` links. **Does not automatically dispatch emergency services.** |
| Persistence / User Accounts | **Local Browser Only** | Stored in `localStorage` on the user's device; no backend database, login, or cross-device sync. |

---

## Future Scope

- Integrate official **ASCDCL / MSRTC GTFS** feeds and real-time bus GPS telemetry when publicly released.
- Add live traffic API support for dynamic ETAs and automatic disruption rerouting.
- Replace simulated ride providers with authorized local mobility partners and real backend database persistence (e.g., PostgreSQL/Firestore) for multi-user shared priority queues.
- Add optional privacy-preserving identity verification integrations for senior citizen, student, and disability concessions.
- Support Progressive Web App (**PWA**) offline caching for bus schedules and Marathi Conductor Cards in low-connectivity areas.
- Expand city directories beyond Chhatrapati Sambhajinagar to additional tier-2 and tier-3 cities across India.

---

## Contributing Guidelines

Contributions that improve accessibility, multilingual accuracy, or documentation are welcome:

1. **Fork** the repository and create a feature branch:
   ```bash
   git checkout -b feat/your-feature-name
   ```
2. **Keep changes focused and honest** — preserve explicit `DEMO DATA` / `SIMULATED` labels and never introduce hardcoded API keys or fake live telemetry.
3. **Verify before opening a Pull Request:**
   ```bash
   npm run lint
   npm test
   npm run build
   ```
4. **Open a Pull Request** describing the change, affected flows, and any manual browser/device checks performed.

---

## License

No `LICENSE` file is currently included in this repository.  
If you plan to publish this project as open source on GitHub, consider adding a **`LICENSE`** file (for example, the [MIT License](https://choosealicense.com/licenses/mit/)) to specify reuse permissions.
