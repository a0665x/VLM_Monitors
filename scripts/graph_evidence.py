#!/usr/bin/env python3
"""Add explicit Gherkin, browser checks, Docker stages and CSS links before Graphify clustering."""
import argparse
import ast
from hashlib import sha256
import json
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "graphify-out"
INPUTS = ("Dockerfile", "spec/openapi-v1.json", "static/css/*.css", "tests/behavior/*.feature")
INDEX = OUT / "supplemental-hashes.json"
TAG = "vlm_evidence"


def supplemental():
    return {p.relative_to(ROOT).as_posix(): sha256(p.read_bytes()).hexdigest()
            for pattern in INPUTS for p in sorted(ROOT.glob(pattern))
            if p.is_file() and not p.is_symlink()}


def save(path, data):
    tmp = path.with_suffix(".next")
    tmp.write_text(json.dumps(data, ensure_ascii=False, indent=1))
    tmp.replace(path)


def identifier(value):
    return "vlm_" + re.sub("[^a-z0-9]+", "_", value.lower()).strip("_")


def route_handlers(nodes):
    """Match declared Flask methods and paths to Graphify function definitions."""
    handlers = {}
    for file in ("src/server.py","src/services/accounts.py","src/services/mobile.py","src/services/stream_gateway.py",
                 "src/services/agent_api.py","src/services/archive.py","src/services/timeline.py",
                 "src/services/decision_install.py"):
        labels = {(n["label"],n.get("source_location")): n["id"] for n in nodes if n.get("source_file")==file}
        for func in ast.walk(ast.parse((ROOT/file).read_text())):
            if not isinstance(func,ast.FunctionDef):
                continue
            for deco in func.decorator_list:
                if not (isinstance(deco,ast.Call) and isinstance(deco.func,ast.Attribute)
                        and deco.func.attr in {"route","get","post"} and deco.args
                        and isinstance(deco.args[0],ast.Constant)):
                    continue
                endpoint = deco.args[0].value
                if not endpoint.startswith('/proxy/'):
                    endpoint = re.sub(r'<(?:[^:>]+:)?([^>]+)>', r'{\1}', endpoint)
                methods = next((ast.literal_eval(k.value) for k in deco.keywords if k.arg=="methods"),
                               ["GET" if deco.func.attr=="route" else deco.func.attr.upper()])
                for method in methods:
                    key = (func.name+"()",f"L{func.lineno}")
                    if key in labels:
                        handlers[method,endpoint] = labels[key]
    return handlers


