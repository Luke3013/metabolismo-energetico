from __future__ import annotations

import argparse
import json
import re
import sys
from pathlib import Path


PROJECT_ROOT = Path(__file__).resolve().parents[1]


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Gera o JSON de uma trilha.")
    parser.add_argument(
        "pasta",
        nargs="?",
        default=".",
        help="Pasta da trilha, relativa à raiz do projeto (padrão: .)",
    )
    parser.add_argument("--check", action="store_true", help="Apenas valida os arquivos")
    return parser.parse_args()


def trail_root(raw_path: str) -> Path:
    path = Path(raw_path)
    resolved = (path if path.is_absolute() else PROJECT_ROOT / path).resolve()
    try:
        resolved.relative_to(PROJECT_ROOT)
    except ValueError as exc:
        raise ValueError("A pasta da trilha deve estar dentro do projeto") from exc
    if not resolved.is_dir():
        raise ValueError(f"Pasta da trilha não encontrada: {raw_path}")
    return resolved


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


def media_from(
    values: dict[str, str],
    label: str,
    base_dir: Path,
    errors: list[str],
) -> dict[str, str]:
    image = values.get("imagem", "").strip()
    alt = values.get("imagem_alt", "").strip()
    caption = values.get("legenda", "").strip()

    if not image:
        if alt or caption:
            errors.append(f"{label}: imagem_alt ou legenda informada sem imagem")
        return {}
    if not alt:
        errors.append(f"{label}: imagem_alt é obrigatório quando imagem é informada")

    if image.startswith("https://"):
        pass
    elif re.match(r"^[a-zA-Z][a-zA-Z0-9+.-]*:", image):
        errors.append(f"{label}: imagem deve usar HTTPS ou um caminho relativo")
    else:
        image_path = Path(image)
        if image_path.is_absolute():
            errors.append(f"{label}: imagem local deve usar um caminho relativo")
        else:
            resolved = (base_dir / image_path).resolve()
            try:
                resolved.relative_to(base_dir.resolve())
            except ValueError:
                errors.append(f"{label}: imagem deve permanecer dentro da pasta da trilha")
            else:
                if not resolved.is_file():
                    errors.append(f"{label}: arquivo de imagem não encontrado: {image}")

    media = {"imagem": image, "imagemAlt": alt}
    if caption:
        media["legenda"] = caption
    return media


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


def subsections(
    lines: list[str],
    heading: str,
    stop_headings: set[str],
) -> list[list[str]]:
    result: list[list[str]] = []
    for start, line in enumerate(lines):
        if line.strip() != heading:
            continue
        end = next(
            (
                index
                for index in range(start + 1, len(lines))
                if lines[index].strip() in stop_headings
            ),
            len(lines),
        )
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
        reading_blocks = subsections(
            block,
            "### LEITURA",
            {"### LEITURA", "### PERGUNTA"},
        )
        question_blocks = subsections(
            block,
            "### PERGUNTA",
            {"### LEITURA", "### PERGUNTA"},
        )

        oid = top.get("id", "")
        if not oid or not top.get("titulo") or not goal:
            errors.append(f"Objetivo {number}: id, titulo e texto de META são obrigatórios")
        if oid in used_ids:
            errors.append(f"Objetivo {number}: id duplicado: {oid}")
        used_ids.add(oid)
        if not reading_blocks:
            errors.append(f"Objetivo {number}: inclua pelo menos uma LEITURA")

        readings: list[dict] = []
        for reading_number, reading_block in enumerate(reading_blocks, 1):
            reading = key_values(reading_block)
            if reading.get("tipo") not in {"texto", "material"}:
                errors.append(
                    f"Objetivo {number}, leitura {reading_number}: "
                    "tipo deve ser texto ou material"
                )
            if not reading.get("orientacao"):
                errors.append(
                    f"Objetivo {number}, leitura {reading_number}: "
                    "orientacao é obrigatória"
                )
            readings.append(
                {
                    "tipo": reading.get("tipo", "material"),
                    "orientacao": reading.get("orientacao", ""),
                    "conteudo": reading.get("conteudo", ""),
                    **media_from(
                        reading,
                        f"Objetivo {number}, leitura {reading_number}",
                        path.parent,
                        errors,
                    ),
                }
            )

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
                    **media_from(
                        q,
                        f"Objetivo {number}, pergunta {q_number}",
                        path.parent,
                        errors,
                    ),
                }
            )

        activities: list[dict] = []
        reading_index = 0
        question_index = 0
        for line in block:
            heading = line.strip()
            if heading == "### LEITURA":
                activities.append({"categoria": "leitura", **readings[reading_index]})
                reading_index += 1
            elif heading == "### PERGUNTA":
                activities.append({"categoria": "pergunta", **questions[question_index]})
                question_index += 1

        objectives.append(
            {
                "id": oid,
                "titulo": top.get("titulo", ""),
                "meta": goal,
                **media_from(top, f"Objetivo {number}", path.parent, errors),
                "leituras": readings,
                "perguntas": questions,
                "atividades": activities,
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
        parsed_action = {
            "id": action.get("id", ""),
            "titulo": action.get("titulo", ""),
            "instrucao": action.get("instrucao", ""),
            **media_from(action, f"Ação final {number}", path.parent, errors),
        }
        if action.get("link"):
            parsed_action["link"] = action["link"]
        actions.append(parsed_action)

    final_media = media_from(final_meta, "Finalização", path.parent, errors)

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
            **final_media,
            "acoes": actions,
        },
    }


def main() -> int:
    try:
        args = parse_args()
        root = trail_root(args.pasta)
        config = parse_config(root / "config.txt")
        trail = parse_trilha(root / "trilha.txt")
        output = {"config": config, **trail}
        checkpoints = sum(
            len(item["leituras"]) + len(item["perguntas"])
            for item in trail["objetivos"]
        )
        checkpoints += len(trail["finalizacao"]["acoes"])
        print(f"Trilha válida: {len(trail['objetivos'])} objetivos e {checkpoints} checkpoints.")
        if args.check:
            return 0
        destination = root / "trilha.json"
        destination.write_text(
            json.dumps(output, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
        )
        print(f"JSON gerado em {destination.relative_to(PROJECT_ROOT)}")
        return 0
    except (OSError, ValueError) as exc:
        print(f"Falha na validação:\n{exc}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
