# Il tuo AGENTS.md è codice eseguibile

Track: **AI & security** · 2026-12-01 · [Read the post](https://www.linkedin.com/feed/update/urn:li:share:7533855146062196736/)

## Audit dei file di configurazione degli agenti prima di aprire un repo

Script Python di sola lettura che elenca i file di istruzioni e configurazione degli agenti (AGENTS.md, CLAUDE.md, .claude/, .cursor/, .gemini/, .mcp.json, task VS Code) e segnala hook, server MCP, task con avvio automatico e frasi sospette. Lancialo su un repository appena clonato, prima di aprirlo con un agente: `python3 -I audit_agent_config.py /percorso/repo`. Non esegue nulla. Restituisce exit code 1 se trova elementi da revisionare, quindi puoi usarlo anche in CI.

File: [`audit_agent_config.py`](./audit_agent_config.py)

## CODEOWNERS: review obbligatoria sui file che istruiscono gli agenti

Con CODEOWNERS ogni modifica ai file di istruzioni e configurazione degli agenti richiede l'approvazione di un gruppo designato, come già avviene per il codice sensibile. Copialo in .github/CODEOWNERS, sostituisci il team segnaposto e attiva "Require review from Code Owners" nella branch protection o nel ruleset del branch principale. Per provarlo, apri una PR che modifica AGENTS.md e verifica che il team venga richiesto come reviewer.

File: [`CODEOWNERS`](./CODEOWNERS)

> **Educational example.** It is here to explain a concept, not to be copied into production: read it, adapt it to your
> environment and test it in an isolated setup. Provided "as is", without warranties (MIT). Defensive use only: never use
> it against systems you do not own or are not authorized to test.
