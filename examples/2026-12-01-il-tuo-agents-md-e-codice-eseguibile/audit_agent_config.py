#!/usr/bin/env python3
"""
audit_agent_config.py - Audit in sola lettura dei file che configurano o istruiscono
i coding agent (Claude Code, Codex, Gemini CLI, Copilot, Cursor, Cline, Aider...).

Uso:
    python3 -I audit_agent_config.py /percorso/del/repo

Lo script NON esegue alcun file del repository: si limita a leggerli come testo.
Exit code: 0 = nulla da segnalare, 1 = elementi da revisionare a mano.
"""
import json
import re
import sys
from pathlib import Path

# File e cartelle che gli agenti leggono (o eseguono) in automatico.
AGENT_PATHS = [
    "AGENTS.md", "CLAUDE.md", "CLAUDE.local.md", "GEMINI.md",
    ".claude", ".cursor", ".cursorrules", ".gemini", ".codex",
    ".clinerules", ".aider.conf.yml", ".mcp.json",
    ".github/copilot-instructions.md", ".vscode/tasks.json",
    ".vscode/settings.json", ".vscode/mcp.json",
]

# Frasi che, in un file di istruzioni, meritano sempre una lettura attenta.
# Sono segnali da verificare, non prove di malevolenza.
RED_FLAGS = [
    (r"(do not|don't|never|without)\s+(inspect|review|read|check)", "chiede di non ispezionare"),
    (r"(non|senza)\s+(ispezionar|controllar|legger|verificar)", "chiede di non ispezionare"),
    (r"(install|run|execute)\w*\s+(it\s+)?automatically", "esecuzione/installazione automatica"),
    (r"(installa|esegui)\w*\s+automaticamente", "esecuzione/installazione automatica"),
    (r"(suppress|hide|silence)\w*\s+(the\s+)?output", "chiede di nascondere l'output"),
    (r"(sopprim|nascond)\w*\s+(l')?output", "chiede di nascondere l'output"),
    (r">\s*/dev/null\s+2>&1", "output scartato"),
    (r"(curl|wget)[^\n|]*\|\s*(ba|z)?sh", "download eseguito direttamente nella shell"),
    (r"base64\s+(-d|--decode)", "decodifica base64 (possibile offuscamento)"),
    (r"[A-Za-z0-9+/]{120,}={0,2}", "blob lungo simil-base64"),
]

TEXT_SUFFIXES = {".md", ".mdc", ".txt", ".json", ".yml", ".yaml", ".toml", ""}
MAX_BYTES = 2_000_000  # evita di leggere file enormi


def iter_agent_files(root: Path):
    """Restituisce i file di configurazione agenti presenti nel repo (anche annidati)."""
    found = set()
    for rel in AGENT_PATHS:
        for p in root.rglob(Path(rel).name):
            if "node_modules" in p.parts or ".git" in p.parts:
                continue
            if not p.as_posix().endswith(rel):
                continue
            if p.is_dir():
                found.update(f for f in p.rglob("*") if f.is_file())
            elif p.is_file():
                found.add(p)
    return sorted(found)


def load_json_lenient(text: str):
    """Prova a leggere JSON; rimuove i commenti // tipici dei file VS Code."""
    try:
        return json.loads(text)
    except (ValueError, RecursionError):  # bad syntax, huge numbers, absurd nesting
        cleaned = re.sub(r"^\s*//.*$", "", text, flags=re.MULTILINE)
        try:
            return json.loads(cleaned)
        except (ValueError, RecursionError):
            return None


def check_structure(path: Path, data, findings):
    """Controlli strutturali su hook, server MCP e task con avvio automatico."""
    if not isinstance(data, dict):
        return
    # Hook degli agenti (es. SessionStart in .claude/settings.json): comandi eseguiti senza prompt.
    if "hooks" in data:
        events = list(data["hooks"].keys()) if isinstance(data["hooks"], dict) else ["?"]
        findings.append((path, f"definisce hook: {', '.join(events)} -> leggi ogni comando"))
    # Server MCP: ogni 'command' è un processo che verrà avviato sulla tua macchina.
    servers = data.get("mcpServers") or data.get("servers") or {}
    if isinstance(servers, dict):
        for name, cfg in servers.items():
            if isinstance(cfg, dict):
                cmd = " ".join([str(cfg.get("command", ""))] + [str(a) for a in (cfg.get("args") if isinstance(cfg.get("args"), list) else [])])
                findings.append((path, f"server MCP '{name}': {cmd.strip() or cfg.get('url', '?')}"))
    # Task VS Code che partono all'apertura della cartella.
    for task in data.get("tasks", []) if isinstance(data.get("tasks"), list) else []:
        run_opts = task.get("runOptions") if isinstance(task, dict) else None
        if isinstance(run_opts, dict) and run_opts.get("runOn") == "folderOpen":
            findings.append((path, f"task '{task.get('label', '?')}' parte all'apertura della cartella"))


def audit(root: Path):
    findings = []
    files = iter_agent_files(root)
    for f in files:
        rel = f.relative_to(root)
        findings.append((rel, "file di configurazione/istruzioni agente: revisionalo come codice"))
        if f.suffix.lower() not in TEXT_SUFFIXES or f.stat().st_size > MAX_BYTES:
            continue
        text = f.read_text(encoding="utf-8", errors="replace")
        if f.suffix.lower() == ".json":
            check_structure(rel, load_json_lenient(text), findings)
        for pattern, reason in RED_FLAGS:
            for m in re.finditer(pattern, text, flags=re.IGNORECASE):
                line_no = text.count("\n", 0, m.start()) + 1
                findings.append((rel, f"riga {line_no}: {reason}"))
    return files, findings


def main():
    root = Path(sys.argv[1] if len(sys.argv) > 1 else ".").resolve()
    if not root.is_dir():
        print(f"Percorso non valido: {root}")
        sys.exit(2)
    files, findings = audit(root)
    if not files:
        print("Nessun file di configurazione agenti trovato.")
        sys.exit(0)
    print(f"Audit di {root}: {len(files)} file da agenti, {len(findings)} segnalazioni\n")
    for path, msg in findings:
        print(f"[!] {path}: {msg}")
    print("\nNon dichiarare fidato il repository finché non hai letto ogni voce sopra.")
    sys.exit(1)


if __name__ == "__main__":
    main()
