# VoiceAI – KI-Telefonassistent SaaS Platform

## Uebersicht

Vollstaendiges Multi-Tenant SaaS-System fuer KI-gestuetzte Telefonannahme.
Unternehmen erhalten eine eigene Nummer – eingehende Anrufe werden von einer
KI beantwortet, Termine gebucht und Protokolle erstellt.

---

## Tech Stack

| Bereich     | Technologie                          |
|-------------|--------------------------------------|
| Frontend    | Next.js 14, React, Tailwind CSS      |
| Backend     | Node.js, Express, TypeScript         |
| Datenbank   | PostgreSQL (via Prisma ORM)          |
| Cache       | Redis                                |
| KI STT      | OpenAI Whisper                       |
| KI LLM      | OpenAI GPT-4o                        |
| KI TTS      | ElevenLabs                           |
| Telefonie   | Twilio Programmable Voice            |
| Auth        | Clerk                                |
| Payments    | Stripe                               |
| Kalender    | Google Calendar API                  |
| Hosting     | Vercel (Frontend) + Railway (Backend)|

---

## Schnellstart

### 1. Voraussetzungen

- Node.js >= 20
- PostgreSQL >= 15
- Redis >= 7
- Twilio Account
- OpenAI API Key
- ElevenLabs API Key
- Clerk Account
- Stripe Account

### 2. Installation

```bash
# Repository klonen (oder ZIP entpacken)
cd voiceai-saas

# Backend einrichten
cd backend
cp .env.example .env
# .env mit deinen Werten befuellen
npm install
npx prisma migrate dev --name init
npm run dev

# Frontend einrichten (neues Terminal)
cd frontend
cp .env.example .env.local
# .env.local befuellen
npm install
npm run dev
```

### 3. Twilio konfigurieren

1. Twilio Console oeffnen: https://console.twilio.com
2. Eine Telefonnummer kaufen
3. Webhook setzen: https://deine-domain.com/api/twilio/incoming-call
4. Status Callback: https://deine-domain.com/api/twilio/call-status

### 4. Erstes Unternehmen anlegen

```bash
# Backend API aufrufen
curl -X POST http://localhost:4000/api/businesses \
  -H "Authorization: Bearer DEIN_CLERK_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Zahnarzt Schmidt",
    "email": "info@zahnarzt-schmidt.de",
    "twilioNumber": "+49711123456",
    "language": "de",
    "plan": "PRO",
    "callGreeting": "Guten Tag, Sie sind verbunden mit der Praxis Schmidt."
  }'
```

---

## Projektstruktur

```
voiceai-saas/
├── backend/
│   ├── prisma/
│   │   └── schema.prisma          # Vollstaendiges Datenbankmodell
│   └── src/
│       ├── index.ts               # Express Server + WebSocket
│       ├── middleware/
│       │   ├── auth.ts            # Clerk JWT Verifikation
│       │   └── validate.ts        # Zod Request Validation
│       ├── routes/
│       │   ├── twilio.ts          # Webhook Empfang
│       │   ├── businesses.ts      # Mandanten CRUD
│       │   ├── calls.ts           # Anrufliste
│       │   ├── appointments.ts    # Terminstatus
│       │   ├── analytics.ts       # Analytics Daten
│       │   ├── stripe.ts          # Subscriptions
│       │   └── admin.ts           # Admin Stats
│       ├── services/
│       │   ├── callService.ts     # KERN: KI Gespraechssteuerung
│       │   ├── appointmentService.ts # Terminbuchung + Google Cal
│       │   ├── whisperService.ts  # Speech-to-Text
│       │   ├── elevenLabsService.ts  # Text-to-Speech
│       │   ├── notificationService.ts # SMS / WhatsApp
│       │   ├── spamDetection.ts   # Spam Erkennung
│       │   └── callWebSocket.ts   # Live Audio Stream
│       ├── db/
│       │   └── client.ts          # Prisma Client Singleton
│       ├── utils/
│       │   └── logger.ts          # Winston Logger
│       └── workers/
│           └── cron.ts            # Analytics + Reminder Jobs
└── frontend/
    └── src/
        ├── app/
        │   ├── admin/
        │   │   ├── layout.tsx          # Sidebar Navigation
        │   │   ├── page.tsx            # Haupt-Dashboard
        │   │   └── businesses/[id]/
        │   │       └── page.tsx        # Mandant Detail
        ├── components/
        │   ├── ui/                     # Badges, Buttons
        │   ├── dashboard/              # MetricCard, BusinessCard
        │   ├── calls/                  # LiveCallBanner, CallLogTable
        │   └── business/               # KnowledgeEditor, Settings
        └── lib/
            └── utils.ts                # API Helpers

```

