# Kganya-Edu-Bridge - Connecting Schools, Closing Gaps

A mobile-first platform that bridges educational inequality in South Africa through structured collaboration between well-resourced and under-resourced schools.

## Features

### Pillar 1: Resource Sharing Marketplace
- Verified, searchable library of educational resources
- Schools post what they can offer and what they need
- Community translation layer for local languages
- Print-friendly PDF export for offline schools

### Pillar 2: Peer Tutoring Network
- Private school learners earn verified community service hours
- Structured, recorded video sessions
- Language-matched pairing
- Social impact portfolio for university applications

### Pillar 3: Teacher Exchange
- Masterclasses for teacher upskilling
- SACE CPD points accreditation
- Bidirectional expertise sharing
- Recorded session library

## Technical Architecture

- **Frontend**: React 18 + TypeScript + Vite + Tailwind CSS
- **PWA**: vite-plugin-pwa with offline support
- **State**: Zustand + TanStack Query
- **Offline**: IndexedDB via Dexie.js
- **Backend Ready**: Supabase integration (requires setup)

## Getting Started

### Prerequisites
- Node.js 18+
- npm or yarn

### Installation

```bash
# Clone the repository
cd bridgeed

# Install dependencies
npm install

# Create environment file
cp .env.example .env
# Edit .env with your Supabase credentials

# Start development server
npm run dev
```

### Environment Variables

Create a `.env` file with:
```env
VITE_SUPABASE_URL=your_supabase_url
VITE_SUPABASE_ANON_KEY=your_supabase_anon_key
```

### Supabase Setup

1. Create a new Supabase project
2. Run the SQL schema in `supabase/schema.sql`
3. Configure Row Level Security policies as needed
4. Add your credentials to `.env`

### WhatsApp Business API (Optional)

For production, configure WhatsApp Business API credentials in `.env` for session notifications.

## Project Structure

```
bridgeed/
├── src/
│   ├── components/
│   │   ├── primitives/      # Reusable UI components
│   │   ├── patterns/        # Composed patterns
│   │   └── features/       # Feature modules
│   ├── hooks/              # Custom React hooks
│   ├── lib/                # Utilities and services
│   ├── stores/             # Zustand stores
│   └── types/              # TypeScript definitions
├── supabase/
│   └── schema.sql          # Database schema
└── dist/                   # Production build
```

## Build for Production

```bash
npm run build
```

The PWA will be generated in the `dist/` folder, ready for deployment.

## Design Principles

1. **Lean Composition**: Reusable primitives composed into patterns, then features
2. **Offline-First**: Works without internet, syncs when connected
3. **POPIA Compliant**: Minimal data collection, SA data residency
4. **Accessibility**: Works on feature phones to smartphones

## Roadmap

- [x] V1: Project scaffold and PWA
- [x] School registration
- [x] Resource library
- [x] Tutoring session booking
- [ ] WhatsApp bot integration
- [ ] SACE CPD accreditation
- [ ] USSD for feature phones
- [ ] Analytics dashboard

## License

MIT License - See LICENSE file for details