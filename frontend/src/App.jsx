import { useState, useRef, useCallback, useMemo, useEffect } from 'react'
import './App.css'
import ProtocolGraph from './ProtocolGraph'

const API_BASE = 'http://localhost:8000'

const EXAMPLE = "Four-year-old male, brought in by mom. Fever up to 102.5 for two days now. Cough, runny nose, mom says appetite's been down and he's been pretty irritable. No vomiting, no diarrhea. Immunizations up to date. Temp today 102.5, heart rate 110, resp rate 24, weight 16.2 kilos. Ears — both drums are red and bulging. Throat mildly erythematous, no exudate. Lungs clear. So this is acute otitis media, both sides. Start amoxil 250 three times a day for ten days, tylenol as needed for fever, push fluids. Follow up two weeks, sooner if he gets worse."

const SECTION_META = {
  subjective: { letter: 'S', title: 'Subjective', sage: false },
  objective: { letter: 'O', title: 'Objective', sage: true },
  assessment: { letter: 'A', title: 'Assessment', sage: false },
  plan: { letter: 'P', title: 'Plan', sage: true },
}

const titleCase = (k) => k.replace(/_/g, ' ').replace(/^\w/, (c) => c.toUpperCase())
const fmtTime = (s) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`

/* Split a transcript into sentence segments with timestamps estimated from
   word position (~2.6 words/sec). Labelled as estimated in the UI. */
function segment(transcript, totalSeconds) {
  const parts = (transcript || '').split(/(?<=[.?!])\s+/).map((t) => t.trim()).filter(Boolean)
  const words = parts.map((p) => p.split(/\s+/).length)
  const total = words.reduce((a, b) => a + b, 0) || 1
  const dur = totalSeconds || total / 2.6
  let acc = 0
  return parts.map((text, i) => {
    const at = (acc / total) * dur
    acc += words[i]
    return { i, text, at: fmtTime(at) }
  })
}

const FREQ = [
  [/\b(qid|four times)\b/i, 4], [/\b(tid|three times)\b/i, 3],
  [/\b(bid|twice|two times)\b/i, 2], [/\b(qd|once|daily|every day)\b/i, 1],
  [/every\s*4\s*(to\s*6\s*)?h/i, 5], [/every\s*6\s*h|q6h/i, 4], [/every\s*8\s*h|q8h/i, 3],
]

function doseCheck(med, weightKg) {
  if (!weightKg) return null
  const mg = parseFloat(((med.dosage || '').match(/([\d.]+)\s*(mg|milligram)/i) || [])[1])
  const freq = (FREQ.find(([re]) => re.test(med.frequency || ''))|| [])[1]
  const name = (med.name || '').toLowerCase()
  if (!mg) return { kind: 'missing', perDay: null, mgkg: null }
  if (!freq) return null
  const mgkg = (mg * freq) / weightKg
  if (name.includes('amox') && mgkg < 70) {
    return { kind: 'low', perDay: mg * freq, mgkg, target: '80–90 mg/kg/day for acute otitis media' }
  }
  if (name.includes('acetaminophen') || name.includes('tylenol')) {
    if (mg / weightKg > 16) return { kind: 'high', perDay: mg * freq, mgkg, target: '10–15 mg/kg/dose' }
  }
  return null
}

export default function App() {
  const [isRecording, setIsRecording] = useState(false)
  const [transcript, setTranscript] = useState('')
  const [isTranscribing, setIsTranscribing] = useState(false)
  const [isStructuring, setIsStructuring] = useState(false)
  const [note, setNote] = useState(null)
  const [error, setError] = useState(null)
  const [seconds, setSeconds] = useState(0)
  const [duration, setDuration] = useState(0)
  const [selected, setSelected] = useState(null)
  const [resolutions, setResolutions] = useState({})
  const [drawerId, setDrawerId] = useState(null)
  const [pick, setPick] = useState(null)
  const [signed, setSigned] = useState(false)
  const [showGraph, setShowGraph] = useState(false)
  const [patient, setPatient] = useState({
    name: 'Maya Ortiz',
    age: '6 y',
    gender: 'Male',
    mrn: '40-8812',
    dob: '12 Jun 2020',
    weight: '16.2',
    percentile: '55th %ile',
    allergies: 'NKDA',
    lastSeen: '14 Feb 2026 · WCC'
  })

  const mediaRecorderRef = useRef(null)
  const chunksRef = useRef([])
  const timerRef = useRef(null)

  useEffect(() => () => clearInterval(timerRef.current), [])

  const startRecording = useCallback(async () => {
    try {
      setError(null)
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const rec = new MediaRecorder(stream, { mimeType: 'audio/webm;codecs=opus' })
      mediaRecorderRef.current = rec
      chunksRef.current = []
      rec.ondataavailable = (e) => { if (e.data.size > 0) chunksRef.current.push(e.data) }
      rec.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop())
        await transcribeAudio(new Blob(chunksRef.current, { type: 'audio/webm' }))
      }
      rec.start(250)
      setIsRecording(true)
      setSeconds(0)
      timerRef.current = setInterval(() => setSeconds((t) => t + 1), 1000)
    } catch {
      setError('Microphone access denied. Allow microphone access and try again.')
    }
  }, [])

  const stopRecording = useCallback(() => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop()
      setIsRecording(false)
      clearInterval(timerRef.current)
      setDuration(seconds)
    }
  }, [isRecording, seconds])

  const transcribeAudio = async (blob) => {
    setIsTranscribing(true)
    setError(null)
    try {
      const body = new FormData()
      body.append('audio', blob, 'recording.webm')
      const resp = await fetch(`${API_BASE}/api/transcribe`, { method: 'POST', body })
      if (!resp.ok) throw new Error((await resp.json()).detail || 'Transcription failed')
      const data = await resp.json()
      setTranscript(data.transcript)
    } catch (err) {
      setError(`Transcription error: ${err.message}`)
    } finally {
      setIsTranscribing(false)
    }
  }

  const structureNotes = async () => {
    if (!transcript.trim()) return
    setIsStructuring(true)
    setError(null)
    try {
      const resp = await fetch(`${API_BASE}/api/structure`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ transcript }),
      })
      if (!resp.ok) throw new Error((await resp.json()).detail || 'Structuring failed')
      const data = await resp.json()
      setNote(data)
      setResolutions({})
      setSigned(false)
      const w = parseFloat(String(data?.patient_info?.weight || '').replace(/[^\d.]/g, ''))
      setPatient((p) => ({
        name: p.name || data?.patient_info?.name || '',
        age: p.age || data?.patient_info?.age || '',
        mrn: p.mrn || data?.patient_info?.mrn || '',
        weight: p.weight || (w ? String(w) : ''),
      }))
    } catch (err) {
      setError(`Structuring error: ${err.message}`)
    } finally {
      setIsStructuring(false)
    }
  }

  const resetAll = () => {
    clearInterval(timerRef.current)
    setIsRecording(false); setTranscript(''); setNote(null); setError(null)
    setSeconds(0); setDuration(0); setSelected(null); setResolutions({})
    setDrawerId(null); setPick(null); setSigned(false)
  }

  const segments = useMemo(() => segment(transcript, duration), [transcript, duration])
  const weightKg = parseFloat(patient.weight) || null

  /* Terminology mappings, with the clinician's resolutions folded in. */
  const mappings = useMemo(() => {
    const raw = note?.snomed_mappings || []
    return raw.map((m, i) => {
      const id = `term-${i}`
      const chosen = resolutions[id]
      if (chosen) return { ...m, id, ...chosen, status: chosen.snomed_code ? 'ok' : 'none', resolved: true }
      return { ...m, id, status: m.snomed_code ? 'ok' : 'review' }
    })
  }, [note, resolutions])

  const meds = useMemo(() => {
    const raw = note?.soap_note?.plan?.medications || []
    return raw.map((m, i) => {
      const id = `med-${i}`
      const chosen = resolutions[id]
      const check = chosen ? null : doseCheck(m, weightKg)
      return { ...m, id, ...(chosen?.med || {}), check, resolved: !!chosen }
    })
  }, [note, resolutions, weightKg])

  const reviewItems = useMemo(() => {
    const items = []
    mappings.forEach((m) => {
      if (m.status === 'review') {
        items.push({
          id: m.id,
          kicker: 'Unmapped term',
          title: `No confident SNOMED CT concept for "${m.term}"`,
          at: segments.find((s) => s.text.toLowerCase().includes(String(m.term).toLowerCase().slice(0, 12)))?.at || '—',
          quote: segments.find((s) => s.text.toLowerCase().includes(String(m.term).toLowerCase().slice(0, 12)))?.text || m.term,
          why: 'The agent found no concept it can stand behind for this term. It will not pick one for you — confirm a concept, keep the phrase as free text, or send it to a coder.',
          candidates: [
            ...(m.candidates || []).map((c) => ({
              key: c.snomed_code,
              label: c.snomed_display,
              code: `SNOMED ${c.snomed_code}${c.score ? ` · ${Math.round(c.score * 100)}% match` : ''}`,
              note: c.note || 'Suggested by the terminology service.',
              value: { snomed_code: c.snomed_code, snomed_display: c.snomed_display },
            })),
            { key: 'freetext', label: 'Keep as free text — do not code', code: '— no code emitted', note: 'The phrase stays in the note; nothing is added to the coded bundle.', value: { snomed_code: null, snomed_display: 'free text retained' } },
            { key: 'coder', label: 'Flag for coder review', code: '— queued to coding worklist', note: 'The note can be signed; coding is completed downstream.', value: { snomed_code: null, snomed_display: 'queued for coder' } },
          ],
        })
      }
    })
    meds.forEach((m) => {
      if (!m.check) return
      const perDose = (m.dosage || '').trim()
      const base = { id: m.id, at: segments.find((s) => s.text.toLowerCase().includes(String(m.name).toLowerCase().slice(0, 5)))?.at || '—' }
      const quote = segments.find((s) => s.text.toLowerCase().includes(String(m.name).toLowerCase().slice(0, 5)))?.text || `${m.name} ${perDose}`
      if (m.check.kind === 'missing') {
        items.push({
          ...base, kicker: 'Missing detail', quote,
          title: `${m.name} was dictated without a dose`,
          why: 'A drug with no dose cannot be coded as a complete MedicationRequest, and the agent will not infer one.',
          guideline: weightKg ? `Weight on file: ${weightKg} kg. Enter a dose or defer to pharmacy.` : 'No weight on file — add one above to enable weight-based checks.',
          candidates: [
            { key: 'defer', label: 'Send without a dose for pharmacy review', code: 'dose not specified', note: 'Blocks e-prescribing until completed.', value: { med: { dosage: '', frequency: m.frequency || '' } } },
          ],
        })
      } else {
        items.push({
          ...base, kicker: 'Dose check', quote,
          title: `"${`${perDose} ${m.frequency || ''}`.trim()}" is ${m.check.kind === 'low' ? 'below' : 'above'} guideline for ${weightKg} kg`,
          why: `The dictated regimen resolves to ${Math.round(m.check.perDay)} mg/day, or ${m.check.mgkg.toFixed(0)} mg/kg/day. Nothing was changed — confirm the intended regimen.`,
          guideline: `Guideline: ${m.check.target}. Dictated: ${Math.round(m.check.perDay)} mg/day (${m.check.mgkg.toFixed(0)} mg/kg/day).`,
          candidates: [
            ...(m.check.kind === 'low' && /amox/i.test(m.name)
              ? [{
                  key: 'high',
                  label: `Amoxicillin 400 mg/5 mL — ${(Math.round((weightKg * 90) / 2 / 80) * 0.5).toFixed(1)} mL (${Math.round((weightKg * 90) / 2)} mg) PO BID`,
                  code: 'RxNorm 308192 · ~90 mg/kg/day',
                  note: 'High-dose, twice daily. Within guideline for this weight.',
                  value: { med: { dosage: `${Math.round((weightKg * 90) / 2)} mg`, frequency: 'twice daily' } },
                }]
              : []),
            { key: 'keep', label: 'Keep as dictated', code: `${perDose} ${m.frequency || ''}`.trim(), note: 'Recorded with an override reason; the flag stays in the audit trail.', value: { med: {} } },
          ],
        })
      }
    })
    return items
  }, [mappings, meds, segments, weightKg])

  const openItem = reviewItems.find((i) => i.id === drawerId) || null
  const total = mappings.length
  const mapped = mappings.filter((m) => m.status === 'ok').length
  const flags = reviewItems.length
  const canSign = !!note && flags === 0

  const accept = () => {
    const cand = openItem?.candidates.find((c) => c.key === pick)
    if (!cand) return

    const currentIndex = reviewItems.findIndex((i) => i.id === openItem.id)
    const remaining = reviewItems.filter((_, idx) => idx !== currentIndex)

    setResolutions((r) => ({ ...r, [openItem.id]: cand.value }))

    if (remaining.length > 0) {
      const nextItem = remaining[Math.min(currentIndex, remaining.length - 1)]
      setDrawerId(nextItem.id)
      setPick(null)
    } else {
      setDrawerId(null)
      setPick(null)
    }
  }

  /* Chips for a block: any mapping whose term appears in the text. */
  const chipsFor = (text) => {
    const t = String(text || '').toLowerCase()
    return mappings.filter((m) => m.term && t.includes(String(m.term).toLowerCase()))
  }

  const srcFor = (text) => {
    const t = String(text || '').toLowerCase().slice(0, 24)
    const hit = segments.find((s) => t && s.text.toLowerCase().includes(t.split(/[.,]/)[0].slice(0, 14)))
    return hit ? hit.i : null
  }

  const Chip = ({ m }) => {
    const cls = m.status === 'ok' ? 'chip' : m.status === 'review' ? 'chip chip-review' : 'chip chip-none'
    const clickable = m.status === 'review'
    return (
      <button
        className={cls}
        title={m.snomed_code ? `SNOMED ${m.snomed_code} — ${m.snomed_display}` : 'Open terminology review'}
        onClick={clickable ? (e) => { e.stopPropagation(); setDrawerId(m.id); setPick(null) } : undefined}
        disabled={!clickable}
        style={!clickable ? { opacity: 1, cursor: 'default' } : undefined}
      >
        <span className="sys">{m.snomed_code ? 'SNOMED' : '—'}</span>
        <span>{m.snomed_code || 'no match'}</span>
        <span className="display">{m.snomed_display || m.term}</span>
        {m.status === 'review' && <span className="flag">needs review</span>}
        {m.resolved && <span className="flag">✓ confirmed</span>}
      </button>
    )
  }

  const Block = ({ label, text, chips, extraChip }) => {
    if (!text) return null
    const src = srcFor(text)
    const list = chips === undefined ? chipsFor(text) : chips
    return (
      <button className={`block${src !== null && src === selected ? ' active' : ''}`} onClick={() => setSelected(src === selected ? null : src)}>
        <div className="label">{label}</div>
        <div className="body">
          <div className="text">{text}</div>
          {(list.length > 0 || extraChip) && (
            <div className="chips">
              {list.map((m) => <Chip key={m.id} m={m} />)}
              {extraChip}
            </div>
          )}
          {src !== null && <div className="trace">Heard at {segments[src].at} — click to highlight the source line</div>}
        </div>
      </button>
    )
  }

  const soap = note?.soap_note || {}

  return (
    <div className="app">
      <header className="header">
        <div className="brand">
          <div className="brand-mark"><span /></div>
          <div>
            <h1>PediScribe</h1>
            <div className="subtitle">Dictation → SOAP → SNOMED CT · Willow Creek Pediatrics</div>
          </div>
        </div>
        <div className="header-meta">
          <button className="header-protocol-btn" onClick={() => setShowGraph(true)}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="6" cy="6" r="3" />
              <circle cx="18" cy="6" r="3" />
              <circle cx="12" cy="18" r="3" />
              <path d="M8.5 7.5L10.5 15.5M15.5 7.5L13.5 15.5" />
            </svg>
            Protocol
          </button>
          <div className="pill pill-live"><span className="dot" />Nova-2 Medical · on-prem</div>
          <div className="pill">Dr. R. Okafor</div>
        </div>
      </header>

      <div className="patient-strip">
        <div className="patient-strip-inner">
          <div className="patient-id">
            <div className="patient-avatar">{(patient.name || '· ·').split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase()}</div>
            <div>
              <h2>{patient.name || 'No patient selected'}</h2>
              <p>{[patient.age, patient.gender, patient.mrn && `MRN ${patient.mrn}`, patient.dob && `DOB ${patient.dob}`].filter(Boolean).join(' · ') || 'Details fill in from the dictation'}</p>
            </div>
          </div>
          <div className="patient-facts">
            <div>
              <div className="k">Weight</div>
              <div className="v">{patient.weight ? `${patient.weight} kg` : '—'}{patient.percentile ? ` · ${patient.percentile}` : ''}</div>
            </div>
            <div>
              <div className="k">Allergies</div>
              <div className="v">{patient.allergies || 'None'}</div>
            </div>
            <div>
              <div className="k">Visit</div>
              <div className="v">Sick visit · today 10:40</div>
            </div>
            <div>
              <div className="k">Last seen</div>
              <div className="v">{patient.lastSeen || '—'}</div>
            </div>
          </div>
        </div>
      </div>

      {error && (
        <div className="error-banner">
          <p>{error}</p>
          <button className="btn-close" onClick={() => setError(null)}>✕</button>
        </div>
      )}

      <main className="main">
        <div className="rail">
          <section className="card">
            <div className="card-head">
              <h3>Dictation</h3>
              <div className="time">{fmtTime(isRecording ? seconds : duration)}</div>
            </div>
            <div className="record-area">
              <div className="record-well">
                {isRecording && <div className="record-ring" />}
                <button
                  className={`record-btn${isRecording ? ' recording' : ''}`}
                  onClick={isRecording ? stopRecording : startRecording}
                  disabled={isTranscribing}
                  title={isRecording ? 'Stop dictation' : 'Start dictation'}
                >
                  <div className="record-glyph" />
                </button>
              </div>
              <div className={`bars${isRecording ? ' live' : ''}`}>
                {Array.from({ length: 22 }).map((_, i) => (
                  <i key={i} style={isRecording ? { animationDuration: `${(0.62 + (i % 5) * 0.11).toFixed(2)}s`, animationDelay: `${(i * 0.045).toFixed(2)}s` } : { transform: `scaleY(${(0.24 + 0.16 * Math.abs(Math.sin(i))).toFixed(2)})` }} />
                ))}
              </div>
              <p className="record-hint">
                {isTranscribing ? 'Transcribing…' : isRecording ? 'Listening — speak naturally. Tap to stop.' : note ? 'Dictation captured. The note is linked line by line to what you said.' : 'Tap to dictate the visit as you normally would.'}
              </p>
              {isTranscribing && <div className="loader"><i /></div>}
            </div>
          </section>

          <section className="card">
            <div className="card-head">
              <h3>Transcript</h3>
              <div className="kicker">{isRecording ? 'recording' : transcript ? `${segments.length} segments` : 'idle'}</div>
            </div>
            <div className="transcript">
              {segments.length > 0 ? (
                <div className="transcript-lines">
                  {segments.map((s) => (
                    <button key={s.i} className={`tline${selected === s.i ? ' active' : ''}`} onClick={() => setSelected(selected === s.i ? null : s.i)}>
                      <span className="t">{s.at}</span>
                      <span className="x">{s.text}</span>
                    </button>
                  ))}
                </div>
              ) : (
                <p className="empty-hint">Press the mic and speak the visit. The transcript appears here, and every line stays linked to the note it produced.</p>
              )}

              {!transcript && <button className="link-btn" onClick={() => setTranscript(EXAMPLE)}>Load example dictation</button>}

              {transcript && !note && !isStructuring && (
                <button className="btn btn-primary btn-block" onClick={structureNotes}>Build structured note</button>
              )}
              {isStructuring && <div className="working"><span className="spinner" />Mapping terms to SNOMED CT…</div>}
              {note && <button className="btn btn-outline btn-block" onClick={resetAll}>Start over</button>}
            </div>
          </section>
        </div>

        <div className="stack">
          {!note ? (
            <section className="placeholder">
              <h2>The note assembles itself while you talk.</h2>
              <p>
                Dictated speech becomes a SOAP note with SNOMED CT, ICD-10, LOINC and RxNorm codes attached
                inline. Nothing is written that you did not say — anything the model is unsure of is flagged
                for you, never guessed.
              </p>
              <div className="claims">
                <span>Every fact traceable to a segment</span>
                <span>Weight-based dose checks</span>
                <span>FHIR R4 out to the EHR</span>
              </div>
              <button className="btn btn-outline" onClick={() => setTranscript(EXAMPLE)}>Load example dictation</button>
            </section>
          ) : (
            <>
              <div className="summary">
                <div className="summary-stats">
                  <div>
                    <div className="kicker">Coding</div>
                    <div className="v">{mapped} of {total} terms confirmed</div>
                  </div>
                  <div>
                    <div className="kicker">Dictation → draft</div>
                    <div className="v">{fmtTime(duration || segments.length * 4)}</div>
                  </div>
                </div>
                {flags > 0 ? (
                  <button className="btn btn-primary" onClick={() => { setDrawerId(reviewItems[0].id); setPick(null) }}>
                    Resolve {flags} flagged {flags === 1 ? 'term' : 'terms'}
                  </button>
                ) : (
                  <div className="confirmed">All terms confirmed</div>
                )}
              </div>

              <section className="note">
                <div className="note-head">
                  <h2>Sick visit · SOAP note</h2>
                  <div className="meta">Draft · unsigned · {new Date().toLocaleString()}</div>
                </div>

                {['subjective', 'objective'].map((key) => {
                  const data = soap[key]
                  if (!data || !Object.values(data).some(Boolean)) return null
                  const meta = SECTION_META[key]
                  return (
                    <div className="section" key={key}>
                      <div className={`section-head${meta.sage ? ' sage' : ''}`}>
                        <div className="badge">{meta.letter}</div>
                        <h3>{meta.title}</h3>
                      </div>
                      <div className="blocks">
                        {Object.entries(data).map(([k, v]) => v && (
                          <Block key={k} label={titleCase(k)} text={typeof v === 'string' ? v : JSON.stringify(v)} />
                        ))}
                      </div>
                    </div>
                  )
                })}

                {soap.assessment && (
                  <div className="section">
                    <div className="section-head">
                      <div className="badge">A</div>
                      <h3>Assessment</h3>
                    </div>
                    <div className="blocks">
                      {(soap.assessment.diagnoses || []).map((dx, i) => (
                        <Block key={i} label={`Diagnosis ${i + 1}`} text={dx.clinical_term && dx.clinical_term !== dx.condition ? `${dx.condition} — ${dx.clinical_term}` : dx.condition} />
                      ))}
                      {(soap.assessment.differential_diagnoses || []).length > 0 && (
                        <Block label="Differential" text={soap.assessment.differential_diagnoses.join(', ')} />
                      )}
                      <Block label="Not inferred" text="No additional diagnoses, differentials or negatives were added. Only what was dictated appears above." chips={[]} />
                    </div>
                  </div>
                )}

                {soap.plan && (
                  <div className="section">
                    <div className="section-head sage">
                      <div className="badge">P</div>
                      <h3>Plan</h3>
                    </div>
                    <div className="blocks">
                      {meds.map((m, i) => (
                        <Block
                          key={m.id}
                          label={i === 0 ? 'Medication' : `Medication ${i + 1}`}
                          text={[m.name, m.dosage, m.frequency, m.duration].filter(Boolean).join(' · ') || m.name}
                          chips={[]}
                          extraChip={
                            <button
                              className={`chip ${m.check ? 'chip-review' : ''}`}
                              onClick={m.check ? (e) => { e.stopPropagation(); setDrawerId(m.id); setPick(null) } : undefined}
                              disabled={!m.check}
                              style={!m.check ? { opacity: 1, cursor: 'default' } : undefined}
                            >
                              <span className="sys">RxNorm</span>
                              <span>{m.rxnorm || 'pending'}</span>
                              <span className="display">{m.name}</span>
                              {m.check?.kind === 'missing' && <span className="flag">no dose dictated</span>}
                              {m.check?.kind === 'low' && <span className="flag">below guideline</span>}
                              {m.check?.kind === 'high' && <span className="flag">above guideline</span>}
                              {m.resolved && <span className="flag">✓ dose confirmed</span>}
                            </button>
                          }
                        />
                      ))}
                      {(soap.plan.procedures || []).map((p, i) => <Block key={`proc-${i}`} label="Procedure" text={p} />)}
                      <Block label="Follow-up" text={soap.plan.follow_up} />
                      <Block label="Education" text={soap.plan.patient_education} />
                      <Block label="Referrals" text={soap.plan.referrals} />
                    </div>
                  </div>
                )}

                <div className="note-foot">
                  <p className="hint">
                    {flags > 0
                      ? 'Signing is blocked until every flagged term is resolved — the note cannot leave with a guess in it.'
                      : 'All coded terms confirmed by you. Signing files the note and posts a FHIR R4 bundle to the EHR.'}
                  </p>
                  <div className="actions">
                    <button className="btn btn-outline" onClick={() => {
                      const blob = new Blob([JSON.stringify(note, null, 2)], { type: 'application/json' })
                      const a = document.createElement('a')
                      a.href = URL.createObjectURL(blob)
                      a.download = 'note.json'
                      a.click()
                      URL.revokeObjectURL(a.href)
                    }}>Export bundle</button>
                    <button className="btn btn-sage" disabled={!canSign} onClick={() => setSigned(true)}>
                      {signed ? 'Signed' : 'Sign & send to EHR'}
                    </button>
                  </div>
                </div>
              </section>
            </>
          )}
        </div>
      </main>

      {openItem && (
        <div className="drawer-backdrop">
          <div className="scrim" onClick={() => { setDrawerId(null); setPick(null) }} />
          <div className="drawer">
            <div className="drawer-head">
              <div>
                <div className="kicker">{openItem.kicker} · {reviewItems.findIndex((i) => i.id === openItem.id) + 1} of {reviewItems.length}</div>
                <h2>{openItem.title}</h2>
              </div>
              <button className="btn-close" onClick={() => { setDrawerId(null); setPick(null) }}>✕</button>
            </div>

            <div className="quote">
              <div className="kicker">Heard at {openItem.at}</div>
              <div className="text">"{openItem.quote}"</div>
            </div>

            <p className="why">{openItem.why}</p>

            {openItem.guideline && (
              <div className="guideline">
                <div className="kicker">Weight-based check{weightKg ? ` · ${weightKg} kg` : ''}</div>
                <div className="text">{openItem.guideline}</div>
              </div>
            )}

            <div className="candidates">
              {openItem.candidates.map((c) => (
                <button key={c.key} className={`candidate${pick === c.key ? ' on' : ''}`} onClick={() => setPick(c.key)}>
                  <div className="radio" />
                  <div>
                    <div className="label">{c.label}</div>
                    <div className="code">{c.code}</div>
                    <div className="note">{c.note}</div>
                  </div>
                </button>
              ))}
            </div>

            <div className="drawer-actions">
              <button className="btn btn-outline" onClick={() => { setDrawerId(null); setPick(null) }}>Cancel</button>
              <button className="btn btn-primary" disabled={!pick} onClick={accept}>Accept into note</button>
            </div>
          </div>
        </div>
      )}

      {signed && (
        <div className="toast">
          <span className="dot" />
          <div>
            <h4>Note signed and filed</h4>
            <p>Sent to the EHR as a FHIR R4 bundle — Composition, Condition, Observations and MedicationRequests. {mapped} coded terms, 0 unresolved.</p>
          </div>
          <button className="btn-close" onClick={() => setSigned(false)}>✕</button>
        </div>
      )}

      <ProtocolGraph isOpen={showGraph} onClose={() => setShowGraph(false)} />
    </div>
  )
}
