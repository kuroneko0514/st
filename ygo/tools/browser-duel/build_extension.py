"""Build and inventory the standalone extension (TS Pilot runtime, zero WindBot). No install, upload or host mutations."""
from contextlib import contextmanager
from pathlib import Path
from datetime import datetime, timezone
import fcntl, hashlib, json, os, shutil, subprocess, sys, zipfile

ROOT = Path(__file__).resolve().parents[2]
REPO_ROOT = ROOT.parent
VERSION = json.loads((ROOT / 'src/extension/manifest.json').read_text('utf8'))['version']
CASE = ROOT / ('work/browser-extension/' + VERSION + '/evidence')
OUT = CASE.parent / 'release'
ARCHIVE = OUT.parent / ('MDPro3-Duel-' + VERSION + '.zip')
LOCK_FILE = ROOT / 'work/browser-extension/.build.lock'


@contextmanager
def build_lock():
    """Serialize extension builds so concurrent sessions never wipe release/ mid-compile."""
    LOCK_FILE.parent.mkdir(parents=True, exist_ok=True)
    with LOCK_FILE.open('a+', encoding='utf8') as handle:
        try:
            fcntl.flock(handle.fileno(), fcntl.LOCK_EX | fcntl.LOCK_NB)
        except BlockingIOError:
            handle.seek(0)
            holder = handle.read().strip() or 'unknown'
            print(f'[build_extension] Waiting for concurrent extension build lock ({holder})...', file=sys.stderr, flush=True)
            fcntl.flock(handle.fileno(), fcntl.LOCK_EX)
        try:
            handle.seek(0)
            handle.truncate()
            handle.write(f'pid={os.getpid()} started={datetime.now().astimezone().isoformat()}\n')
            handle.flush()
            yield
        finally:
            try:
                handle.seek(0)
                handle.truncate()
                handle.flush()
            finally:
                fcntl.flock(handle.fileno(), fcntl.LOCK_UN)


def resolve_node() -> str:
    isolated = REPO_ROOT / '.tools/node-v24.21.0/bin/node'
    return str(isolated) if isolated.exists() else 'node'


def sha(file: Path) -> str:
    with file.open('rb') as stream:
        return hashlib.file_digest(stream, 'sha256').hexdigest()


def write(path: Path, value) -> None:
    path.write_text(json.dumps(value, ensure_ascii=False, indent=2) + '\n', encoding='utf8')


