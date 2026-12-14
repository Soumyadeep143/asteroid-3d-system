#!/usr/bin/env python3
"""Check a Vercel build artifact for credentials before anyone ships it.

Three things are checked, because they fail in different ways:

1. Packaging. If the project has functions, Vercel records a filePathMap of every
   repository file a function can reach. This prints the mapped total and flags
   env-shaped and cache-shaped entries. A static-only project has no map at all,
   and this says so rather than reporting a zero as if it were a pass.
2. Build-time-public variables. REACT_APP_* (and VITE_*, NEXT_PUBLIC_*) are
   inlined into the browser bundle at build time, so a secret in one of them
   never appears in a filename scan. This enumerates them from the pulled
   production env and the tracked examples.
3. Values, not names. Every file in the artifact, including the shipped
   JavaScript, is scanned for credential shapes. Placeholders are allowed.

Run: python3 scripts/check_deployment_artifact.py [artifact-dir]
Exit code is 1 if anything credential-shaped is found.
"""

from __future__ import annotations

import json
import os
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DEFAULT_ARTIFACT = ROOT / ".vercel" / "output"

PUBLIC_PREFIXES = ("REACT_APP_", "VITE_", "NEXT_PUBLIC_")

ENV_SHAPED = re.compile(r"(^|/)\.env($|\.)|\.env\.(local|production|development|test)", re.IGNORECASE)
CACHE_SHAPED = re.compile(r"(^|/)(__pycache__|\.pytest_cache|\.mypy_cache|node_modules|\.next/cache|\.cache)(/|$)")

PLACEHOLDER = re.compile(
    r"(?i)(your[_-]?|<[a-z_]+>|xxx+|example|placeholder|changeme|dummy|sample|redacted|\.\.\.|test_?key|fake)"
)
# A placeholder marker only excuses a value next to it. A wide window is how a
# scanner passes a real key that happens to sit in a file that says "fake".
PLACEHOLDER_WINDOW = 20

CREDENTIAL_PATTERNS = [
    ("google-api-key", re.compile(r"AIza[0-9A-Za-z\-_]{35}")),
    ("openai-key", re.compile(r"sk-(?:proj-)?[A-Za-z0-9_\-]{20,}")),
    ("anthropic-key", re.compile(r"sk-ant-[A-Za-z0-9_\-]{20,}")),
    ("github-token", re.compile(r"gh[pousr]_[A-Za-z0-9]{30,}")),
    ("aws-access-key", re.compile(r"AKIA[0-9A-Z]{16}")),
    ("slack-token", re.compile(r"xox[baprs]-[A-Za-z0-9\-]{10,}")),
    ("jwt", re.compile(r"eyJ[A-Za-z0-9_\-]{10,}\.[A-Za-z0-9_\-]{10,}\.[A-Za-z0-9_\-]{10,}")),
    ("private-key-block", re.compile(r"-----BEGIN (?:RSA |EC |OPENSSH |PGP )?PRIVATE KEY-----")),
    ("supabase-service-role", re.compile(r"service_role[^A-Za-z0-9]{0,6}eyJ[A-Za-z0-9_\-]{10,}")),
    ("postgres-uri-with-password", re.compile(r"postgres(?:ql)?://[^\s:/@]+:[^\s@/]{6,}@")),
    ("vercel-oidc-token", re.compile(r"VERCEL_OIDC_TOKEN\s*=\s*[A-Za-z0-9_\-\.]{20,}")),
]


def read_env_file(path: Path) -> dict:
    values = {}
    try:
        for line in path.read_text(encoding="utf-8", errors="replace").splitlines():
            line = line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            key, _, value = line.partition("=")
            values[key.strip()] = value.strip().strip('"').strip("'")
    except OSError:
        pass
    return values


def artifact_files(artifact: Path) -> list:
    return sorted(p for p in artifact.rglob("*") if p.is_file())


def file_path_map_entries(artifact: Path) -> list:
    """Collect filePathMap entries from any function config in the artifact."""
    entries = []
    for config in artifact.rglob("*.json"):
        if ".vc-config" not in config.name and "config" not in config.name:
            continue
        try:
            data = json.loads(config.read_text(encoding="utf-8", errors="replace"))
        except (OSError, ValueError):
            continue
        stack = [data]
        while stack:
            node = stack.pop()
            if isinstance(node, dict):
                for key, value in node.items():
                    if key == "filePathMap" and isinstance(value, dict):
                        entries.extend(value.keys())
                    else:
                        stack.append(value)
            elif isinstance(node, list):
                stack.extend(node)
    return entries


def scan(path: Path) -> list:
    """Return credential-shaped hits in one file, ignoring placeholder lines."""
    try:
        text = path.read_text(encoding="utf-8", errors="replace")
    except OSError:
        return []
    hits = []
    for number, line in enumerate(text.splitlines(), start=1):
        for name, pattern in CREDENTIAL_PATTERNS:
            for match in pattern.finditer(line):
                start = max(0, match.start() - PLACEHOLDER_WINDOW)
                end = min(len(line), match.end() + PLACEHOLDER_WINDOW)
                if PLACEHOLDER.search(line[start:end]):
                    continue
                hits.append((name, path, number, match.group(0)[:12] + "..."))
    return hits


def main() -> int:
    artifact = Path(sys.argv[1]).resolve() if len(sys.argv) > 1 else DEFAULT_ARTIFACT
    if not artifact.exists():
        print(f"FAIL no artifact at {artifact}; run `vercel build --prod` first")
        return 1

    files = artifact_files(artifact)
    functions_dir = artifact / "functions"
    mapped = file_path_map_entries(artifact)
    print(f"artifact: {artifact}")
    print(f"files in artifact: {len(files)}")
    print(f"functions directory: {'present' if functions_dir.exists() else 'absent (static-only build)'}")
    print(f"filePathMap entries: {len(mapped) if mapped else 0}")

    if mapped:
        env_shaped = [m for m in mapped if ENV_SHAPED.search(m)]
        cache_shaped = [m for m in mapped if CACHE_SHAPED.search(m)]
        print(f"env-shaped mapped files: {len(env_shaped)}")
        for item in env_shaped:
            print(f"  env-shaped: {item}")
        print(f"cache-shaped mapped files: {len(cache_shaped)}")

    # Build-time-public variables: a secret here is compiled into the bundle.
    sources = [ROOT / ".vercel" / ".env.production.local", ROOT / ".env.example", ROOT / "frontend" / ".env.example", ROOT / "backend" / ".env.example"]
    public_hits = []
    for source in sources:
        for key, value in read_env_file(source).items():
            if key.startswith(PUBLIC_PREFIXES) and value and not PLACEHOLDER.search(value):
                for name, pattern in CREDENTIAL_PATTERNS:
                    if pattern.search(value):
                        public_hits.append((name, source, key))
    print(f"build-time-public variables scanned: {sum(1 for s in sources if s.exists())} file(s), secret-shaped: {len(public_hits)}")
    for name, source, key in public_hits:
        print(f"  SECRET IN PUBLIC VAR: {name} in {source.name}:{key}")

    hits = []
    for path in files:
        hits.extend(scan(path))
    print(f"credential-shaped values in artifact: {len(hits)}")
    for name, path, number, preview in hits:
        print(f"  {name} at {path.relative_to(artifact)}:{number} ({preview})")

    failed = bool(hits or public_hits)
    print("PASS" if not failed else "FAIL")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
