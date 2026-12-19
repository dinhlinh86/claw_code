import hashlib
import json
import os
import sys
from pathlib import Path
from typing import Tuple

ROOT = Path.cwd()
SESSIONS_DIR = ROOT / ".port_sessions"
SESSIONS_DIR.mkdir(exist_ok=True)

COMMANDS = [
    "protocol-version",
    "json-bridge",
    "summary",
    "manifest",
    "setup-report",
    "command-graph",
    "tool-pool",
    "bootstrap-graph",
    "parity-audit",
    "flush-transcript",
    "commands",
    "tools",
    "route",
    "bootstrap",
    "turn-loop",
    "load-session",
    "exec-command",
    "exec-tool",
    "show-command",
    "show-tool",
]

TOOLS = [
    "McpAuthTool",
    "FileReadTool",
    "FileEditTool",
    "GlobTool",
    "GrepTool",
    "LsTool",
]


def session_id_from_text(text: str) -> str:
    return hashlib.sha1(text.encode("utf-8")).hexdigest()[:16]


def parse_option(args, name, default=None):
    if name not in args:
        return default
    index = args.index(name)
    if index + 1 >= len(args):
        return default
    return args[index + 1]


def write_session(prompt: str, source: str) -> Tuple[str, Path]:
    session_id = session_id_from_text(f"{source}:{prompt}")
    session_path = SESSIONS_DIR / f"{session_id}.json"
    payload = {
        "session_id": session_id,
        "prompt": prompt,
        "source": source,
        "messages": [
            {"role": "user", "content": prompt},
            {"role": "assistant", "content": f"handled via {source}"},
        ],
        "token_usage": {"in": 42, "out": 21},
    }
    session_path.write_text(json.dumps(payload, indent=2), encoding="utf-8")
    return session_id, session_path


def list_with_limit(items, args):
    limit_raw = parse_option(args, "--limit")
    limit = int(limit_raw) if limit_raw else len(items)
    query = parse_option(args, "--query")
    filtered = items
    if query:
        filtered = [item for item in items if query.lower() in item.lower()]
    return filtered[:limit]


def main() -> int:
    args = sys.argv[1:]
    if not args:
        print("missing command", file=sys.stderr)
        return 1

    command = args[0]
    rest = args[1:]

    if command == "json-bridge":
        try:
            request = json.loads(rest[0] if rest else "{}")
            if request.get("protocol_version") != 1:
                print(json.dumps({"protocol_version": 1, "ok": False, "error": {"code": "unsupported_version", "message": "protocol_version must be 1"}}))
                return 0
            print(json.dumps({"protocol_version": 1, "ok": True, "data": {"action": request.get("action"), "payload": request.get("payload", {})}}))
            return 0
        except (TypeError, ValueError) as error:
            print(json.dumps({"protocol_version": 1, "ok": False, "error": {"code": "invalid_request", "message": str(error)}}))
            return 0

    if command == "protocol-version":
        print(json.dumps({"protocol_version": 1, "fixture": True}))
        return 0

    if command == "summary":
        print("Python Porting Workspace Summary\n- fixture bridge ready")
        return 0

    if command == "manifest":
        print("# Manifest\ncommands=18\ntools=6")
        return 0

    if command == "setup-report":
        print("# Setup Report\nPrefetches: 3\nWorkspace: fixture")
        return 0

    if command == "command-graph":
        print("# Command Graph\nBuiltins:\n- summary\n- commands")
        return 0

    if command == "tool-pool":
        print("# Tool Pool\nTool count: 6")
        return 0

    if command == "bootstrap-graph":
        print("# Bootstrap Graph\nquery engine submit loop")
        return 0

    if command == "parity-audit":
        print("# Parity Audit\nstatus=fixture-ok")
        return 0

    if command == "commands":
        print("# Commands\n" + "\n".join(f"- {item}" for item in list_with_limit(COMMANDS, rest)))
        return 0

    if command == "tools":
        print("# Tools\n" + "\n".join(f"- {item}" for item in list_with_limit(TOOLS, rest)))
        return 0

    if command == "route":
        prompt = rest[0] if rest else ""
        limit = parse_option(rest, "--limit", "3")
        print(f"# Route\nprompt={prompt}\nlimit={limit}")
        return 0

    if command == "bootstrap":
        prompt = rest[0] if rest else ""
        limit = parse_option(rest, "--limit", "3")
        _, session_path = write_session(prompt, "bootstrap")
        print(f"# Bootstrap\nlimit={limit}\nPersisted session path: {session_path}")
        return 0

    if command == "flush-transcript":
        prompt = rest[0] if rest else ""
        _, session_path = write_session(prompt, "flush-transcript")
        print(f"{session_path}\nflushed=True")
        return 0

    if command == "turn-loop":
        prompt = rest[0] if rest else ""
        max_turns = parse_option(rest, "--max-turns", "2")
        structured = "--structured-output" in rest
        print(
            "## Turn 1\n"
            f"prompt={prompt}\n"
            f"max_turns={max_turns}\n"
            f"structured={str(structured).lower()}\n"
            "stop_reason=completed"
        )
        return 0

    if command == "load-session":
        session_id = rest[0] if rest else ""
        session_path = SESSIONS_DIR / f"{session_id}.json"
        data = json.loads(session_path.read_text(encoding="utf-8"))
        print(
            f"session_id={data['session_id']}\n"
            f"messages={len(data['messages'])}\n"
            f"in={data['token_usage']['in']} out={data['token_usage']['out']}"
        )
        return 0

    if command == "exec-command":
        name = rest[0] if len(rest) > 0 else ""
        prompt = rest[1] if len(rest) > 1 else ""
        print(f"Mirrored command '{name}'\nprompt={prompt}")
        return 0

    if command == "exec-tool":
        name = rest[0] if len(rest) > 0 else ""
        payload = rest[1] if len(rest) > 1 else ""
        print(f"Mirrored tool '{name}'\npayload={payload}")
        return 0

    if command == "show-command":
        name = rest[0] if rest else ""
        print(f"# Command {name}\nkind=fixture")
        return 0

    if command == "show-tool":
        name = rest[0] if rest else ""
        print(f"# Tool {name}\nkind=fixture")
        return 0

    print(f"unsupported command: {command}", file=sys.stderr)
    return 1


if __name__ == "__main__":
    raise SystemExit(main())
