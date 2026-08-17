# Pediatric Clinical Protocol

> version: 1.0
> domain: pediatrics
> author: clinical-team

---

## Symptoms

### Fever
- snomed: 386661006
- display: Fever
- suggests: [Acute Otitis Media, Upper Respiratory Infection, Streptococcal Pharyngitis, Pneumonia, Urinary Tract Infection, Gastroenteritis]
- red_flags: [age < 3 months, temp > 104F, lethargy, rash]

### Cough
- snomed: 49727002
- display: Cough
- suggests: [Upper Respiratory Infection, Bronchitis, Pneumonia, Asthma, Croup, Bronchiolitis]
- qualifiers: [productive, dry, barking, nocturnal]

### Runny Nose
- snomed: 64531003
- display: Rhinorrhea
- suggests: [Upper Respiratory Infection, Allergic Rhinitis, Common Cold]

### Ear Pain
- snomed: 16001004
- display: Otalgia
- suggests: [Acute Otitis Media, Otitis Externa]

### Sore Throat
- snomed: 162397003
- display: Sore throat
- suggests: [Streptococcal Pharyngitis, Viral Pharyngitis, Tonsillitis]

### Vomiting
- snomed: 422400008
- display: Vomiting
- suggests: [Gastroenteritis, Appendicitis, Meningitis]
- red_flags: [bilious, projectile in infant, with headache]

### Diarrhea
- snomed: 62315008
- display: Diarrhea
- suggests: [Gastroenteritis, Food Poisoning]
- red_flags: [bloody, severe dehydration]

### Abdominal Pain
- snomed: 21522001
- display: Abdominal pain
- suggests: [Gastroenteritis, Appendicitis, Constipation, UTI]
- red_flags: [RLQ tenderness, rebound, guarding]

### Wheezing
- snomed: 56018004
- display: Wheezing
- suggests: [Asthma, Bronchiolitis, Reactive Airway Disease]

### Rash
- snomed: 271807003
- display: Rash
- suggests: [Viral Exanthem, Eczema, Allergic Reaction, Hand Foot Mouth Disease]
- red_flags: [petechial, purpuric, with fever]

### Irritability
- snomed: 55929007
- display: Irritability
- suggests: [Otitis Media, Teething, Occult Infection]
- context: especially in preverbal children

### Decreased Appetite
- snomed: 64379006
- display: Decreased appetite
- suggests: [Viral Infection, Streptococcal Pharyngitis, Otitis Media]

### Nasal Congestion
- snomed: 68235000
- display: Nasal congestion
- suggests: [Upper Respiratory Infection, Allergic Rhinitis, Sinusitis]

### Lethargy
- snomed: 214264003
- display: Lethargy
- red_flags: [always concerning, evaluate urgently]
- suggests: [Sepsis, Meningitis, Severe Dehydration]

---

## Diagnoses

### Acute Otitis Media
- snomed: 3110003
- display: Acute otitis media
- icd10: H66.90
- criteria:
  - Acute onset of symptoms
  - Middle ear effusion (bulging TM, limited mobility, air-fluid level)
  - Signs of middle ear inflammation (erythema, otalgia)
- typical_symptoms: [Fever, Ear Pain, Irritability, Decreased Appetite]
- exam_findings: [Bulging tympanic membrane, Erythematous TM, Decreased TM mobility]
- treated_by: [Amoxicillin, Amoxicillin-Clavulanate]
- workup: [Otoscopic examination]
- follow_up: 2-3 weeks or sooner if worsening

### Bilateral Otitis Media
- snomed: 194281003
- display: Bilateral otitis media
- icd10: H66.93
- parent: Acute Otitis Media
- severity: moderate-severe
- treated_by: [Amoxicillin, Amoxicillin-Clavulanate]

### Upper Respiratory Infection
- snomed: 54150009
- display: Upper respiratory infection
- icd10: J06.9
- alias: [URI, Common Cold]
- typical_symptoms: [Cough, Runny Nose, Nasal Congestion, Fever, Sore Throat]
- exam_findings: [Nasal congestion, Clear rhinorrhea, Mild pharyngeal erythema]
- treated_by: [Supportive Care]
- workup: [None typically required]
- follow_up: As needed

