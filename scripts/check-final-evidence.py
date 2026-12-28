"""Verify the final publication from Git blobs, never platform checkout bytes."""
import argparse
import hashlib
import json
from pathlib import Path, PurePosixPath
import re
import subprocess

SCOPE = 'Git blob bytes (LF), not platform checkout line endings'
DEFAULT_MANIFEST = 'docs/evidence/final-2026-12-10/manifest.json'


def safe_path(value):
    value = value.replace('\\', '/')
    path = PurePosixPath(value)
    if path.is_absolute() or '..' in path.parts or ':' in value or not path.parts:
        raise ValueError(f'Unsafe evidence path: {value}')
    return path.as_posix()


def blobs(root, revision, paths):
    refs = [f'{revision}:{safe_path(path)}' for path in paths]
    result = subprocess.run(
        ['git', 'cat-file', '--batch'], cwd=root,
        input=('\n'.join(refs) + '\n').encode(), capture_output=True, check=True,
    ).stdout
    offset = 0
    values = []
    for path in paths:
        end = result.index(b'\n', offset)
        header = result[offset:end].split()
        if len(header) != 3 or header[1] != b'blob':
            raise ValueError(f'Missing Git blob: {revision}:{path}')
        size = int(header[2])
        offset = end + 1
        values.append(result[offset:offset + size])
        offset += size + 1
    return values


def verify(root, revision='HEAD', manifest_path=DEFAULT_MANIFEST):
    revision = subprocess.check_output(
        ['git', 'rev-parse', '--verify', f'{revision}^{{commit}}'], cwd=root, text=True,
    ).strip()
    manifest_path = safe_path(manifest_path)
    manifest = json.loads(blobs(root, revision, [manifest_path])[0])
    if manifest.get('checksumScope') != SCOPE:
        raise ValueError('Publication must declare Git blob checksumScope')
    source = manifest['sourceSha']
    if not re.fullmatch(r'[0-9a-f]{40}', source):
        raise ValueError('sourceSha must identify the actual tested commit')
    if 'gitTreeSha' in manifest:
        tree = subprocess.check_output(
            ['git', 'rev-parse', f'{source}^{{tree}}'], cwd=root, text=True,
        ).strip()
        if tree != manifest['gitTreeSha']:
            raise ValueError('Tested source tree mismatch')
    parent = PurePosixPath(manifest_path).parent
    groups = [
        ('artifacts', revision, {str(parent / safe_path(p)): h for p, h in manifest['artifactChecksums'].items()}),
        ('source', source, manifest['sourceFilesSha256']),
        ('delivery', revision, {safe_path(p): info['sha256'] for p, info in manifest['deliveryArtifacts'].items()}),
    ]
    summary = {}
    for label, ref, expected in groups:
        if not expected:
            raise ValueError(f'Empty {label} checksum inventory')
        for path, raw in zip(expected, blobs(root, ref, list(expected))):
            if hashlib.sha256(raw).hexdigest() != expected[path]:
                raise ValueError(f'{label} checksum mismatch: {path}')
            if label == 'delivery':
                info = next(v for p, v in manifest['deliveryArtifacts'].items() if safe_path(p) == path)
                if len(raw) != info['bytes']:
                    raise ValueError(f'Delivery size mismatch: {path}')
        summary[label] = len(expected)
    for criterion in manifest.get('acceptance_criteria', []):
        for reference in criterion.get('test_refs', []):
            if reference not in manifest['artifactChecksums']:
                raise ValueError(f'Unverified acceptance reference: {reference}')
    return {'status': 'PASS', 'publicationSha': revision, 'sourceSha': source, **summary}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--revision', default='HEAD', help='Committed publication to verify')
    parser.add_argument('--manifest', default=DEFAULT_MANIFEST)
    args = parser.parse_args()
    try:
        print(json.dumps(verify(Path(__file__).resolve().parents[1], args.revision, args.manifest)))
    except (ValueError, KeyError, subprocess.CalledProcessError) as error:
        parser.exit(1, f'Final evidence FAIL: {error}\n')


if __name__ == '__main__':
    main()
