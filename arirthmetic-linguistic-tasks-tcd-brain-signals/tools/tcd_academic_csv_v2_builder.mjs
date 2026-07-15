import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";

const SOURCE_ROOT = "E:\\ML\\NeuroTech\\doctorate\\cognitive-assesment\\13-ecc-analysis\\data";
const OUTPUT_ROOT = "C:\\Users\\groja\\.codex\\visualizations\\2026\\07\\15\\019f677f-691a-7900-be99-7c721e155524\\TCD_academic_csv_v2";
const RELEASE = "2.0.0-academic";
const RELEASE_DATE = "2026-07-15";
const SAMPLE_RATE_HZ = 100;
const EXPECTED_SESSIONS = ["BL", ...[1,2,3,4,5].map(n => `AR_${String(n).padStart(2,"0")}`), ...[1,2,3,4,5].map(n => `LI_${String(n).padStart(2,"0")}`)];

function csvCell(value) {
  const s = value === null || value === undefined ? "" : String(value);
  return /[",\r\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
}

function csvLine(values) {
  return values.map(csvCell).join(",") + "\n";
}

function sha256File(filePath) {
  return new Promise((resolve, reject) => {
    const hash = crypto.createHash("sha256");
    const stream = fs.createReadStream(filePath);
    stream.on("data", chunk => hash.update(chunk));
    stream.on("error", reject);
    stream.on("end", () => resolve(hash.digest("hex")));
  });
}

async function writeWithBackpressure(stream, text) {
  if (!stream.write(text)) await new Promise(resolve => stream.once("drain", resolve));
}

function parseFileName(fileName) {
  const match = /^subject(\d+)_(BL|AR_(\d{2})|LI_(\d{2}))\.UPS$/i.exec(fileName);
  if (!match) return null;
  const session = match[2].toUpperCase();
  const condition = session === "BL" ? "BL" : session.slice(0, 2);
  const level = session === "BL" ? 0 : Number(session.slice(-2));
  return { sourceSubjectNumber: Number(match[1]), session, condition, level };
}

async function convertOne(sourceFile, outputFile, participantId, meta) {
  await fsp.mkdir(path.dirname(outputFile), { recursive: true });
  const output = fs.createWriteStream(outputFile, { encoding: "utf8" });
  const outHash = crypto.createHash("sha256");
  const header = csvLine(["participant_id","condition","level","sample_index","elapsed_seconds","vfsci","vfscd","psa","co2","ecg","adic","event_code"]);
  output.write(header);
  outHash.update(header);

  const input = fs.createReadStream(sourceFile, { encoding: "utf8", highWaterMark: 1024 * 1024 });
  let lineNumber = 0;
  let rows = 0;
  let invalidRows = 0;
  let blankRows = 0;
  let sequenceBreaks = 0;
  let firstSample = null;
  let lastSample = null;
  let firstRawHeader = "";
  let secondRawHeader = "";
  const mins = Array(7).fill(Infinity);
  const maxs = Array(7).fill(-Infinity);
  const zeroCounts = Array(7).fill(0);
  const nonFiniteCounts = Array(7).fill(0);
  const eventCodes = new Set();

  async function processLine(rawLine) {
    lineNumber += 1;
    const line = rawLine.replace(/\r$/, "");
    if (lineNumber === 1) { firstRawHeader = line; return; }
    if (lineNumber === 2) { secondRawHeader = line; return; }
    if (!line.trim()) { blankRows += 1; return; }
    const parts = line.split("\t");
    if (parts.length !== 9) { invalidRows += 1; return; }
    const sample = Number(parts[1]);
    const values = parts.slice(2).map(Number);
    if (!Number.isInteger(sample) || values.some(v => !Number.isFinite(v))) {
      invalidRows += 1;
      values.forEach((v, i) => { if (!Number.isFinite(v)) nonFiniteCounts[i] += 1; });
      return;
    }
    if (firstSample === null) firstSample = sample;
    if (lastSample !== null && sample !== lastSample + 1) sequenceBreaks += 1;
    lastSample = sample;
    values.forEach((v, i) => {
      if (v < mins[i]) mins[i] = v;
      if (v > maxs[i]) maxs[i] = v;
      if (v === 0) zeroCounts[i] += 1;
    });
    eventCodes.add(values[6]);
    const row = csvLine([
      participantId, meta.condition, meta.level, sample, (sample / SAMPLE_RATE_HZ).toFixed(2),
      ...parts.slice(2)
    ]);
    await writeWithBackpressure(output, row);
    outHash.update(row);
    rows += 1;
  }
  let pending = "";
  for await (const chunk of input) {
    pending += chunk;
    const lines = pending.split("\n");
    pending = lines.pop() ?? "";
    for (const line of lines) await processLine(line);
  }
  if (pending.length > 0) await processLine(pending);
  output.end();
  await new Promise((resolve, reject) => { output.on("finish", resolve); output.on("error", reject); });
  const sourceHash = await sha256File(sourceFile);
  const stat = await fsp.stat(outputFile);
  const expectedHeader1 = "Time\tSample\tVFSCI\tVFSCD\tPSA\tCO2\tECG\tADIC";
  const repeatedHeader2 = "Time\tSample\tVFSCI\tVFSCD\tPSA\tCO2\tECG\tADIC\tN";
  const unitsHeader2 = "HH:mm:ss:ms\tN\tcm/s\tcm/s\tmmHg\tmmHg\tecg\tunid";
  const header2Style = secondRawHeader === repeatedHeader2 ? "repeated_header_with_N" : secondRawHeader === unitsHeader2 ? "units_without_N_label" : "unexpected";
  return {
    participant_id: participantId,
    condition: meta.condition,
    level: meta.level,
    session: meta.session,
    file: path.relative(OUTPUT_ROOT, outputFile).replaceAll("\\", "/"),
    rows,
    first_sample: firstSample,
    last_sample: lastSample,
    duration_seconds: rows ? ((lastSample - firstSample + 1) / SAMPLE_RATE_HZ).toFixed(2) : "",
    invalid_rows: invalidRows,
    blank_rows: blankRows,
    sample_sequence_breaks: sequenceBreaks,
    header_1_valid: firstRawHeader === expectedHeader1,
    header_2_valid: header2Style !== "unexpected",
    header_2_style: header2Style,
    event_codes: [...eventCodes].sort((a,b) => a-b).join("|"),
    output_bytes: stat.size,
    source_sha256: sourceHash,
    output_sha256: outHash.digest("hex"),
    min_vfsci: mins[0], max_vfsci: maxs[0],
    min_vfscd: mins[1], max_vfscd: maxs[1],
    zero_rate_psa: rows ? (zeroCounts[2] / rows).toFixed(6) : "",
    zero_rate_co2: rows ? (zeroCounts[3] / rows).toFixed(6) : "",
    zero_rate_ecg: rows ? (zeroCounts[4] / rows).toFixed(6) : "",
    zero_rate_adic: rows ? (zeroCounts[5] / rows).toFixed(6) : "",
    nonfinite_values: nonFiniteCounts.reduce((a,b) => a+b, 0),
  };
}

async function writeCsv(filePath, headers, rows) {
  const stream = fs.createWriteStream(filePath, { encoding: "utf8" });
  stream.write(csvLine(headers));
  for (const row of rows) stream.write(csvLine(headers.map(h => row[h])));
  stream.end();
  await new Promise((resolve, reject) => { stream.on("finish", resolve); stream.on("error", reject); });
}

async function main() {
  await fsp.rm(OUTPUT_ROOT, { recursive: true, force: true });
  await fsp.mkdir(path.join(OUTPUT_ROOT, "data"), { recursive: true });

  const subjectDirs = (await fsp.readdir(SOURCE_ROOT, { withFileTypes: true }))
    .filter(d => d.isDirectory() && /^subject\d+$/i.test(d.name))
    .sort((a,b) => Number(a.name.replace(/\D/g,"")) - Number(b.name.replace(/\D/g,"")));
  const participantMap = new Map(subjectDirs.map((d,i) => [Number(d.name.replace(/\D/g,"")), `TCD${String(i+1).padStart(3,"0")}`]));
  const manifest = [];
  const unrecognized = [];

  for (const dir of subjectDirs) {
    const sourceDir = path.join(SOURCE_ROOT, dir.name);
    const files = (await fsp.readdir(sourceDir, { withFileTypes: true })).filter(f => f.isFile()).sort((a,b) => a.name.localeCompare(b.name));
    for (const file of files) {
      const meta = parseFileName(file.name);
      if (!meta) { unrecognized.push(path.join(dir.name, file.name)); continue; }
      const participantId = participantMap.get(meta.sourceSubjectNumber);
      const outputName = `${participantId}_${meta.session}.csv`;
      const outputFile = path.join(OUTPUT_ROOT, "data", participantId, outputName);
      const result = await convertOne(path.join(sourceDir, file.name), outputFile, participantId, meta);
      manifest.push(result);
      process.stdout.write(`converted ${manifest.length}: ${outputName} (${result.rows} rows)\n`);
    }
  }

  manifest.sort((a,b) => a.participant_id.localeCompare(b.participant_id) || EXPECTED_SESSIONS.indexOf(a.session) - EXPECTED_SESSIONS.indexOf(b.session));
  const manifestHeaders = Object.keys(manifest[0]);
  await writeCsv(path.join(OUTPUT_ROOT, "manifest.csv"), manifestHeaders, manifest);

  const participants = [...new Set(manifest.map(r => r.participant_id))].sort().map(id => {
    const rows = manifest.filter(r => r.participant_id === id);
    const present = new Set(rows.map(r => r.session));
    const missing = EXPECTED_SESSIONS.filter(s => !present.has(s));
    return {
      participant_id: id,
      recordings_present: rows.length,
      recordings_expected: EXPECTED_SESSIONS.length,
      missing_sessions: missing.join("|"),
      total_rows: rows.reduce((sum,r) => sum + r.rows, 0),
      total_duration_seconds: rows.reduce((sum,r) => sum + Number(r.duration_seconds || 0), 0).toFixed(2),
    };
  });
  await writeCsv(path.join(OUTPUT_ROOT, "participants.csv"), Object.keys(participants[0]), participants);

  const qualityIssues = [];
  for (const r of manifest) {
    if (!r.header_1_valid || !r.header_2_valid) qualityIssues.push({severity:"medium",participant_id:r.participant_id,session:r.session,issue:"unexpected_header",evidence:`header_1_valid=${r.header_1_valid}; header_2_valid=${r.header_2_valid}`});
    if (r.invalid_rows > 0) qualityIssues.push({severity:"high",participant_id:r.participant_id,session:r.session,issue:"invalid_rows_excluded",evidence:String(r.invalid_rows)});
    if (r.sample_sequence_breaks > 0) qualityIssues.push({severity:"medium",participant_id:r.participant_id,session:r.session,issue:"sample_sequence_breaks",evidence:String(r.sample_sequence_breaks)});
    if (r.rows === 0) qualityIssues.push({severity:"critical",participant_id:r.participant_id,session:r.session,issue:"empty_recording",evidence:"0 rows"});
  }
  for (const p of participants) {
    if (p.missing_sessions) qualityIssues.push({severity:"medium",participant_id:p.participant_id,session:"",issue:"missing_sessions",evidence:p.missing_sessions});
  }
  for (const file of unrecognized) qualityIssues.push({severity:"medium",participant_id:"",session:"",issue:"unrecognized_source_file",evidence:file});
  const qHeaders = ["severity","participant_id","session","issue","evidence"];
  await writeCsv(path.join(OUTPUT_ROOT, "quality_issues.csv"), qHeaders, qualityIssues);

  const dictionary = [
    {column:"participant_id",type:"string",unit:"none",description:"Release-specific pseudonymous participant identifier (TCD001-TCD038)."},
    {column:"condition",type:"categorical",unit:"none",description:"Recording condition code: BL, AR, or LI. Labels are retained from the source study."},
    {column:"level",type:"integer",unit:"none",description:"Task level 1-5; baseline BL is coded 0."},
    {column:"sample_index",type:"integer",unit:"sample",description:"Original within-recording sample counter."},
    {column:"elapsed_seconds",type:"decimal",unit:"seconds",description:"Relative time from sample_index / 100 Hz. Clock time is intentionally excluded."},
    {column:"vfsci",type:"decimal",unit:"source instrument unit",description:"Left-channel VFSCI measurement; values are preserved without rescaling."},
    {column:"vfscd",type:"decimal",unit:"source instrument unit",description:"Right-channel VFSCD measurement; values are preserved without rescaling."},
    {column:"psa",type:"decimal",unit:"source instrument unit",description:"PSA auxiliary channel; values are preserved without rescaling."},
    {column:"co2",type:"decimal",unit:"source instrument unit",description:"CO2 auxiliary channel; values are preserved without rescaling."},
    {column:"ecg",type:"decimal",unit:"source instrument unit",description:"ECG auxiliary channel; physiological/sensitive data."},
    {column:"adic",type:"decimal",unit:"source instrument unit",description:"ADIC auxiliary channel; values are preserved without rescaling."},
    {column:"event_code",type:"decimal",unit:"none",description:"Source N/event marker channel."},
  ];
  await writeCsv(path.join(OUTPUT_ROOT, "data_dictionary.csv"), ["column","type","unit","description"], dictionary);

  const totalRows = manifest.reduce((sum,r) => sum + r.rows, 0);
  const totalBytes = manifest.reduce((sum,r) => sum + r.output_bytes, 0);
  const conditions = Object.fromEntries(["BL","AR","LI"].map(c => [c, manifest.filter(r => r.condition === c).length]));
  const readme = `# TCD Academic CSV Dataset v${RELEASE}\n\nRelease date: ${RELEASE_DATE}\n\n## Contents\n\nThis release converts the original tab-delimited UPS recordings into machine-readable CSV files while preserving the measured values. It contains ${participants.length} pseudonymous participants, ${manifest.length} recordings, and ${totalRows.toLocaleString("en-US")} sample rows (${(totalBytes/1024/1024).toFixed(1)} MiB uncompressed). Recording counts: BL=${conditions.BL}, AR=${conditions.AR}, LI=${conditions.LI}.\n\nEach recording is stored separately under \`data/TCD###/\`. Use \`manifest.csv\` for file-level metadata and checksums, \`participants.csv\` for coverage, \`quality_issues.csv\` for known issues, and \`data_dictionary.csv\` for column definitions.\n\n## Transformations\n\n1. Source subjects were remapped in sorted order to release-specific IDs \`TCD001\` through \`TCD038\`. The mapping is not included.\n2. Absolute clock time was removed. Relative time is \`sample_index / 100 Hz\`, based on the sampling rate documented in the source analysis notebooks.\n3. The two source header lines were replaced with one canonical CSV header.\n4. Numeric measurement strings were preserved; no filtering, interpolation, resampling, normalization, or imputation was applied.\n5. Participant, condition, and level metadata were added to every row for safe concatenation.\n\n## Important release gate\n\nThis package contains physiological signals, including ECG, and pseudonymization is not equivalent to anonymization. Before external distribution, confirm ethics/IRB approval, participant consent scope, institutional policy, a data-use agreement, a chosen license, and a disclosure-risk review. No license is granted by this generated package.\n\n## Integrity and reproducibility\n\n\`manifest.csv\` includes SHA-256 hashes for source and released files, row counts, header checks, sequence checks, value ranges, and zero rates. \`SHA256SUMS.txt\` covers all release CSV files. The conversion script is included as \`tools/tcd_academic_csv_v2_builder.mjs\`.\n`;
  await fsp.writeFile(path.join(OUTPUT_ROOT, "README.md"), readme, "utf8");
  const readmeEs = `# Conjunto TCD académico en CSV v${RELEASE}\n\nFecha de versión: ${RELEASE_DATE}\n\nEsta edición convierte los registros UPS originales a CSV sin modificar las mediciones. Incluye ${participants.length} participantes seudonimizados, ${manifest.length} sesiones y ${totalRows.toLocaleString("es-CL")} filas de muestras. Los archivos se encuentran en \`data/TCD###/\`; \`manifest.csv\` documenta integridad y calidad.\n\nSe reemplazaron los sujetos por identificadores \`TCD001…TCD038\`, se eliminó la hora absoluta y se calculó \`elapsed_seconds = sample_index / 100 Hz\`. No se aplicó filtrado, interpolación, remuestreo, normalización ni imputación.\n\n**Antes de distribuir:** los datos contienen señales fisiológicas, incluido ECG. La seudonimización no equivale a anonimización. Confirme aprobación ética, alcance del consentimiento, política institucional, acuerdo de uso, licencia y revisión de riesgo de reidentificación. Este paquete no concede una licencia.\n`;
  await fsp.writeFile(path.join(OUTPUT_ROOT, "README_ES.md"), readmeEs, "utf8");
  await fsp.writeFile(path.join(OUTPUT_ROOT, "LICENSE_REQUIRED.txt"), "No license has been selected or granted. The data controller must add an institutionally approved license or data-use agreement before distribution.\n", "utf8");

  await fsp.mkdir(path.join(OUTPUT_ROOT, "tools"), { recursive: true });
  await fsp.copyFile(new URL(import.meta.url), path.join(OUTPUT_ROOT, "tools", "tcd_academic_csv_v2_builder.mjs"));
  const csvFiles = ["manifest.csv","participants.csv","quality_issues.csv","data_dictionary.csv", ...manifest.map(r => r.file)].sort();
  const sums = [];
  for (const relative of csvFiles) sums.push(`${await sha256File(path.join(OUTPUT_ROOT, relative))}  ${relative.replaceAll("\\","/")}`);
  await fsp.writeFile(path.join(OUTPUT_ROOT, "SHA256SUMS.txt"), sums.join("\n") + "\n", "utf8");

  const summary = {
    release: RELEASE,
    participants: participants.length,
    recordings: manifest.length,
    total_rows: totalRows,
    total_output_bytes: totalBytes,
    condition_recordings: conditions,
    quality_issue_count: qualityIssues.length,
    critical_or_high_issue_count: qualityIssues.filter(x => x.severity === "critical" || x.severity === "high").length,
    unrecognized_source_files: unrecognized.length,
  };
  await fsp.writeFile(path.join(OUTPUT_ROOT, "release_summary.json"), JSON.stringify(summary, null, 2) + "\n", "utf8");
  process.stdout.write(JSON.stringify(summary, null, 2) + "\n");
}

await main();
