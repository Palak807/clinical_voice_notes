import os
import json
import httpx
from pathlib import Path
from fastapi import FastAPI, UploadFile, File, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import Optional
from dotenv import load_dotenv
from openai import OpenAI

from protocol_parser import get_ontology, generate_prompt_context, clear_cache

load_dotenv()

app = FastAPI(title="Clinical Voice Notes - Pediatrics")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Clients
llm_client = OpenAI(
    base_url=os.getenv("LITELLM_BASE_URL"),
    api_key=os.getenv("LITELLM_API_KEY"),
)
DEEPGRAM_API_KEY = os.getenv("DEEPGRAM_API_KEY")
LITELLM_MODEL = os.getenv("LITELLM_MODEL")

# Protocol path
PROTOCOL_PATH = Path(__file__).parent.parent / "protocols" / "pediatrics.md"


def get_protocol_ontology():
    """Get the current protocol ontology."""
    return get_ontology(str(PROTOCOL_PATH))


def get_snomed_lookup():
    """Get SNOMED lookup from protocol."""
    ontology = get_protocol_ontology()
    return ontology.get_snomed_lookup()


# ---------- Fallback SNOMED CT lookup (for terms not in protocol) ----------
SNOMED_FALLBACK = {
    "fever": {"code": "386661006", "display": "Fever"},
    "cough": {"code": "49727002", "display": "Cough"},
    "sore throat": {"code": "162397003", "display": "Sore throat"},
    "ear infection": {"code": "65363002", "display": "Otitis media"},
    "otitis media": {"code": "65363002", "display": "Otitis media"},
    "acute otitis media": {"code": "3110003", "display": "Acute otitis media"},
    "bilateral otitis media": {"code": "194281003", "display": "Bilateral otitis media"},
    "strep throat": {"code": "43878008", "display": "Streptococcal pharyngitis"},
    "streptococcal pharyngitis": {"code": "43878008", "display": "Streptococcal pharyngitis"},
    "asthma": {"code": "195967001", "display": "Asthma"},
    "bronchitis": {"code": "32398004", "display": "Bronchitis"},
    "pneumonia": {"code": "233604007", "display": "Pneumonia"},
    "upper respiratory infection": {"code": "54150009", "display": "Upper respiratory infection"},
    "uri": {"code": "54150009", "display": "Upper respiratory infection"},
    "common cold": {"code": "82272006", "display": "Common cold"},
    "influenza": {"code": "6142004", "display": "Influenza"},
    "flu": {"code": "6142004", "display": "Influenza"},
    "gastroenteritis": {"code": "25374005", "display": "Gastroenteritis"},
    "diarrhea": {"code": "62315008", "display": "Diarrhea"},
    "vomiting": {"code": "422400008", "display": "Vomiting"},
    "nausea": {"code": "422587007", "display": "Nausea"},
    "dehydration": {"code": "34095006", "display": "Dehydration"},
    "eczema": {"code": "43116000", "display": "Eczema"},
    "atopic dermatitis": {"code": "24079001", "display": "Atopic dermatitis"},
    "rash": {"code": "271807003", "display": "Rash"},
    "allergic rhinitis": {"code": "61582004", "display": "Allergic rhinitis"},
    "conjunctivitis": {"code": "9826008", "display": "Conjunctivitis"},
    "pink eye": {"code": "9826008", "display": "Conjunctivitis"},
    "tonsillitis": {"code": "90176007", "display": "Tonsillitis"},
    "croup": {"code": "71186008", "display": "Croup"},
    "bronchiolitis": {"code": "4120002", "display": "Bronchiolitis"},
    "rsv": {"code": "55735004", "display": "RSV infection"},
    "hand foot and mouth disease": {"code": "266104000", "display": "Hand, foot and mouth disease"},
    "chickenpox": {"code": "38907003", "display": "Varicella"},
    "varicella": {"code": "38907003", "display": "Varicella"},
    "measles": {"code": "14189004", "display": "Measles"},
    "mumps": {"code": "36989005", "display": "Mumps"},
    "whooping cough": {"code": "27836007", "display": "Pertussis"},
    "pertussis": {"code": "27836007", "display": "Pertussis"},
    "impetigo": {"code": "48277006", "display": "Impetigo"},
    "urinary tract infection": {"code": "68566005", "display": "Urinary tract infection"},
    "uti": {"code": "68566005", "display": "Urinary tract infection"},
    "anemia": {"code": "271737000", "display": "Anemia"},
    "iron deficiency anemia": {"code": "87522002", "display": "Iron deficiency anemia"},
    "obesity": {"code": "414916001", "display": "Obesity"},
    "failure to thrive": {"code": "432788009", "display": "Failure to thrive"},
    "jaundice": {"code": "18165001", "display": "Jaundice"},
    "neonatal jaundice": {"code": "387712008", "display": "Neonatal jaundice"},
    "seizure": {"code": "91175000", "display": "Seizure"},
    "febrile seizure": {"code": "41497008", "display": "Febrile seizure"},
    "adhd": {"code": "406506008", "display": "ADHD"},
    "attention deficit hyperactivity disorder": {"code": "406506008", "display": "ADHD"},
    "autism": {"code": "408856003", "display": "Autism spectrum disorder"},
    "autism spectrum disorder": {"code": "408856003", "display": "Autism spectrum disorder"},
    "headache": {"code": "25064002", "display": "Headache"},
    "abdominal pain": {"code": "21522001", "display": "Abdominal pain"},
    "runny nose": {"code": "64531003", "display": "Rhinorrhea"},
    "rhinorrhea": {"code": "64531003", "display": "Rhinorrhea"},
    "nasal congestion": {"code": "68235000", "display": "Nasal congestion"},
    "wheezing": {"code": "56018004", "display": "Wheezing"},
    "shortness of breath": {"code": "267036007", "display": "Shortness of breath"},
    "lethargy": {"code": "214264003", "display": "Lethargy"},
    "irritability": {"code": "55929007", "display": "Irritability"},
    "poor appetite": {"code": "64379006", "display": "Decreased appetite"},
    "decreased appetite": {"code": "64379006", "display": "Decreased appetite"},
    "weight loss": {"code": "89362005", "display": "Weight loss"},
    "tachycardia": {"code": "3424008", "display": "Tachycardia"},
    "tachypnea": {"code": "271823003", "display": "Tachypnea"},
    "erythema": {"code": "444827008", "display": "Erythema"},
    "edema": {"code": "267038008", "display": "Edema"},
    "lymphadenopathy": {"code": "30746006", "display": "Lymphadenopathy"},
    # Procedures & vaccinations
    "vaccination": {"code": "33879002", "display": "Vaccination"},
    "immunization": {"code": "33879002", "display": "Vaccination"},
    "dtap vaccine": {"code": "421245007", "display": "DTaP vaccination"},
    "mmr vaccine": {"code": "38598009", "display": "MMR vaccination"},
    "polio vaccine": {"code": "41088001", "display": "Polio vaccination"},
    "hepatitis b vaccine": {"code": "16584000", "display": "Hepatitis B vaccination"},
    "well child visit": {"code": "410620009", "display": "Well child visit"},
    "growth assessment": {"code": "268560004", "display": "Growth assessment"},
    "developmental screening": {"code": "171241003", "display": "Developmental screening"},
    # Medications
    "amoxicillin": {"code": "372687004", "display": "Amoxicillin"},
    "ibuprofen": {"code": "387207008", "display": "Ibuprofen"},
    "acetaminophen": {"code": "387517004", "display": "Acetaminophen"},
    "paracetamol": {"code": "387517004", "display": "Acetaminophen"},
    "albuterol": {"code": "372897005", "display": "Albuterol"},
    "prednisolone": {"code": "116601002", "display": "Prednisolone"},
    "azithromycin": {"code": "372832002", "display": "Azithromycin"},
    "cetirizine": {"code": "372523007", "display": "Cetirizine"},
    "hydrocortisone": {"code": "396458002", "display": "Hydrocortisone"},
    "oral rehydration": {"code": "243222006", "display": "Oral rehydration therapy"},
}


