# PediScribe

**AI-Powered Pediatric Clinical Voice Notes with SNOMED CT**

PediScribe transforms physician dictations into structured SOAP notes with automatic medical terminology coding. Built specifically for pediatric care, it features weight-based dose checking and links every fact back to the source dictation.

![PediScribe](https://img.shields.io/badge/Specialty-Pediatrics-orange)
![SNOMED CT](https://img.shields.io/badge/Terminology-SNOMED%20CT-blue)
![FHIR R4](https://img.shields.io/badge/Standard-FHIR%20R4-green)

## Features

- **Voice Dictation** — Record clinical encounters naturally using Deepgram Nova-2 Medical for accurate transcription
- **SOAP Note Generation** — AI structures dictations into standard Subjective, Objective, Assessment, Plan format
- **SNOMED CT Coding** — Automatic mapping of clinical terms to SNOMED CT concepts with confidence scoring
- **Weight-Based Dose Checks** — Pediatric-specific medication dosing validation against guidelines
- **Source Traceability** — Every fact in the note links back to the exact segment where it was dictated
- **Review Workflow** — Unmapped terms and dose flags require clinician confirmation before signing
- **FHIR R4 Export** — Export structured notes as FHIR bundles for EHR integration

## Architecture

```
┌─────────────────┐     ┌─────────────────┐     ┌─────────────────┐
│   React + Vite  │────▶│  FastAPI Backend │────▶│   LiteLLM       │
│   Frontend      │     │  Python 3.9+     │     │   (Claude/GPT)  │
└─────────────────┘     └─────────────────┘     └─────────────────┘
                               │
                               ▼
                    ┌─────────────────────┐
                    │  Deepgram Nova-2    │
                    │  Medical ASR        │
                    └─────────────────────┘
```

## Quick Start

### Prerequisites

- Python 3.9+
- Node.js 18+
- Deepgram API key
- LiteLLM API key (for Claude or GPT)

### Backend Setup

```bash
cd backend
python -m venv venv
source venv/bin/activate  # On Windows: venv\Scripts\activate
pip install -r requirements.txt

# Create .env file
cp .env.example .env
# Edit .env with your API keys

# Run the server
uvicorn main:app --reload --port 8000
```

### Frontend Setup

```bash
cd frontend
npm install
npm run dev
```

Open http://localhost:5173 in your browser.

## Environment Variables

Create a `.env` file in the `backend/` directory:

```env
DEEPGRAM_API_KEY=your_deepgram_api_key
LITELLM_BASE_URL=your_litellm_base_url
LITELLM_API_KEY=your_litellm_api_key
LITELLM_MODEL=claude-sonnet-4-20250514
```

## API Endpoints

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/transcribe` | POST | Transcribe audio to text using Deepgram |
| `/api/structure` | POST | Convert transcript to structured SOAP note with SNOMED CT |
| `/api/health` | GET | Health check endpoint |

## Tech Stack

**Frontend**
- React 18 with Vite
- CSS with custom design system (Figtree + Caprasimo fonts)

**Backend**
- FastAPI (Python)
- Deepgram SDK (Nova-2 Medical model)
- LiteLLM for LLM orchestration
- SNOMED CT terminology service integration

## SNOMED CT Integration

The backend includes a curated pediatric SNOMED CT subset covering:
- Common pediatric conditions (otitis media, bronchiolitis, RSV, etc.)
- Symptoms and findings (fever, cough, wheezing, etc.)
- Pediatric procedures and vaccinations
- Common medications with RxNorm linkage

Unmapped terms are queried against the SNOMED CT browser API for real-time lookup.

## License

MIT

## Contributing

Contributions welcome! Please open an issue or submit a pull request.
