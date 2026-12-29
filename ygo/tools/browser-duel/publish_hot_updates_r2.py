"""Upload SHA-256 verified hot-update artifacts to Cloudflare R2 (Channel B mirror).

Pure Python stdlib (no third-party packages required in CI).
Immutable content-hashed JS/JSON files are uploaded first (skipping identical objects
already in R2 via HEAD ETag/Content-Length match); manifest.json is uploaded last
with a short Cache-Control TTL for atomic cutover.
"""
from datetime import datetime, timezone
from pathlib import Path
import argparse
import hashlib
import hmac
import json
import os
import sys
import time
import urllib.error
import urllib.parse
import urllib.request

ROOT = Path(__file__).resolve().parents[2]
DEFAULT_DIST = ROOT / 'work/hot-updates/dist'
IMMUTABLE_CACHE = 'public, max-age=31536000, immutable'
MANIFEST_CACHE = 'public, max-age=60, must-revalidate'


def request_s3(method, endpoint, bucket, key, access, secret, extra=None, body=None, timeout=30, allow_404=False):
    endpoint_parts = urllib.parse.urlsplit(endpoint)
    if (
        endpoint_parts.scheme != 'https'
        or not endpoint_parts.netloc.endswith('.r2.cloudflarestorage.com')
        or endpoint_parts.path not in ('', '/')
        or endpoint_parts.query
        or endpoint_parts.fragment
    ):
        raise ValueError('Expected a Cloudflare R2 HTTPS S3 endpoint')
    path = f'/{bucket}/' + urllib.parse.quote(key.lstrip('/'), safe='/-_.~')
    opener = (
        urllib.request.build_opener(urllib.request.ProxyHandler({}))
        if os.environ.get('MDPRO3_R2_DIRECT') == '1'
        else urllib.request.build_opener()
    )
    payload = body or b''
    for attempt in range(1, 4):
        now = datetime.now(timezone.utc)
        stamp, day = now.strftime('%Y%m%dT%H%M%SZ'), now.strftime('%Y%m%d')
        payload_hash = hashlib.sha256(payload).hexdigest()
        headers = {
            'host': endpoint_parts.netloc,
            'x-amz-date': stamp,
            'x-amz-content-sha256': payload_hash,
            **{k.lower(): v for k, v in (extra or {}).items()},
        }
        names = ';'.join(sorted(headers))
        canonical_headers = ''.join(f"{k}:{' '.join(headers[k].split())}\n" for k in sorted(headers))
        canonical = '\n'.join([method, path, '', canonical_headers, names, payload_hash])
        scope = f'{day}/auto/s3/aws4_request'
        string_to_sign = '\n'.join([
            'AWS4-HMAC-SHA256',
            stamp,
            scope,
            hashlib.sha256(canonical.encode()).hexdigest(),
        ])
        signing_key = ('AWS4' + secret).encode()
        for value in (day, 'auto', 's3', 'aws4_request'):
            signing_key = hmac.new(signing_key, value.encode(), hashlib.sha256).digest()
        signature = hmac.new(signing_key, string_to_sign.encode(), hashlib.sha256).hexdigest()
        headers['Authorization'] = (
            f'AWS4-HMAC-SHA256 Credential={access}/{scope}, SignedHeaders={names}, Signature={signature}'
        )
        headers['User-Agent'] = 'MDPro3-HotUpdates-R2/1.0'
        req = urllib.request.Request(
            endpoint.rstrip('/') + path,
            method=method,
            data=payload if method == 'PUT' else None,
            headers=headers,
        )
        try:
            with opener.open(req, timeout=timeout) as response:
                return response.status, {k.lower(): v for k, v in response.headers.items()}, response.read()
        except urllib.error.HTTPError as error:
            if allow_404 and error.code == 404:
                return 404, {}, b''
            if error.code not in (408, 429, 500, 502, 503, 504) or attempt == 3:
                err_body = error.read(1200).decode('utf8', errors='replace')
                raise RuntimeError(f'S3 HTTP {error.code} for {key}: {err_body}') from None
        except (urllib.error.URLError, OSError):
            if attempt == 3:
                raise RuntimeError(f'S3 connection failed for {key} after retries') from None
        time.sleep(attempt)


def content_type_for(filename: str) -> str:
    if filename.endswith('.mjs') or filename.endswith('.js'):
        return 'text/javascript; charset=utf-8'
    if filename.endswith('.json'):
        return 'application/json; charset=utf-8'
    return 'application/octet-stream'