def evidence(graph):
    """Regenerate only our nodes and edges. Existing AST and semantic evidence stays intact."""
    files = supplemental()
    nodes = [n for n in graph["nodes"] if not n.get(TAG)]
    edges = [e for e in graph["edges"] if not e.get(TAG)]
    lookup = {}
    for node in nodes:
        source = node.get("source_file") or ""
        if node.get("file_type") == "document" or node.get("label") == Path(source).name:
            lookup[source] = node["id"]
    seen = {n["id"] for n in nodes}

    def add(path, label, lineno=1, kind="code"):
        key = identifier(path + "_" + str(lineno))
        if key in seen:
            raise ValueError("Duplicate supplemental ID " + key)
        seen.add(key)
        nodes.append({"id":key, "label":label, "source_file":path, "source_location":f"L{lineno}",
                      "file_type":kind, "_origin":"ast", TAG:True})
        return key

    def link(source, target, file, line, relation="references"):
        if source not in seen or target not in seen:
            raise ValueError(f"Missing graph anchor at {file}:{line}")
        edges.append({"source":source, "target":target, "relation":relation, "confidence":"EXTRACTED",
                      "confidence_score":1.0, "weight":1.0, "source_file":file,
                      "source_location":f"L{line}", "_origin":"ast", TAG:True})

    for file in files:
        if file not in lookup:
            lookup[file] = add(file, Path(file).name)
    api = "spec/openapi-v1.json"
    content = (ROOT/api).read_text()
    handlers = route_handlers(nodes)
    for path, operations in json.loads(content)["paths"].items():
        for method, detail in operations.items():
            if not isinstance(detail, dict) or "operationId" not in detail:
                continue
            pattern = r'"operationId"\s*:\s*' + re.escape(json.dumps(detail["operationId"]))
            match = re.search(pattern,content)
            number = content[:match.start()].count("\n")+1
            method = method.upper()
            key = add(api, f"{method} {path} · {detail['operationId']}", number, "concept")
            link(lookup[api],key,api,number,"contains")
            route = "/proxy/webrtc/<path:resource>" if path.startswith("/proxy/webrtc/") else path
            link(key,handlers[method,route],api,number)

    for file, parent in list(lookup.items()):
        if file != "Dockerfile" and not file.endswith((".feature",".md",".html",".cjs")):
            continue
        path = ROOT / file
        if not path.is_file() or not path.resolve().is_relative_to(ROOT):
            continue
        for number, line in enumerate(path.read_text().splitlines(), 1):
            if file.endswith(".feature"):
                match = re.match(r"\s*Scenario(?: Outline)?:\s*(.+)", line)
                if match:
                    link(parent, add(file, match[1], number, "concept"), file, number, "contains")
            elif file == "Dockerfile":
                match = re.match(r"FROM\s+\S+\s+AS\s+(\S+)", line, re.I)
                if match:
                    # First stage and the file itself may start on the same line.
                    stage_id = identifier("docker_stage_" + match[1])
                    if stage_id in seen:
                        raise ValueError("Duplicate Docker stage")
                    seen.add(stage_id)
                    nodes.append({"id":stage_id,"label":"Docker stage " + match[1],"source_file":file,
                                  "source_location":f"L{number}","file_type":"code","_origin":"ast",TAG:True})
                    link(parent, stage_id, file, number, "contains")
            elif file == "scripts/validate-platform.cjs":
                match = re.match(r"\s*await check\('([^']+)'",line)
                if match:
                    link(parent,add(file,match[1],number,"concept"),file,number,"contains")
            elif file.endswith(".html"):
                for style in re.findall(r'href="/(static/css/[^"?]+\.css)',line):
                    if style in files:
                        link(parent,lookup[style],file,number)
            elif file.endswith(".md"):
                for ref in re.findall(r'\]\(([^)\s]+)\)',line):
                    if "://" in ref:
                        continue
                    target = (path.parent/ref.split("#")[0]).resolve()
                    if target.is_relative_to(ROOT) and target.relative_to(ROOT).as_posix() in files:
                        link(parent,lookup[target.relative_to(ROOT).as_posix()],file,number)

    for path in sorted((ROOT/"tests/behavior").glob("test_*.py")):
        file = path.relative_to(ROOT).as_posix()
        for statement in ast.parse(path.read_text()).body:
            if (isinstance(statement,ast.Expr) and isinstance(statement.value,ast.Call)
                    and isinstance(statement.value.func,ast.Name) and statement.value.func.id=="scenarios"):
                for arg in statement.value.args:
                    if isinstance(arg,ast.Constant) and isinstance(arg.value,str):
                        target = (path.parent/arg.value).relative_to(ROOT).as_posix()
                        if target in files:
                            link(lookup[file],lookup[target],file,statement.lineno)
    return {**graph, "nodes":nodes, "edges":edges}


def verify():
    files = supplemental()
    if not INDEX.exists() or json.loads(INDEX.read_text()) != files:
        raise SystemExit("Supplemental sources changed or missing. Refresh the graph.")
    graph = json.loads((OUT/"graph.json").read_text())
    rows = [n for n in graph["nodes"] if n.get(TAG)]
    if not set(files) <= {n["source_file"] for n in rows}:
        raise SystemExit("Supplemental evidence missing from graph.json")
    for file, regex in [("spec/openapi-v1.json",r'^\s*"operationId"'),
                        ("tests/behavior/platform.feature",r"^\s*Scenario(?: Outline)?:"),
                        ("scripts/validate-platform.cjs",r"^\s*await check\(")]:
        lines = (ROOT/file).read_text().splitlines()
        expected = {f"L{i}" for i,line in enumerate(lines,1) if re.match(regex,line)}
        actual = {n["source_location"] for n in rows if n["source_file"]==file and n["file_type"]=="concept"}
        if not actual or actual != expected:
            raise SystemExit(f"Missing scenario evidence for {file}")
    print(f"Supplemental evidence verified for {len(files)} files and {len(rows)} nodes.")


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--attach", action="store_true",
                        help="Enrich .graphify_extract.json before build and export. Default verifies the final graph.")
    if parser.parse_args().attach:
        path = OUT/".graphify_extract.json"
        result = evidence(json.loads(path.read_text()))
        save(path,result)
        save(INDEX,supplemental())
        print(f"Attached {sum(bool(n.get(TAG)) for n in result['nodes'])} evidence nodes.")
    else:
        verify()


if __name__ == "__main__":
    main()
