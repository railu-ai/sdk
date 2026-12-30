#!/usr/bin/env python3
"""Write ``railu/_ops.py``: one method for every /v1 operation that has no hand-written method (Epic 138 P8).

Each method is named after its operationId in snake_case (``listDeals`` -> ``client.list_deals()``). Path parameters are
positional, in path order; query and header parameters are keyword-only; a request body is the keyword ``body``. Every
call goes through the client's one ``_request`` (the same key, timeout, errors and money-safety rule: a write is never
retried). Standard library only. Run after a contract change:  python3 scripts/gen_ops.py
"""
from __future__ import annotations

import json
import sys
import keyword
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CONTRACT = ROOT.parent / "sdk" / "openapi.json"
OUT = ROOT / "railu" / "_ops.py"
VERBS = ("get", "post", "put", "patch", "delete")


def snake(s: str) -> str:
    s = re.sub(r"([a-z0-9])([A-Z])", r"\1_\2", s)
    s = re.sub(r"([A-Z]+)([A-Z][a-z])", r"\1_\2", s)
    s = re.sub(r"[^0-9a-zA-Z]+", "_", s).strip("_").lower()
    return s + "_" if keyword.iskeyword(s) else s


def ident(name: str, taken: set) -> str:
    n = snake(name) or "param"
    if n[0].isdigit():
        n = "p_" + n
    while n in taken:
        n += "_"
    taken.add(n)
    return n


def one_line(s: str, n: int = 110) -> str:
    s = " ".join(str(s or "").split()).replace('"""', "'''").replace("\\", "\\\\")
    return s if len(s) <= n else s[: n - 1].rstrip() + "…"


def render(spec: dict, hand: dict, reserved: set) -> str:
    out = ['"""Generated /v1 methods (scripts/gen_ops.py from ../sdk/openapi.json); do not edit by hand.',
           "",
           "One method per operation the hand-written client does not cover; ``Railu`` inherits them. The contract:",
           "https://api.railu.ai/v1/openapi.json. tests/test_parity.py checks this file is what the generator writes.",
           '"""', "", "from __future__ import annotations", "", "import urllib.parse", "from typing import Any, Optional",
           "", "", "def _q(v: Any) -> str:", "    return urllib.parse.quote(str(v), safe='')", "", "",
           "class _GeneratedOps:", "    # every method calls the client's _request; Railu provides it"]
    gen = {}
    for path, methods in spec["paths"].items():
        for verb in VERBS:
            op = methods.get(verb)
            if not op or op["operationId"] in hand:
                continue
            oid = op["operationId"]
            name = snake(oid)
            if name in reserved or name in gen.values():
                name = "op_" + name
            taken = {"self", "body"}
            params = [p for p in (methods.get("parameters") or []) + (op.get("parameters") or []) if isinstance(p, dict) and "name" in p]
            path_names = re.findall(r"\{([^}]+)\}", path)
            pmap = {pn: ident(pn, taken) for pn in path_names}
            qps = [(p["name"], ident(p["name"], taken), bool(p.get("required"))) for p in params if p.get("in") == "query"]
            hps = [(p["name"], ident(p["name"], taken), bool(p.get("required"))) for p in params if p.get("in") == "header" and p["name"].lower() != "authorization"]
            has_body = bool(op.get("requestBody"))
            body_req = has_body and bool(op["requestBody"].get("required"))
            sig = ["self"] + [f"{pmap[pn]}: str" for pn in path_names]
            kw = []
            if has_body:
                kw.append("body: dict" if body_req else "body: Optional[dict] = None")
            for _, py, req in qps + hps:
                kw.append(f"{py}: Any" if req else f"{py}: Optional[Any] = None")
            if kw:
                sig += ["*"] + kw
            fpath = path
            for pn in path_names:
                fpath = fpath.replace("{" + pn + "}", "{_q(" + pmap[pn] + ")}")
            summary = one_line(op.get("summary") or op.get("description") or "")
            out += ["", f"    def {name}({', '.join(sig)}) -> Any:",
                    f'        """{verb.upper()} {path}{(" — " + summary) if summary else ""}"""']
            args = [f'"{verb.upper()}"', f'f"{fpath}"' if path_names else f'"{path}"']
            if qps:
                out.append("        query = {k: v for k, v in {" + ", ".join(f'"{n}": {py}' for n, py, _ in qps) + "}.items() if v is not None}")
                args.append("query=query or None")
            if hps:
                out.append("        headers = {" + ", ".join(f'"{n}": {py}' for n, py, _ in hps) + "}")
                args.append("headers_extra=headers")
            if has_body:
                args.append("body=body")
            out.append(f"        return self._request({', '.join(args)})  # type: ignore[attr-defined]")
            gen[oid] = name
    out += ["", "", "# operationId -> the generated call path (read by tests/test_parity.py)", "GENERATED_OPS = {"]
    out += [f'    "{oid}": "Railu.{n}",' for oid, n in sorted(gen.items())]
    out += ["}", ""]
    return "\n".join(out)


def reserved_names() -> set:
    """Attribute names the hand-written Railu already uses (methods and resource groups): never shadow them."""
    src = (ROOT / "railu" / "client.py").read_text(encoding="utf-8")
    body = src[src.index("\nclass Railu"):]
    return set(re.findall(r"^    def (\w+)\(", body, re.M)) | set(re.findall(r"^        self\.(\w+) = ", body, re.M))


def hand_ops() -> dict:
    import importlib.util  # load the file alone: importing the package would import _ops, which we are writing
    spec = importlib.util.spec_from_file_location("_coverage", ROOT / "railu" / "_coverage.py")
    mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)
    return mod.HAND_OPS


def main() -> None:
    text = render(json.loads(CONTRACT.read_text(encoding="utf-8")), hand_ops(), reserved_names())
    # Epic 154 P2: --check compares and never writes (the release gate); exit 1 when the SDK lags the contract
    if "--check" in sys.argv[1:]:
        if OUT.read_text(encoding="utf-8") != text:
            print(f"{OUT.relative_to(ROOT)} is stale: run python3 scripts/gen_ops.py"); sys.exit(1)
        print(f"{OUT.relative_to(ROOT)} matches the contract"); return
    OUT.write_text(text, encoding="utf-8")
    print(f"wrote {OUT.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