def main():
    build_time = datetime.now().astimezone().replace(microsecond=0)
    CASE.mkdir(parents=True, exist_ok=True)
    if not (ROOT / 'assets/prerelease/cards.json').exists():
        subprocess.run([sys.executable, str(ROOT / 'tools/browser-duel/prepare_prerelease.py')], cwd=ROOT, check=True)
    env = os.environ.copy()
    env['NODE_OPTIONS'] = (env.get('NODE_OPTIONS', '') + ' --max-old-space-size=6144').strip()
    subprocess.run([resolve_node(), str(ROOT / 'tools/browser-duel/build_extension.cjs')], cwd=ROOT, env=env, check=True)

    notices = OUT / 'notices'
    notices.mkdir(exist_ok=True)
    packages = {}

    def modules(items):
        for row in items:
            yield row
            yield from modules(row.get('modules', []))

    for stats_name in ['production-stats.json', 'worker-stats.json']:
        stats_file = CASE / stats_name
        if not stats_file.exists():
            continue
        stats = json.loads(stats_file.read_text('utf8'))
        for row in modules(stats.get('modules', [])):
            identifier = row.get('identifier', '').replace('\\', '/').split('!')[-1].split('|')[-1]
            if '/node_modules/' not in identifier:
                continue
            prefix, tail = identifier.rsplit('/node_modules/', 1)
            parts = tail.split('/')
            name = '/'.join(parts[:2]) if parts[0].startswith('@') else parts[0]
            if name in packages:
                continue
            package = Path(prefix) / 'node_modules' / name
            if not (package / 'package.json').exists():
                continue
            data = json.loads((package / 'package.json').read_text('utf8'))
            copied = []
            for source in package.iterdir():
                if source.is_file() and source.name.lower().startswith(('license', 'licence', 'copying', 'notice')):
                    target = notices / 'npm' / name / source.name
                    target.parent.mkdir(parents=True, exist_ok=True)
                    shutil.copyfile(source, target)
                    copied.append(target.relative_to(OUT).as_posix())
            packages[name] = dict(name=name, version=data['version'], license=data.get('license'), notices=copied)

    fixed = ROOT / 'work/browser-duel/20261029-W09/license-evidence'
    if fixed.exists():
        for source in fixed.iterdir():
            if source.is_file():
                shutil.copyfile(source, notices / source.name)

    text = (
        '# Third-party notices\n\n'
        'Game frontend derived from MDPro3 and the maintained local browser port. '
        'Opponent AI runs natively via 85 lazy-loaded TypeScript Pilots with zero WindBot or .NET WASM runtime. '
        'Media and rules are loaded from the pinned resource release. Original credits and collected license texts '
        'are retained in notices/. This inventory covers actual production bundle modules, not every development dependency.\n\n'
        '| Package | Version | Declared license |\n| --- | --- | --- |\n'
    )
    for row in sorted(packages.values(), key=lambda r: r['name']):
        text += f"| {row['name']} | {row['version']} | {row['license']} |\n"
    (OUT / 'THIRD-PARTY-NOTICES.md').write_text(text, encoding='utf8')

    prerelease = json.loads((ROOT / 'assets/prerelease/cards.json').read_text('utf8'))
    pilot_chunks = sorted(p.name for p in (OUT / 'game').glob('pilot.*.mjs'))
    runtime_build = json.loads((CASE / 'runtime-build.json').read_text('utf8')) if (CASE / 'runtime-build.json').exists() else {}
    write(
        OUT / 'build-info.json',
        dict(
            schema='mdpro3-extension-build-1',
            extensionVersion=VERSION,
            buildId=runtime_build.get('buildId', ''),
            builtAt=datetime.now(timezone.utc).isoformat(timespec='seconds').replace('+00:00', 'Z'),
            programVersion='mdpro3-w14-pilot85',
            resourceVersion='w15-ktx2-90b1181e79ca459165add3c5',
            aiRuntime='ts-pilot',
            pilotChunks=len(pilot_chunks),
            hostBaseline=dict(version='1.18.0', commit='51ad27fb86d39a3daca3adaa970375c9670c12df'),
            playerRuntime='browser-only',
            tavernHelperRequired=False,
            realHostAccepted=False,
            mobileAccepted=False,
            prerelease=dict(
                version=prerelease['version'],
                sha256=prerelease['package_sha256'],
                cards=len(prerelease['cards']),
                ruleCodeCards=prerelease['rule_codes'],
            ),
        ),
    )
    write(CASE / 'production-dependencies.json', sorted(packages.values(), key=lambda r: r['name']))
    files = [
        dict(path=p.relative_to(OUT).as_posix(), bytes=p.stat().st_size, sha256=sha(p))
        for p in sorted(OUT.rglob('*'))
        if p.is_file() and p.name != 'package-files.json'
    ]
    write(OUT / 'package-files.json', dict(schema='mdpro3-extension-files-1', files=files))

    with zipfile.ZipFile(ARCHIVE, 'w', compression=zipfile.ZIP_DEFLATED, compresslevel=9) as archive:
        for file in sorted(OUT.rglob('*')):
            if file.is_file():
                info = zipfile.ZipInfo('mdpro3-duel/' + file.relative_to(OUT).as_posix(), date_time=build_time.timetuple()[:6])
                info.compress_type = zipfile.ZIP_DEFLATED
                info.external_attr = 0o644 << 16
                archive.writestr(info, file.read_bytes(), compress_type=zipfile.ZIP_DEFLATED, compresslevel=9)

    digest = sha(ARCHIVE)
    ARCHIVE.with_suffix('.zip.sha256').write_text(digest + '  ' + ARCHIVE.name + '\n', encoding='ascii')
    write(
        CASE / 'package-build.json',
        dict(
            output=str(OUT),
            archive=str(ARCHIVE),
            builtAt=build_time.isoformat(),
            archiveBytes=ARCHIVE.stat().st_size,
            archiveSHA256=digest,
            files=len(files) + 1,
            pilotChunks=len(pilot_chunks),
            unpackedBytes=sum(p.stat().st_size for p in OUT.rglob('*') if p.is_file()),
            npmPackages=len(packages),
        ),
    )
    print((CASE / 'package-build.json').read_text('utf8'))
    from verify_extension import main as verify_package
    verify_package(OUT, CASE)


if __name__ == '__main__':
    with build_lock():
        main()
