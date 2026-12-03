#!/usr/bin/env python3
"""
Audit dell'inventario degli agenti AI secondo la "Agents Rule of Two".

Uso:
    pip install pyyaml
    python rule_of_two_audit.py agents-inventory.yaml

Codici di uscita:
    0 = nessun agente con A+B+C privo di mitigazioni
    1 = almeno un agente con A+B+C e senza mitigazioni (bloccare la PR)
    2 = errore nel file di input
"""
import sys

import yaml

# Le tre proprietà della Rule of Two con un'etichetta leggibile
PROPERTIES = {
    "untrusted_input": "A - input non fidati",
    "sensitive_access": "B - dati/sistemi sensibili",
    "external_action": "C - azioni verso l'esterno",
}


def load_inventory(path: str) -> list:
    """Carica l'inventario con safe_load (mai yaml.load su file esterni)."""
    with open(path, encoding="utf-8") as fh:
        data = yaml.safe_load(fh) or {}
    agents = data.get("agents")
    if not isinstance(agents, list):
        raise ValueError("il file deve contenere una lista 'agents'")
    return agents


def audit(agents: list) -> int:
    blocking = 0
    # Intestazione della tabella agenti x proprietà
    print(f"{'AGENTE':<22} A  B  C  ESITO")
    print("-" * 60)
    for agent in agents:
        name = str(agent.get("name", "<senza nome>"))
        # Valori mancanti trattati come True: in assenza di dati si assume il caso peggiore
        flags = {key: bool(agent.get(key, True)) for key in PROPERTIES}
        marks = "  ".join("X" if flags[k] else "." for k in PROPERTIES)

        if all(flags.values()):
            mit = agent.get("mitigations") or {}
            human = bool(mit.get("human_approval_for_irreversible", False))
            egress = bool(mit.get("egress_allowlist", False))
            if human and egress:
                verdict = "ATTENZIONE: A+B+C con mitigazioni, rivedere"
            else:
                verdict = "VIOLAZIONE: A+B+C senza mitigazioni"
                blocking += 1
        else:
            verdict = "ok (max 2 proprietà)"
        print(f"{name:<22} {marks}  {verdict}")

    print("-" * 60)
    print(f"Agenti analizzati: {len(agents)} | violazioni bloccanti: {blocking}")
    return blocking


def main() -> None:
    if len(sys.argv) != 2:
        print(__doc__)
        sys.exit(2)
    try:
        agents = load_inventory(sys.argv[1])
    except (OSError, ValueError, yaml.YAMLError) as exc:
        print(f"Errore nel file di inventario: {exc}")
        sys.exit(2)
    sys.exit(1 if audit(agents) else 0)


if __name__ == "__main__":
    main()
