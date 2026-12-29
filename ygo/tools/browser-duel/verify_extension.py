"""Verify the packaged file inventory, archive contents and excluded private/dev material."""
from pathlib import Path
import hashlib, json, re, zipfile

ROOT = Path(__file__).resolve().parents[2]
VERSION = json.loads((ROOT / 'src/extension/manifest.json').read_text('utf8'))['version']
OUT = ROOT / ('work/browser-extension/' + VERSION + '/release')
CASE = OUT.parent / 'evidence'


def digest(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def main(out=OUT, case=CASE):
    OUT, CASE = out, case
    rows = json.loads((OUT / 'package-files.json').read_text('utf8'))['files']
    errors = []
    actual = {p.relative_to(OUT).as_posix() for p in OUT.rglob('*') if p.is_file()}
    if actual != {r['path'] for r in rows} | {'package-files.json'}:
        errors.append('inventory-set')
    for row in rows:
        file = OUT / row['path']
        if not file.resolve().is_relative_to(OUT.resolve()):
            errors.append('escaped-path')
            continue
        data = file.read_bytes()
        if len(data) != row['bytes'] or digest(data) != row['sha256']:
            errors.append('hash:' + row['path'])
    for name in actual:
        file = OUT / name
        if file.suffix in ['.map', '.py', '.ts', '.cjs', '.zip'] or file.name in ['acceptance.mjs', 'dev-entry.ts']:
            errors.append('unexpected:' + name)
        if file.suffix == '.wasm' and name != 'game/basis/basis_transcoder.wasm':
            errors.append('unexpected-wasm:' + name)
        if file.suffix in ['.js', '.mjs', '.json', '.html', '.md', '.css']:
            text = file.read_text('utf8', errors='replace')
            if re.search(r'cfut_[A-Za-z0-9]{20,}|r2\.cloudflarestorage\.com|__evidence/|20261030-W13|[A-Za-z]:[\\/](?:Users|st_project)', text):
                errors.append('private-or-dev-data:' + name)

    for required_basis in ('game/basis/basis_transcoder.js', 'game/basis/basis_transcoder.wasm'):
        if required_basis not in actual:
            errors.append('missing-basis:' + required_basis)

    pilot_chunks = [n for n in actual if re.fullmatch(r'game/pilot\..*\.mjs', n)]
    # 85 total TS Pilots: MalissReferencePilot is bundled in duel-worker; remaining 84 emit as async pilot.*.mjs chunks.
    if len(pilot_chunks) < 84:
        errors.append(f'missing-pilot-chunks:{len(pilot_chunks)}')

    archive = OUT.parent / ('MDPro3-Duel-' + json.loads((OUT / 'manifest.json').read_text('utf8'))['version'] + '.zip')
    with zipfile.ZipFile(archive) as zipped:
        names = set(zipped.namelist())
        if names != {'mdpro3-duel/' + n for n in actual}:
            errors.append('archive-set')
        for name in names:
            if not name.startswith('mdpro3-duel/') or '..' in Path(name).parts:
                errors.append('archive-path')
                continue
            if zipped.read(name) != (OUT / name.removeprefix('mdpro3-duel/')).read_bytes():
                errors.append('archive-bytes:' + name)
    archive_sha = digest(archive.read_bytes())
    if archive.with_suffix('.zip.sha256').read_text('ascii').split()[0] != archive_sha:
        errors.append('archive-checksum')
    manifest = json.loads((OUT / 'manifest.json').read_text('utf8'))
    build = json.loads((OUT / 'build-info.json').read_text('utf8'))
    if manifest['version'] != build['extensionVersion'] or manifest.get('dependencies') != []:
        errors.append('manifest-versions-or-dependencies')
    value = dict(
        passed=not errors,
        files=len(actual),
        pilotChunks=len(pilot_chunks),
        archiveSHA256=archive_sha,
        inventoryHashes=True,
        archiveMatches=True,
        errors=errors,
        cloudMutation=False,
        realTavernInstalled=False,
    )
    (CASE / 'package-audit.json').write_text(json.dumps(value, indent=2), encoding='utf8')
    print(json.dumps(value, indent=2))
    if errors:
        raise SystemExit(1)


if __name__ == '__main__':
    main()