async def lookup_snomed(term: str) -> Optional[dict]:
    """Look up a SNOMED CT code — protocol first, then fallback dict, then SNOMED browser API."""
    normalized = term.lower().strip()

    # 1. Check protocol-derived lookup first
    protocol_lookup = get_snomed_lookup()
    if normalized in protocol_lookup:
        return protocol_lookup[normalized]

    # Fuzzy match in protocol
    for key, value in protocol_lookup.items():
        if key in normalized or normalized in key:
            return value

    # 2. Check fallback dictionary
    if normalized in SNOMED_FALLBACK:
        return SNOMED_FALLBACK[normalized]

    for key, value in SNOMED_FALLBACK.items():
        if key in normalized or normalized in key:
            return value

    # 3. Query SNOMED browser API for unknown terms
    try:
        async with httpx.AsyncClient() as client:
            resp = await client.get(
                "https://browser.ihtsdotools.org/snowstorm/snomed-ct/browser/MAIN/descriptions",
                params={"term": term, "active": "true", "limit": 1},
                headers={"Accept": "application/json"},
                timeout=5.0,
            )
            if resp.status_code == 200:
                data = resp.json()
                if data.get("items"):
                    item = data["items"][0]
                    return {
                        "code": item["concept"]["conceptId"],
                        "display": item["concept"]["fsn"]["term"].split(" (")[0],
                    }
    except Exception:
        pass
    return None


