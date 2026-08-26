from __future__ import annotations

import json
import re
import sys
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]


def parse_bool(value: str) -> bool:
    return value.strip().lower() in {"sim", "true", "1", "yes"}


def key_values(lines: list[str]) -> dict[str, str]:
    values: dict[str, str] = {}
    for line in lines:
        stripped = line.strip()
        if not stripped or stripped.startswith("#") or ":" not in stripped:
            continue
        key, value = stripped.split(":", 1)
        values[key.strip()] = value.strip()
    return values


def text_from(lines: list[str], ignored_keys: set[str] | None = None) -> str:
    ignored_keys = ignored_keys or set()
    paragraphs: list[str] = []
    for line in lines:
        stripped = line.strip()
        if not stripped:
            continue
        if ":" in stripped and stripped.split(":", 1)[0].strip() in ignored_keys:
            continue
        paragraphs.append(stripped)
    return " ".join(paragraphs)


def parse_config(path: Path) -> dict:
    raw = key_values(path.read_text(encoding="utf-8").splitlines())
    errors: list[str] = []
    required = ["trilha_id", "versao", "titulo", "total_alunos"]
    for field in required:
        if not raw.get(field):
            errors.append(f"config.txt: campo obrigatório ausente: {field}")

    try:
        total = int(raw.get("total_alunos", "0"))
        if total <= 0:
            raise ValueError
    except ValueError:
        errors.append("config.txt: total_alunos deve ser um inteiro maior que zero")
        total = 0

    try:
        version = int(raw.get("versao", "0"))
        if version <= 0:
            raise ValueError
    except ValueError:
        errors.append("config.txt: versao deve ser um inteiro maior que zero")
        version = 0

    trail_id = raw.get("trilha_id", "")
    if trail_id and not re.fullmatch(r"[a-z0-9_]+", trail_id):
        errors.append("config.txt: trilha_id deve conter apenas minúsculas, números e _")

    if errors:
        raise ValueError("\n".join(errors))

    return {
        "trilhaId": trail_id,
        "versao": version,
        "titulo": raw["titulo"],
        "totalAlunos": total,
        "appsScriptUrl": raw.get("apps_script_url", ""),
        "tema": raw.get("tema", "esmeralda"),
        "efeitosSonoros": parse_bool(raw.get("efeitos_sonoros", "sim")),
    }


def split_sections(lines: list[str], marker: str) -> list[list[str]]:
    starts = [i for i, line in enumerate(lines) if line.strip() == marker]
    result: list[list[str]] = []
    for index, start in enumerate(starts):
        end = starts[index + 1] if index + 1 < len(starts) else len(lines)
        result.append(lines[start + 1 : end])
    return result


def subsection(lines: list[str], heading: str, stop_headings: set[str]) -> list[str]:
    try:
        start = next(i for i, line in enumerate(lines) if line.strip() == heading) + 1
    except StopIteration:
        return []
    end = next(
        (i for i in range(start, len(lines)) if lines[i].strip() in stop_headings),
        len(lines),
    )
    return lines[start:end]


