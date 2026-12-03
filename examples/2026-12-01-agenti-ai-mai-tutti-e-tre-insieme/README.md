# Agenti AI: mai tutti e tre insieme

Track: **AI & security** · 2026-12-01 · [Read the post](https://www.linkedin.com/feed/update/urn:li:share:7534225739555065856/)

## Inventario degli agenti secondo la Rule of Two

File YAML che descrive ogni agente con le sue tre proprietà (A, B, C) e le mitigazioni presenti. È l'input dello script di audit. Copialo, sostituisci gli agenti di esempio con i tuoi e tienilo versionato nel repository, così che ogni modifica passi da una PR.

File: [`agents-inventory.yaml`](./agents-inventory.yaml)

## Script di audit: trova gli agenti con tutte e tre le proprietà

Legge l'inventario YAML e segnala gli agenti che violano la Rule of Two, distinguendo quelli senza mitigazioni. Restituisce codice di uscita 1 se trova violazioni senza mitigazioni, quindi si può usare come controllo in CI. Per provarlo: `pip install pyyaml` e poi `python rule_of_two_audit.py agents-inventory.yaml`.

File: [`rule_of_two_audit.py`](./rule_of_two_audit.py)

> **Educational example.** It is here to explain a concept, not to be copied into production: read it, adapt it to your
> environment and test it in an isolated setup. Provided "as is", without warranties (MIT). Defensive use only: never use
> it against systems you do not own or are not authorized to test.