---

## API Endpunkte

### Twilio Webhooks (oeffentlich, Twilio-signiert)
| Method | Path | Beschreibung |
|--------|------|-------------|
| POST | /api/twilio/incoming-call | Eingehender Anruf |
| POST | /api/twilio/call-status | Anruf Status Update |
| POST | /api/twilio/recording | Recording URL |

### Admin API (JWT geschuetzt)
| Method | Path | Beschreibung |
|--------|------|-------------|
| GET | /api/businesses | Alle Mandanten |
| POST | /api/businesses | Mandant erstellen |
| GET | /api/businesses/:id | Mandant Details |
| PATCH | /api/businesses/:id | Mandant bearbeiten |
| POST | /api/businesses/:id/toggle | Aktivieren/Deaktivieren |
| POST | /api/businesses/:id/knowledge | Wissen hinzufuegen |
| DELETE | /api/businesses/:id/knowledge/:itemId | Wissen loeschen |
| POST | /api/businesses/:id/calendar/google/auth-url | Google OAuth |
| GET | /api/calls | Anrufliste |
| GET | /api/calls/:id | Anruf Detail |
| GET | /api/appointments | Termine |
| PATCH | /api/appointments/:id | Termin bearbeiten |
| GET | /api/analytics/overview | Globale Metriken |
| GET | /api/analytics/business/:id | Business Metriken |
| POST | /api/stripe/subscribe/:businessId | Abo starten |
| POST | /api/stripe/portal/:businessId | Stripe Portal |

---

## Deployment

### Backend (Railway)
```bash
# railway.toml bereits konfiguriert
railway up
railway variables set DATABASE_URL=...
```

### Frontend (Vercel)
```bash
vercel --prod
# Umgebungsvariablen im Vercel Dashboard setzen
```

### Datenbank (Supabase)
1. Supabase Projekt erstellen
2. DATABASE_URL kopieren
3. `npx prisma migrate deploy` ausfuehren

---

## Skalierung

### 10 Mandanten (MVP)
- 1x Railway Instanz (512 MB RAM)
- Supabase Free Tier
- ~50€/Monat Infrastruktur

### 100 Mandanten
- 2x Railway Instanzen + Load Balancer
- Supabase Pro (8 GB)
- Redis Cloud (100 MB)
- ~200€/Monat Infrastruktur

### 1000 Mandanten
- Kubernetes Cluster (GKE)
- Cloud SQL (PostgreSQL HA)
- Redis Cluster
- Separate Worker Pods fuer Audio-Processing
- ~800€/Monat Infrastruktur

---

## Monetarisierung

| Plan | Preis | Anrufe/Mo | Features |
|------|-------|-----------|---------|
| Starter | 49€ | 100 | Basis KI, 1 Kalender, SMS |
| Pro | 129€ | 500 | Voice Cloning, Analytics, WhatsApp |
| Business | 299€ | Unlimitiert | CRM, 5 Mitarbeiter, SLA |
| Enterprise | individuell | - | White Label, Custom |

---

## Sicherheit

- Alle Twilio Webhooks werden via Signatur verifiziert
- JWT Auth via Clerk fuer alle Admin-Endpunkte
- Rate Limiting: 100 Requests/Minute pro IP
- Prisma verhindert SQL Injection
- Helmet.js setzt Security Headers
- HTTPS erzwungen in Production
- OAuth Tokens verschluesselt in Datenbank (in Production: KMS)
- DSGVO: Gespraeche koennen auf Anfrage geloescht werden

---

## Lizenz

Privat – alle Rechte vorbehalten.
