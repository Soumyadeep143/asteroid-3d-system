#!/usr/bin/env python3
"""Self-test for the artifact credential scanner.

A scanner that has never failed is not a control, and a scanner that has never
seen a realistic key is not a scanner. Each provider pattern is exercised with a
real-shaped value, every hit must be reported by pattern name, a genuine
placeholder must not be reported, and a real key near the word "fake" must still
be caught.

The fixtures are assembled at runtime from fragments on purpose. This
repository must not contain a literal credential-shaped string: GitHub push
protection refuses such a push, and that refusal is correct even when the value
is a test fixture. No fragment below is long enough to match a provider pattern
on its own, and the assembled value is still real-shaped, so the scanner is
exercised against exactly what it has to catch.
"""

from __future__ import annotations

import importlib.util
import sys
import tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
spec = importlib.util.spec_from_file_location("checker", HERE / "check_deployment_artifact.py")
checker = importlib.util.module_from_spec(spec)
spec.loader.exec_module(checker)


def _key(*chunks: str) -> str:
    return "".join(chunks)


SAMPLES = {
    "google-api-key": _key("AIza", "SyD3xK9mQ", "2pLr7vBn4", "Tf8Ws1Yh6Jc0Za5Ed"),
    "openai-key": _key("sk", "-", "proj", "-", "Xy7Qm2Lp9Rt4Vb6Nc1Ws8Kd3Hf5Jg0Az"),
    "anthropic-key": _key("sk", "-", "ant", "-", "api03", "-", "Ab7Cd2Ef5Gh8Ij1Kl4Mn7Op0Qr3St6Uv"),
    "github-token": _key("ghp", "_", "9fK2mQ7p", "Lr4vBn8Tf1Ws6Yh3Jc5Za0Ed2Xg"),
    "aws-access-key": _key("AKIA", "3KJ7QM2P", "LR4VBN8T"),
    "slack-token": _key("xoxb", "-", "2749183650", "-8471926350-", "Kq7mPz2Lr9Vb4Nc8Tf1W"),
    "jwt": _key(
        "eyJhbGci", "OiJIUzI1", "NiJ9",
        ".eyJzdWIi", "OiIxMjM0", "NTY3ODkw", "In0",
        ".dozjgNry", "P4J3jVmN", "Hl0w5N_X", "gL0n3I9P", "lFUP0THs", "R8U",
    ),
    "private-key-block": _key("-----BEGIN ", "RSA PRIVATE KEY", "-----"),
    "supabase-service-role": _key(
        "service_role", "=",
        "eyJhbGci", "OiJIUzI1", "NiJ9",
        ".eyJyb2xl", "Ijoic2Vy", "dmljZV9y", "b2xlIn0",
        ".abc123",
    ),
    "postgres-uri-with-password": _key(
        "postgres", "://", "app", ":", "Zq7mP2xLr9Vb4Nc8", "@", "db.internal", ":5432/app",
    ),
    "vercel-oidc-token": _key(
        "VERCEL_OIDC", "_TOKEN=",
        "eyJhbGci", "OiJSUzI1", "NiIsImtp", "ZCI6InZl", "cmMifQ",
        ".payload.sig",
    ),
}

PLACEHOLDER_LINES = [
    'OPENAI_API_KEY="your-key-here"',
    "GITHUB_TOKEN=<token>",
    "apiKey: 'placeholder'",
]


def main() -> int:
    failures = []
    with tempfile.TemporaryDirectory() as tmp:
        root = Path(tmp)
        for name, value in SAMPLES.items():
            sample = root / f"{name}.js"
            sample.write_text(f'const value = "{value}";\n', encoding="utf-8")
            found = {hit[0] for hit in checker.scan(sample)}
            if name not in found:
                failures.append(f"{name}: planted key not reported (found: {sorted(found) or 'nothing'})")
            else:
                print(f"ok   {name} reported")
            sample.unlink()

        placeholders = root / "placeholders.env"
        placeholders.write_text("\n".join(PLACEHOLDER_LINES) + "\n", encoding="utf-8")
        if checker.scan(placeholders):
            failures.append("placeholder lines were reported")
        else:
            print("ok   placeholder lines are not reported")

        near = root / "near-fake.js"
        prefix = '// the word fake appears here, well clear of the value: '
        assert len(prefix) - prefix.index("fake") - len("fake") > checker.PLACEHOLDER_WINDOW
        near.write_text(f"{prefix}{SAMPLES['openai-key']}\n", encoding="utf-8")
        if not any(hit[0] == "openai-key" for hit in checker.scan(near)):
            failures.append("a real key beyond the placeholder window was skipped")
        else:
            print("ok   a real key near a placeholder word is still reported")

    for line in failures:
        print("FAIL " + line)
    print("PASS" if not failures else "FAIL")
    return 1 if failures else 0


if __name__ == "__main__":
    sys.exit(main())
