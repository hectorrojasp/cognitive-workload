# TCD Academic CSV Dataset v2.0.0-academic

Release date: 2026-07-15

## Contents

This release converts the original tab-delimited UPS recordings into machine-readable CSV files while preserving the measured values. It contains 38 pseudonymous participants, 348 recordings, and 12,329,046 sample rows (771.4 MiB uncompressed). Recording counts: BL=34, AR=163, LI=151.

Each recording is stored separately under `data/TCD###/`. Use `manifest.csv` for file-level metadata and checksums, `participants.csv` for coverage, `quality_issues.csv` for known issues, and `data_dictionary.csv` for column definitions.

## Transformations

1. Source subjects were remapped in sorted order to release-specific IDs `TCD001` through `TCD038`. The mapping is not included.
2. Absolute clock time was removed. Relative time is `sample_index / 100 Hz`, based on the sampling rate documented in the source analysis notebooks.
3. The two source header lines were replaced with one canonical CSV header.
4. Numeric measurement strings were preserved; no filtering, interpolation, resampling, normalization, or imputation was applied.
5. Participant, condition, and level metadata were added to every row for safe concatenation.

## Important release gate

This package contains physiological signals, including ECG, and pseudonymization is not equivalent to anonymization. Before external distribution, confirm ethics/IRB approval, participant consent scope, institutional policy, a data-use agreement, a chosen license, and a disclosure-risk review. No license is granted by this generated package.

## Integrity and reproducibility

`manifest.csv` includes SHA-256 hashes for source and released files, row counts, header checks, sequence checks, value ranges, and zero rates. `SHA256SUMS.txt` covers all release CSV files. The conversion script is included as `tools/tcd_academic_csv_v2_builder.mjs`.
