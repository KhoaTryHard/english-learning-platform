"""Package shareable seed assets only. Credentials and runtime state are excluded."""
import argparse
import hashlib
import json
import zipfile
from pathlib import Path
from real_data import ROOT, validate_package

parser = argparse.ArgumentParser()
parser.add_argument('--data-dir', type=Path, default=ROOT / '.local/real-data')
parser.add_argument('--output', type=Path, default=ROOT / '.local/TOEIC-system-seed-v1.zip')
args = parser.parse_args()
validate_package(args.data_dir)
names = ['seed-data.json', 'course-levels.json', 'sources.json', 'reviewed-reading.json']
paths = [args.data_dir / name for name in names]
paths += sorted((args.data_dir / 'media').glob('track-*.mp3'))
paths += sorted((args.data_dir / 'imports').glob('*.xlsx'))
paths += sorted((args.data_dir / 'imports').glob('*.docx'))
with zipfile.ZipFile(args.output, 'w') as archive:
    for path in paths:
        archive.write(path, 'real-data/' + path.relative_to(args.data_dir).as_posix(),
                      compress_type=zipfile.ZIP_STORED if path.suffix == '.mp3' else zipfile.ZIP_DEFLATED)
    archive.write(ROOT / 'docs/runbooks/real-data-seed.md', 'README.md', compress_type=zipfile.ZIP_DEFLATED)
    archive.writestr('START-HERE.txt', '''TEAM TEST PACKAGE

Repository: https://github.com/KhoaTryHard/english-learning-platform
Branch: version/20261219-161943-real-data-seed
Run: git switch version/20261219-161943-real-data-seed
Extract real-data/ into <repository>/.local/real-data/.
Install scripts/requirements-real-data.txt in .tools/realdata-venv.
Run: pwsh -File scripts/seed-real-data.ps1 -Action all
Open: http://127.0.0.1:5174

No source textbooks are required to seed the delivered package.
Test passwords are generated independently on each machine under .secrets/.
Do not commit this package or the extracted source text/audio to a public repository.
See README.md for accounts, scenarios, requirements and verification.
''')
    manifest = {p.relative_to(args.data_dir).as_posix(): hashlib.sha256(p.read_bytes()).hexdigest() for p in paths}
    archive.writestr('package-checksums.json', json.dumps(manifest, indent=2))
with zipfile.ZipFile(args.output) as archive:
    if archive.testzip() is not None: raise ValueError('ZIP integrity check failed')
print(f'Created {args.output} ({args.output.stat().st_size} bytes), without secrets or runtime state.')
