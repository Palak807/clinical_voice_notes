# Applying the new PediScribe UI to the local repo

I can read your mounted `clinical-voice-notes` folder but can't write into it, so these are
drop-in replacements. Copy them over:

    repo-update/frontend/src/App.jsx    →  clinical-voice-notes/frontend/src/App.jsx
    repo-update/frontend/src/App.css    →  clinical-voice-notes/frontend/src/App.css
    repo-update/frontend/src/index.css  →  clinical-voice-notes/frontend/src/index.css

No new dependencies. `main.jsx` is unchanged. In `index.html`, change
`<meta name="theme-color" content="#0a0f1a">` to `#f5ead8` so the browser chrome matches.

## What changed

- Organic design system throughout: cream ground, terracotta + sage accents, Caprasimo/Figtree,
  pill buttons, 28px container radii. All values come from tokens in `index.css`.
- Backend wiring untouched: same `POST /api/transcribe` and `POST /api/structure` calls,
  same response shape (`soap_note`, `snomed_mappings`, `patient_info`).
- Transcript is now segmented into timestamped lines. **Timestamps are estimated from word
  position**, since `/api/transcribe` returns plain text — if Deepgram word timings are added to
  the response, replace `segment()` in `App.jsx` with the real offsets.
- Codes render inline as chips against the note text, matched by term string.
- Review drawer for anything unresolved: mappings with no `snomed_code`, and medications that
  fail a weight-based dose check. Candidate lists use `mapping.candidates[]` from the backend if
  present (`{snomed_code, snomed_display, score, note}`); otherwise the clinician gets
  free-text / coder-queue options.
- Dose checks are client-side and deliberately conservative: amoxicillin below 70 mg/kg/day flags
  against the 80–90 mg/kg/day AOM target; acetaminophen above 16 mg/kg/dose flags. Weight comes
  from the editable field in the patient strip (seeded from `patient_info.weight`).
- **Sign & send is disabled while any flag is open** — the note cannot be filed with a guess in it.

## Suggested backend follow-ups

1. Return word-level timestamps from `/api/transcribe` so traceability is real, not estimated.
2. Return `candidates[]` per unmapped term (top-N SNOMED matches with scores) — the drawer already
   renders them.
3. Return `rxnorm` on each medication and `icd10` on each diagnosis; the chips read those fields.
4. Add a `POST /api/sign` that emits the FHIR R4 bundle the toast claims.
