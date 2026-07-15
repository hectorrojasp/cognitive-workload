# Conjunto TCD académico en CSV v2.0.0-academic

Fecha de versión: 2026-07-15

Esta edición convierte los registros UPS originales a CSV sin modificar las mediciones. Incluye 38 participantes seudonimizados, 348 sesiones y 12.329.046 filas de muestras. Los archivos se encuentran en `data/TCD###/`; `manifest.csv` documenta integridad y calidad.

Se reemplazaron los sujetos por identificadores `TCD001…TCD038`, se eliminó la hora absoluta y se calculó `elapsed_seconds = sample_index / 100 Hz`. No se aplicó filtrado, interpolación, remuestreo, normalización ni imputación.

**Antes de distribuir:** los datos contienen señales fisiológicas, incluido ECG. La seudonimización no equivale a anonimización. Confirme aprobación ética, alcance del consentimiento, política institucional, acuerdo de uso, licencia y revisión de riesgo de reidentificación. Este paquete no concede una licencia.
