"""Verify approved event bytes in canonical and standalone service resources."""
from pathlib import Path
import hashlib
root = Path(__file__).resolve().parents[1]
files = [
 root / "contracts/events/AssessmentCompleted_v1.schema.json",
 root / "backend/services/assessment-service/src/test/resources/contracts/AssessmentCompleted_v1.schema.json",
 root / "backend/services/progress-service/src/main/resources/contracts/AssessmentCompleted_v1.schema.json",
]
for version in (1, 2):
    copies = [p.with_name(p.name.replace("_v1", f"_v{version}")) for p in files]
    hashes = {hashlib.sha256(p.read_bytes()).hexdigest() for p in copies}
    if len(hashes) != 1:
        raise SystemExit(f"FAIL: event v{version} contract bytes differ")
    print(f"PASS: canonical and standalone v{version} schemas match")