### Streptococcal Pharyngitis
- snomed: 43878008
- display: Streptococcal pharyngitis
- icd10: J02.0
- alias: [Strep Throat]
- typical_symptoms: [Sore Throat, Fever, Decreased Appetite]
- exam_findings: [Tonsillar exudate, Anterior cervical lymphadenopathy, Palatal petechiae]
- absence_of: [Cough, Runny Nose]
- treated_by: [Amoxicillin, Penicillin VK, Azithromycin]
- workup: [Rapid strep test, Throat culture]
- follow_up: 48-72 hours if not improving

### Asthma
- snomed: 195967001
- display: Asthma
- icd10: J45.909
- typical_symptoms: [Cough, Wheezing, Shortness of Breath]
- triggers: [URI, Exercise, Allergens, Cold air]
- exam_findings: [Wheezing, Prolonged expiratory phase, Retractions]
- treated_by: [Albuterol, Inhaled Corticosteroids, Prednisolone]
- workup: [Peak flow, Spirometry if > 5 years]

### Bronchiolitis
- snomed: 4120002
- display: Bronchiolitis
- icd10: J21.9
- age_range: < 2 years
- typical_symptoms: [Cough, Wheezing, Runny Nose, Fever]
- exam_findings: [Wheezing, Crackles, Tachypnea, Retractions]
- treated_by: [Supportive Care, Nasal Suctioning]
- workup: [RSV testing if indicated]
- red_flags: [Apnea, Severe respiratory distress, Poor feeding, Oxygen requirement]

### Gastroenteritis
- snomed: 25374005
- display: Gastroenteritis
- icd10: K52.9
- typical_symptoms: [Vomiting, Diarrhea, Abdominal Pain, Fever]
- exam_findings: [Mild abdominal tenderness, Signs of dehydration]
- treated_by: [Oral Rehydration, Ondansetron]
- workup: [Stool studies if bloody/prolonged]
- red_flags: [Severe dehydration, Bloody stool, Bilious vomiting]

### Pneumonia
- snomed: 233604007
- display: Pneumonia
- icd10: J18.9
- typical_symptoms: [Cough, Fever, Shortness of Breath]
- exam_findings: [Crackles, Decreased breath sounds, Tachypnea, Retractions]
- treated_by: [Amoxicillin, Azithromycin, Amoxicillin-Clavulanate]
- workup: [Chest X-ray]
- follow_up: 48-72 hours, repeat CXR in 4-6 weeks if indicated

### Croup
- snomed: 71186008
- display: Croup
- icd10: J05.0
- alias: [Laryngotracheobronchitis]
- typical_symptoms: [Barking Cough, Stridor, Hoarseness]
- exam_findings: [Inspiratory stridor, Barking cough, Hoarse voice]
- treated_by: [Dexamethasone, Nebulized Epinephrine]
- workup: [Clinical diagnosis, Neck X-ray if atypical]

### Allergic Rhinitis
- snomed: 61582004
- display: Allergic rhinitis
- icd10: J30.9
- typical_symptoms: [Runny Nose, Nasal Congestion, Sneezing, Itchy Eyes]
- exam_findings: [Pale boggy turbinates, Clear rhinorrhea, Allergic shiners]
- treated_by: [Cetirizine, Loratadine, Intranasal Corticosteroids]
- workup: [Allergy testing if indicated]

### Eczema
- snomed: 43116000
- display: Eczema
- icd10: L30.9
- alias: [Atopic Dermatitis]
- typical_symptoms: [Rash, Itching, Dry Skin]
- exam_findings: [Erythematous patches, Lichenification, Excoriations]
- distribution: [Flexural surfaces, Face in infants]
- treated_by: [Emollients, Topical Corticosteroids, Antihistamines]

### Urinary Tract Infection
- snomed: 68566005
- display: Urinary tract infection
- icd10: N39.0
- alias: [UTI]
- typical_symptoms: [Fever, Abdominal Pain, Dysuria, Frequency]
- exam_findings: [Suprapubic tenderness, CVA tenderness if pyelo]
- treated_by: [Cephalexin, Trimethoprim-Sulfamethoxazole, Cefixime]
- workup: [Urinalysis, Urine culture]
- follow_up: Renal ultrasound for first febrile UTI

### Conjunctivitis
- snomed: 9826008
- display: Conjunctivitis
- icd10: H10.9
- alias: [Pink Eye]
- typical_symptoms: [Red Eye, Eye Discharge, Eye Itching]
- exam_findings: [Conjunctival injection, Discharge, Normal pupil/vision]
- treated_by: [Erythromycin Ophthalmic, Polymyxin-Trimethoprim]
- workup: [Clinical diagnosis]