STRUCTURING_PROMPT_TEMPLATE = """You are a pediatric clinical documentation assistant. Given a raw transcription of a doctor's dictation, extract and structure it into a standard SOAP note format.

{protocol_context}

Return a valid JSON object with this exact structure:
{{
  "patient_info": {{
    "age": "string or null",
    "gender": "string or null",
    "weight": "string or null",
    "name": "string or null"
  }},
  "soap_note": {{
    "subjective": {{
      "chief_complaint": "string",
      "history_of_present_illness": "string",
      "review_of_systems": "string or null",
      "past_medical_history": "string or null",
      "allergies": "string or null",
      "medications": "string or null",
      "immunization_status": "string or null"
    }},
    "objective": {{
      "vital_signs": "string or null",
      "physical_examination": "string",
      "growth_parameters": "string or null"
    }},
    "assessment": {{
      "diagnoses": [
        {{
          "condition": "string",
          "clinical_term": "the standard medical terminology for this condition"
        }}
      ],
      "differential_diagnoses": ["string"]
    }},
    "plan": {{
      "medications": [
        {{
          "name": "string",
          "dosage": "string or null",
          "frequency": "string or null",
          "duration": "string or null"
        }}
      ],
      "procedures": ["string"],
      "follow_up": "string or null",
      "patient_education": "string or null",
      "referrals": "string or null"
    }}
  }},
  "clinical_terms": ["list of all medical/clinical terms mentioned - diagnoses, symptoms, medications, procedures"]
}}

Rules:
- Extract ALL clinical terms you can identify, prioritizing terms from the protocol context above
- Use standard medical terminology for clinical_term fields
- If information is not mentioned, use null
- Pay special attention to: age-appropriate dosing, growth parameters, developmental milestones, immunization status
- Note any red flags mentioned in the dictation
- Return ONLY the JSON object, no markdown, no code blocks"""


def get_structuring_prompt() -> str:
    """Generate the structuring prompt with current protocol context."""
    try:
        ontology = get_protocol_ontology()
        protocol_context = generate_prompt_context(ontology)
    except Exception:
        protocol_context = "# No protocol loaded - extract all clinical terms found."
    return STRUCTURING_PROMPT_TEMPLATE.format(protocol_context=protocol_context)


class StructureRequest(BaseModel):
    transcript: str