def verify_file(dist_dir: Path, filename: str, expected_sha256: str, expected_bytes: int) -> bytes:
    file_path = dist_dir / filename
    if not file_path.is_file():
        raise FileNotFoundError(f'Missing hot-update file: {file_path}')
    data = file_path.read_bytes()
    if len(data) != expected_bytes:
        raise ValueError(f'Size mismatch for {filename}: {len(data)} != {expected_bytes}')
    actual_sha = hashlib.sha256(data).hexdigest()
    if actual_sha != expected_sha256:
        raise ValueError(f'SHA-256 mismatch for {filename}: {actual_sha} != {expected_sha256}')
    return data


def main() -> int:
    parser = argparse.ArgumentParser(description='Publish hot-update pack to Cloudflare R2')
    parser.add_argument('--dist', default=str(DEFAULT_DIST), help='Path to built hot-updates dist directory')
    parser.add_argument('--prefix', default=os.environ.get('MDPRO3_R2_HOT_PREFIX', 'hot-updates'))
    parser.add_argument('--bucket', default=os.environ.get('MDPRO3_R2_BUCKET', 'ygo-assets'))
    parser.add_argument('--require-credentials', action='store_true')
    args = parser.parse_args()

    access = os.environ.get('MDPRO3_R2_ACCESS_KEY_ID') or os.environ.get('RCLONE_CONFIG_MDPRO3R2_ACCESS_KEY_ID')
    secret = os.environ.get('MDPRO3_R2_SECRET_ACCESS_KEY') or os.environ.get('RCLONE_CONFIG_MDPRO3R2_SECRET_ACCESS_KEY')
    endpoint = os.environ.get('MDPRO3_R2_ENDPOINT') or os.environ.get('RCLONE_CONFIG_MDPRO3R2_ENDPOINT')
    if not (access and secret and endpoint):
        msg = '[hot-updates-r2] R2 credentials not configured; skipping Channel B mirror.'
        if args.require_credentials:
            print(msg, file=sys.stderr)
            return 1
        print(msg)
        return 0

    dist_dir = Path(args.dist).resolve()
    manifest_path = dist_dir / 'manifest.json'
    manifest_bytes = manifest_path.read_bytes()
    manifest = json.loads(manifest_bytes.decode('utf8'))
    if manifest.get('schema') != 'mdpro3-hot-update-1':
        raise ValueError(f"Unsupported hot-update schema: {manifest.get('schema')}")

    immutable_files = []
    for chunk_name, meta in sorted(manifest['chunks'].items()):
        immutable_files.append((chunk_name, meta['sha256'], meta['bytes']))
    worker = manifest['worker']
    immutable_files.append((worker['file'], worker['sha256'], worker['bytes']))
    for ref in manifest['data'].values():
        if ref:
            immutable_files.append((ref['file'], ref['sha256'], ref['bytes']))

    prefix = args.prefix.strip('/')
    uploaded = 0
    skipped = 0
    bytes_uploaded = 0

    for filename, expected_sha, expected_bytes in immutable_files:
        data = verify_file(dist_dir, filename, expected_sha, expected_bytes)
        md5_etag = f'"{hashlib.md5(data).hexdigest()}"'
        key = f'{prefix}/{filename}'
        status, headers, _ = request_s3('HEAD', endpoint, args.bucket, key, access, secret, allow_404=True)
        if status == 200 and headers.get('etag') == md5_etag and int(headers.get('content-length', '-1')) == len(data):
            skipped += 1
            continue
        request_s3(
            'PUT',
            endpoint,
            args.bucket,
            key,
            access,
            secret,
            extra={
                'content-type': content_type_for(filename),
                'cache-control': IMMUTABLE_CACHE,
            },
            body=data,
        )
        uploaded += 1
        bytes_uploaded += len(data)

    # Atomic cutover: upload manifest.json last once every referenced object is live.
    manifest_key = f'{prefix}/manifest.json'
    request_s3(
        'PUT',
        endpoint,
        args.bucket,
        manifest_key,
        access,
        secret,
        extra={
            'content-type': 'application/json; charset=utf-8',
            'cache-control': MANIFEST_CACHE,
        },
        body=manifest_bytes,
    )
    uploaded += 1
    bytes_uploaded += len(manifest_bytes)

    print(
        json.dumps(
            {
                'version': manifest['version'],
                'prefix': prefix,
                'uploaded': uploaded,
                'skipped': skipped,
                'bytesUploaded': bytes_uploaded,
            },
            ensure_ascii=True,
        ),
        flush=True,
    )
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