---

## Medications

### Amoxicillin
- snomed: 372687004
- rxnorm: 723
- display: Amoxicillin
- class: Antibiotic
- dosing:
  - standard: 40-50 mg/kg/day divided TID
  - high_dose: 80-90 mg/kg/day divided BID (for AOM)
  - max: 3000 mg/day
- duration: 10 days (AOM), 5-7 days (other)
- treats: [Acute Otitis Media, Streptococcal Pharyngitis, Pneumonia]
- contraindicated_if: [Penicillin allergy]
- formulations: [125mg/5mL, 250mg/5mL, 400mg/5mL]

### Amoxicillin-Clavulanate
- snomed: 89519006
- rxnorm: 7984
- display: Amoxicillin-Clavulanate
- alias: [Augmentin]
- class: Antibiotic
- dosing:
  - standard: 25-45 mg/kg/day of amoxicillin component divided BID
  - high_dose: 90 mg/kg/day divided BID
- treats: [Acute Otitis Media, Pneumonia, Sinusitis]
- use_when: Treatment failure with amoxicillin, recent antibiotic use
- contraindicated_if: [Penicillin allergy]

### Azithromycin
- snomed: 372832002
- rxnorm: 18631
- display: Azithromycin
- alias: [Zithromax, Z-pack]
- class: Antibiotic
- dosing:
  - standard: 10 mg/kg day 1, then 5 mg/kg days 2-5
  - max: 500 mg day 1, 250 mg days 2-5
- treats: [Streptococcal Pharyngitis, Pneumonia]
- use_when: Penicillin allergy
- contraindicated_if: [Macrolide allergy, QT prolongation]

### Acetaminophen
- snomed: 387517004
- rxnorm: 161
- display: Acetaminophen
- alias: [Tylenol, Paracetamol]
- class: Analgesic/Antipyretic
- dosing:
  - standard: 10-15 mg/kg/dose every 4-6 hours
  - max_dose: 15 mg/kg/dose
  - max_daily: 75 mg/kg/day or 4000 mg/day
- treats: [Fever, Pain]
- contraindicated_if: [Liver disease]
- formulations: [160mg/5mL]

### Ibuprofen
- snomed: 387207008
- rxnorm: 5640
- display: Ibuprofen
- alias: [Advil, Motrin]
- class: NSAID
- dosing:
  - standard: 5-10 mg/kg/dose every 6-8 hours
  - max_dose: 10 mg/kg/dose
  - max_daily: 40 mg/kg/day or 2400 mg/day
- age_restriction: > 6 months
- treats: [Fever, Pain, Inflammation]
- contraindicated_if: [Renal disease, GI bleeding, Aspirin allergy]
- formulations: [100mg/5mL]

### Albuterol
- snomed: 372897005
- rxnorm: 435
- display: Albuterol
- class: Bronchodilator
- dosing:
  - nebulizer: 2.5 mg every 4-6 hours PRN
  - mdi: 2-4 puffs every 4-6 hours PRN
- treats: [Asthma, Wheezing, Reactive Airway Disease]
- contraindicated_if: [Hypersensitivity]

### Prednisolone
- snomed: 116601002
- rxnorm: 8638
- display: Prednisolone
- alias: [Orapred, Prelone]
- class: Corticosteroid
- dosing:
  - asthma_exacerbation: 1-2 mg/kg/day for 3-5 days
  - max: 60 mg/day
- treats: [Asthma Exacerbation, Croup]
- formulations: [15mg/5mL]

### Dexamethasone
- snomed: 372584003
- rxnorm: 3264
- display: Dexamethasone
- class: Corticosteroid
- dosing:
  - croup: 0.6 mg/kg x 1 dose
  - max: 16 mg
- treats: [Croup]
- formulations: [0.5mg/5mL, 1mg/mL]

### Cetirizine
- snomed: 372523007
- rxnorm: 20610
- display: Cetirizine
- alias: [Zyrtec]
- class: Antihistamine
- dosing:
  - 6mo-2yr: 2.5 mg daily
  - 2-6yr: 2.5-5 mg daily
  - ">6yr": 5-10 mg daily
- treats: [Allergic Rhinitis, Urticaria, Eczema]
- formulations: [1mg/mL, 5mg/5mL]