def parse_trilha(path: Path) -> dict:
    lines = path.read_text(encoding="utf-8").splitlines()
    objective_starts = [i for i, line in enumerate(lines) if line.strip() == "## OBJETIVO"]
    final_start = next((i for i, line in enumerate(lines) if line.strip() == "## FINALIZACAO"), len(lines))
    header = key_values(lines[: objective_starts[0] if objective_starts else final_start])
    errors: list[str] = []
    objectives: list[dict] = []
    used_ids: set[str] = set()
    question_number = 0

    for number, start in enumerate(objective_starts, 1):
        later = [i for i in objective_starts if i > start]
        end = min(later + [final_start, len(lines)])
        block = lines[start + 1 : end]
        meta = key_values(subsection(block, "### META", {"### LEITURA", "### PERGUNTA"}))
        top = key_values(block[: next((i for i, x in enumerate(block) if x.strip().startswith("### ")), len(block))])
        goal_lines = subsection(block, "### META", {"### LEITURA", "### PERGUNTA"})
        goal = text_from(goal_lines, set(meta))
        reading_lines = subsection(block, "### LEITURA", {"### PERGUNTA"})
        reading = key_values(reading_lines)
        question_blocks = split_sections(block, "### PERGUNTA")

        oid = top.get("id", "")
        if not oid or not top.get("titulo") or not goal:
            errors.append(f"Objetivo {number}: id, titulo e texto de META são obrigatórios")
        if oid in used_ids:
            errors.append(f"Objetivo {number}: id duplicado: {oid}")
        used_ids.add(oid)
        if reading.get("tipo") not in {"texto", "material"}:
            errors.append(f"Objetivo {number}: tipo de leitura deve ser texto ou material")
        if not reading.get("orientacao"):
            errors.append(f"Objetivo {number}: leitura precisa de orientacao")

        questions: list[dict] = []
        for q_number, q_block in enumerate(question_blocks, 1):
            q = key_values(q_block)
            qid = q.get("id", "")
            full_id = f"{oid}.pergunta.{qid}"
            if not qid or not q.get("enunciado"):
                errors.append(f"Objetivo {number}, pergunta {q_number}: id e enunciado são obrigatórios")
            if full_id in used_ids:
                errors.append(f"Checkpoint duplicado: {full_id}")
            used_ids.add(full_id)
            question_number += 1
            questions.append(
                {
                    "id": qid,
                    "numero": question_number,
                    "enunciado": q.get("enunciado", ""),
                }
            )

        objectives.append(
            {
                "id": oid,
                "titulo": top.get("titulo", ""),
                "meta": goal,
                "leitura": {
                    "tipo": reading.get("tipo", "material"),
                    "orientacao": reading.get("orientacao", ""),
                    "conteudo": reading.get("conteudo", ""),
                },
                "perguntas": questions,
            }
        )

    final_block = lines[final_start + 1 :] if final_start < len(lines) else []
    first_action = next((i for i, line in enumerate(final_block) if line.strip() == "### ACAO"), len(final_block))
    final_meta = key_values(final_block[:first_action])
    actions = []
    for number, action_block in enumerate(split_sections(final_block, "### ACAO"), 1):
        action = key_values(action_block)
        if not action.get("id") or not action.get("titulo") or not action.get("instrucao"):
            errors.append(f"Ação final {number}: id, titulo e instrucao são obrigatórios")
        actions.append(action)

    if not objectives:
        errors.append("trilha.txt: inclua pelo menos um OBJETIVO")
    if not actions:
        errors.append("trilha.txt: inclua pelo menos uma ACAO em FINALIZACAO")
    if errors:
        raise ValueError("\n".join(errors))

    return {
        "titulo": header.get("titulo", "Trilha de aprendizagem"),
        "descricao": header.get("descricao", ""),
        "objetivos": objectives,
        "finalizacao": {
            "titulo": final_meta.get("titulo", "Finalização"),
            "mensagem": final_meta.get("mensagem", "Conclua as ações finais."),
            "acoes": actions,
        },
    }


def main() -> int:
    try:
        config = parse_config(ROOT / "config.txt")
        trail = parse_trilha(ROOT / "trilha.txt")
        output = {"config": config, **trail}
        checkpoints = sum(1 + len(item["perguntas"]) for item in trail["objetivos"])
        checkpoints += len(trail["finalizacao"]["acoes"])
        print(f"Trilha válida: {len(trail['objetivos'])} objetivos e {checkpoints} checkpoints.")
        if "--check" in sys.argv:
            return 0
        destination = ROOT / "trilha.json"
        destination.write_text(
            json.dumps(output, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
        )
        print(f"JSON gerado em {destination.relative_to(ROOT)}")
        return 0
    except (OSError, ValueError) as exc:
        print(f"Falha na validação:\n{exc}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