@app.post("/api/transcribe")
async def transcribe_audio(audio: UploadFile = File(...)):
    audio_bytes = await audio.read()
    content_type = audio.content_type or "audio/webm"

    try:
        async with httpx.AsyncClient() as client:
            resp = await client.post(
                "https://api.deepgram.com/v1/listen",
                params={
                    "model": "nova-2-medical",
                    "smart_format": "true",
                    "punctuate": "true",
                    "language": "en",
                },
                headers={
                    "Authorization": f"Token {DEEPGRAM_API_KEY}",
                    "Content-Type": content_type,
                },
                content=audio_bytes,
                timeout=30.0,
            )

        if resp.status_code != 200:
            raise HTTPException(status_code=resp.status_code, detail=f"Deepgram error: {resp.text}")

        result = resp.json()
        transcript = result["results"]["channels"][0]["alternatives"][0]["transcript"]
        confidence = result["results"]["channels"][0]["alternatives"][0]["confidence"]

        return {"transcript": transcript, "confidence": confidence}

    except httpx.TimeoutException:
        raise HTTPException(status_code=504, detail="Deepgram request timed out")
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/api/structure")
async def structure_notes(request: StructureRequest):
    if not request.transcript.strip():
        raise HTTPException(status_code=400, detail="Empty transcript")

    try:
        structuring_prompt = get_structuring_prompt()
        response = llm_client.chat.completions.create(
            model=LITELLM_MODEL,
            messages=[
                {"role": "system", "content": structuring_prompt},
                {"role": "user", "content": f"Transcription:\n{request.transcript}"},
            ],
            temperature=0.1,
            max_tokens=4096,
        )

        raw = response.choices[0].message.content.strip()
        if raw.startswith("```"):
            raw = raw.split("\n", 1)[1] if "\n" in raw else raw[3:]
            if raw.endswith("```"):
                raw = raw[:-3]
            raw = raw.strip()

        structured = json.loads(raw)

        # Enrich clinical terms with SNOMED CT codes
        snomed_mappings = []
        clinical_terms = structured.get("clinical_terms", [])

        for dx in structured.get("soap_note", {}).get("assessment", {}).get("diagnoses", []):
            for field in ["condition", "clinical_term"]:
                if dx.get(field) and dx[field] not in clinical_terms:
                    clinical_terms.append(dx[field])

        for med in structured.get("soap_note", {}).get("plan", {}).get("medications", []):
            if med.get("name") and med["name"] not in clinical_terms:
                clinical_terms.append(med["name"])

        seen_codes = set()
        for term in clinical_terms:
            snomed = await lookup_snomed(term)
            if snomed and snomed["code"] not in seen_codes:
                seen_codes.add(snomed["code"])
                snomed_mappings.append({
                    "term": term,
                    "snomed_code": snomed["code"],
                    "snomed_display": snomed["display"],
                    "system": "http://snomed.info/sct",
                })
            elif not snomed:
                snomed_mappings.append({
                    "term": term,
                    "snomed_code": None,
                    "snomed_display": None,
                    "system": "http://snomed.info/sct",
                })

        structured["snomed_mappings"] = snomed_mappings
        return structured

    except json.JSONDecodeError as e:
        raise HTTPException(status_code=500, detail=f"Failed to parse LLM response: {str(e)}")
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/api/health")
async def health():
    return {"status": "ok", "specialization": "Pediatrics"}


@app.get("/api/protocol")
async def get_protocol():
    """Return the current protocol as JSON ontology for graph visualization."""
    try:
        ontology = get_protocol_ontology()
        return ontology.to_dict()
    except FileNotFoundError:
        raise HTTPException(status_code=404, detail="Protocol file not found")
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to parse protocol: {str(e)}")


@app.post("/api/protocol/reload")
async def reload_protocol():
    """Reload the protocol from disk (call after editing the markdown)."""
    try:
        clear_cache()
        ontology = get_protocol_ontology()
        return {
            "status": "reloaded",
            "version": ontology.version,
            "domain": ontology.domain,
            "node_count": len(ontology.nodes),
            "edge_count": len(ontology.edges),
        }
    except FileNotFoundError:
        raise HTTPException(status_code=404, detail="Protocol file not found")
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to reload protocol: {str(e)}")
