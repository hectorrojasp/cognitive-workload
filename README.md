# Cerebral Hemodynamics and Arterial Blood Pressure Dataset during Graded-Difficulty Arithmetic Tasks

## Overview
This dataset contains simultaneous recordings of bilateral Cerebral Blood Flow Velocity (CBFv) and continuous non-invasive Arterial Blood Pressure (ABP) from healthy young adults performing arithmetic n-back cognitive tasks. 

Data acquisition was conducted at the **Biomedical Informatics Laboratory, Universidad de Santiago de Chile (USACH)**.

---

## Participants & Ethics
* **Sample Size:** 32 healthy young adult volunteers recruited from the Universidad de Santiago de Chile.
* **Demographics:** Mean age of $21.56 \pm 2.05$ years (range: `[VERIFY RANGE: e.g., 19–28]` years).
* **Inclusion/Exclusion Criteria:** Participants had no history of cardiovascular disease, hypertension, or neurological/nervous system disorders.
* **Statistical Power:** An *a priori* ANOVA power analysis established that a minimum sample size of 24 subjects at a significance threshold of $\alpha = 0.05$ yields a statistical power of $0.97$.
* **Ethical Approval:** The experimental protocol was approved by the Institutional Ethics Committee of the Universidad de Santiago de Chile (**Approval No. 280**, dated May 8, 2023).

---

## Experimental Setup & Acquisition Protocol
Prior to each recording session, ambient room conditions and background noise levels were evaluated and controlled to minimize external artifacts.

### Instrumentation
* **Cerebral Blood Flow Velocity (CBFv):** Recorded bilaterally from the left and right Middle Cerebral Arteries (MCA) using a **DWL Doppler-Box** Transcranial Doppler (TCD) system equipped with two 2 MHz ultrasonic transducers.
* **Arterial Blood Pressure (ABP):** Monitored continuously and non-invasively using a **Finapres Finometer MIDI** plethysmograph placed on the middle finger of the non-dominant hand.

### Data Recording & Synchronization
* **Sampling Rate:** All physiological signals (left CBFv, right CBFv, and ABP) were synchronously sampled at **100 Hz**.
* **File Format:** Raw signals were recorded directly onto a dedicated acquisition workstation in proprietary **`.PAR` format** via the native Doppler-Box system software for subsequent preprocessing.
* **Event Synchronization:** System clocks between the stimulus presentation computer (running the arithmetic n-back tasks) and the Doppler-Box acquisition workstation were synchronized via OS automatic time-zone network sync. This ensured millisecond-accurate timestamps marking the exact onset and offset of each cognitive task block.

---

## Repository Structure
*(Note: Customize this section to match your actual folder layout)*

```text
├── raw_data/
│   ├── sub-01/
│   │   └── sub-01_task-nback.PAR
│   └── ...
├── docs/
│   └── experimental_setup.png   # Reference setup for TCD + Finometer + N-Back task
└── README.md

@dataset{usach_tcd_nback_2023,
  author       = {[Hector Rojas-Pescio]},
  title        = {Cerebral Hemodynamics and Arterial Blood Pressure Dataset during Arithmetic N-Back Tasks},
  year         = {2023},
  publisher    = {Universidad de Santiago de Chile},
  note         = {Biomedical Informatics Laboratory}
}