### Ondansetron
- snomed: 372487007
- rxnorm: 26225
- display: Ondansetron
- alias: [Zofran]
- class: Antiemetic
- dosing:
  - weight_based: 0.15 mg/kg/dose (max 8 mg)
  - 8-15kg: 2 mg
  - 15-30kg: 4 mg
  - ">30kg": 8 mg
- treats: [Vomiting, Nausea]
- contraindicated_if: [QT prolongation]

### Cephalexin
- snomed: 372685002
- rxnorm: 2231
- display: Cephalexin
- alias: [Keflex]
- class: Antibiotic
- dosing:
  - standard: 25-50 mg/kg/day divided BID-QID
  - max: 4000 mg/day
- treats: [Skin Infection, Urinary Tract Infection]
- contraindicated_if: [Cephalosporin allergy]

### Oral Rehydration
- snomed: 243222006
- display: Oral rehydration therapy
- class: Supportive
- treats: [Dehydration, Gastroenteritis]
- notes: Pedialyte, small frequent sips

---

## Decision Trees

### Fever Workup by Age
```
IF age < 28 days AND fever:
  → Full sepsis workup (blood, urine, CSF)
  → Admit, empiric antibiotics
  
IF age 29-60 days AND fever:
  → Blood culture, CBC, UA, urine culture
  → Consider LP if ill-appearing
  → Low-risk criteria: consider outpatient
  
IF age 61-90 days AND fever:
  → UA, urine culture
  → Blood culture if ill-appearing
  → Observation vs empiric antibiotics
  
IF age > 90 days AND fever:
  → Evaluate for source
  → Testing based on clinical findings
```

### Otitis Media Treatment
```
IF AOM AND age < 6 months:
  → Treat with antibiotics
  
IF AOM AND age 6-23 months:
  IF bilateral OR severe symptoms:
    → Treat with antibiotics
  ELSE:
    → Observation option (close follow-up)
    
IF AOM AND age >= 2 years:
  IF severe symptoms:
    → Treat with antibiotics
  ELSE:
    → Observation option (close follow-up)
    
Antibiotic choice:
  IF no recent antibiotics AND no penicillin allergy:
    → Amoxicillin 80-90 mg/kg/day
  IF treatment failure OR recent antibiotics:
    → Amoxicillin-Clavulanate 90 mg/kg/day
  IF penicillin allergy:
    → Cefdinir or Azithromycin
```

### Respiratory Distress Assessment
```
IF respiratory distress:
  Assess severity:
    Mild: RR mildly elevated, no retractions
    Moderate: RR elevated, subcostal retractions
    Severe: RR markedly elevated, accessory muscle use, nasal flaring
    
  IF O2 sat < 90%:
    → Supplemental oxygen, urgent evaluation
    
  IF stridor at rest:
    → Consider croup, foreign body, epiglottitis
    → Nebulized epinephrine if croup
    
  IF wheezing:
    → Albuterol nebulizer
    → Reassess after treatment
```

---

## Vital Signs Reference

### Normal Ranges by Age
| Age | Heart Rate | Respiratory Rate | Systolic BP |
|-----|------------|------------------|-------------|
| Newborn | 120-160 | 30-60 | 60-90 |
| 1-12 mo | 100-150 | 25-40 | 80-100 |
| 1-3 yr | 90-130 | 20-30 | 90-105 |
| 3-6 yr | 80-120 | 18-25 | 95-110 |
| 6-12 yr | 70-110 | 16-22 | 100-120 |
| >12 yr | 60-100 | 12-20 | 110-130 |

### Fever Definitions
- Fever: >= 38.0°C (100.4°F)
- High fever: >= 39.0°C (102.2°F)
- Hyperpyrexia: >= 41.0°C (105.8°F)

---

## Red Flags (Always Document)

### Immediate Evaluation Required
- Toxic appearance / lethargy
- Signs of meningitis (bulging fontanelle, neck stiffness, photophobia)
- Petechial / purpuric rash with fever
- Respiratory distress with cyanosis
- Signs of shock (poor perfusion, altered mental status)
- Bilious vomiting in infant
- Inconsolable crying
- Fever in neonate < 28 days

### Urgent Evaluation
- Fever > 104°F (40°C)
- Dehydration (moderate-severe)
- Unable to tolerate oral intake
- Persistent vomiting
- Severe pain
- High-risk medical conditions
