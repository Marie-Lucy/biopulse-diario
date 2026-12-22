#!/usr/bin/env python3
"""
BioPulse Diario — Recopilador automático de noticias, preprints, tesis y lecturas
fundamentales de bioelectrónica y tecnología biomédica.

Usa únicamente la biblioteca estándar de Python 3 (sin dependencias externas)
para ejecutarse en segundos dentro de GitHub Actions.
"""

from __future__ import annotations

import argparse
import datetime as dt
import hashlib
import html
import json
import re
import sys
import urllib.error
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
from email.utils import parsedate_to_datetime
from pathlib import Path
from typing import Any

ROOT_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = ROOT_DIR / "data"
ARCHIVE_PATH = DATA_DIR / "archive.json"
LATEST_PATH = DATA_DIR / "latest.json"
CURRICULUM_PATH = DATA_DIR / "starter_curriculum.json"

USER_AGENT = "BioPulseDiario/1.0 (Open Biomedical & Bioelectronics Digest; GitHub Actions)"

DISSERTATION_TOPICS = [
    ("bioelectronics", "Bioelectrónica"),
    ("wearable biosensor", "Biosensores Wearables"),
    ("implantable neural interface", "Interfaces Neurales"),
    ("electrochemical biosensor", "Sensores Electroquímicos"),
    ("biomedical microfluidics", "Microfluídica Biomédica"),
    ("brain computer interface eeg", "BCI & EEG"),
    ("flexible epidermal electronics biomedical", "Electrónica Flexible"),
    ("biomedical implant wireless power", "Implantes Biomédicos"),
    ("organ on chip biosensor", "Organ-on-Chip"),
    ("myoelectric prosthesis emg", "Prótesis Mioeléctricas"),
    ("biophotonics optical biosensor", "Biofotónica"),
    ("neuromodulation vagus nerve stimulation", "Neuromodulación"),
]

REQUIRED_BIOMED_KEYWORDS = (
    "bioelectronic",
    "biosensor",
    "biomedical",
    "implantable",
    "cochlear",
    "pacemaker",
    "prosthe",
    "eeg",
    "ecg",
    "emg",
    "ppg",
    "brain-computer",
    "brain computer",
    "bci",
    "neural interface",
    "neural decoding",
    "neural recording",
    "intracortical",
    "neurostimul",
    "neuromodul",
    "neurotech",
    "wearable",
    "microfluidic",
    "organ-on-chip",
    "electrochemical",
    "biophotonic",
    "biopotential",
    "biomolecule",
    "biomarker",
    "glucose",
    "sweat",
    "biocompatible",
    "optogenetic",
    "electroencephalog",
    "electrocardiog",
    "electromyog",
    "catheter",
    "craniectomy",
    "cranioplasty",
    "cardiac",
    "clinical",
    "patient",
    "medical",
    "health",
    "tissue",
)

TOPIC_TAG_RULES = [
    ("BCI / Neurotech", ("brain-computer", "neural", "eeg", "neuro", "cortex", "cochlear", "bci", "optogenetic", "intracortical")),
    ("Biosensores", ("biosensor", "sensor", "sweat", "glucose", "electrochemical", "aptamer", "biomarker", "lactate", "biomolecule")),
    ("Wearables", ("wearable", "epidermal", "skin", "patch", "flexible", "stretchable", "smartwatch", "textile")),
    ("Implantes & IC", ("implant", "pacemaker", "cmos", "65 nm", "mote", "wireless power", "telemetry", "prosthe", "cochlear")),
    ("Bioseñales & IA", ("ecg", "emg", "ppg", "eeg", "decoding", "clinical", "stroke", "signal")),
    ("Microfluídica", ("microfluidic", "lab-on-a-chip", "organ-on-chip", "point-of-care", "droplet")),
    ("Bioelectrónica", ("bioelectronic", "pedot", "organic", "transistor", "oect", "electrode", "hydrogel")),
]


def http_get(url: str, timeout: int = 18) -> bytes:
    req = urllib.request.Request(
        url,
        headers={
            "User-Agent": USER_AGENT,
            "Accept": "application/json, application/xml, text/xml, */*",
        },
    )
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return resp.read()


def clean_text(raw: str | None) -> str:
    if not raw:
        return ""
    text = html.unescape(raw)
    text = re.sub(r"<[^>]+>", " ", text)
    text = re.sub(r"\s+", " ", text).strip()
    return text


def truncate(text: str, limit: int = 340) -> str:
    if len(text) <= limit:
        return text
    cut = text[:limit].rsplit(" ", 1)[0]
    return cut.rstrip(".,;:") + "…"


def stable_id(prefix: str, seed: str) -> str:
    digest = hashlib.sha256(seed.encode("utf-8")).hexdigest()[:12]
    return f"{prefix}-{digest}"


def infer_tags(text: str, fallback: str = "Bioelectrónica") -> list[str]:
    lower = text.lower()
    tags: list[str] = []
    for label, keywords in TOPIC_TAG_RULES:
        if any(kw in lower for kw in keywords):
            tags.append(label)
        if len(tags) == 3:
            break
    if not tags:
        tags.append(fallback)
    return tags


def is_biomed_relevant(text: str) -> bool:
    lower = text.lower()
    return any(kw in lower for kw in REQUIRED_BIOMED_KEYWORDS)


def fetch_ieee_news(seen_urls: set[str], limit: int = 3, start_offset: int = 0) -> list[dict[str, Any]]:
    url = "https://spectrum.ieee.org/feeds/topic/biomedical.rss"
    items: list[dict[str, Any]] = []
    try:
        raw = http_get(url)
        root = ET.fromstring(raw)
    except Exception as exc:
        print(f"[WARN] IEEE Spectrum RSS falló: {exc}", file=sys.stderr)
        return items

    nodes = root.findall(".//item")
    for node in nodes[start_offset:]:
        link = (node.findtext("link") or "").strip()
        title = clean_text(node.findtext("title"))
        if not link or not title or link in seen_urls:
            continue

        desc_raw = node.findtext("description") or ""
        img_match = re.search(r'<img[^>]+src="([^"]+)"', desc_raw)
        image_url = html.unescape(img_match.group(1)) if img_match else None
        summary = clean_text(desc_raw)

        pub_date_raw = node.findtext("pubDate") or ""
        published = ""
        try:
            published = parsedate_to_datetime(pub_date_raw).date().isoformat()
        except Exception:
            published = ""

        creator = clean_text(
            node.findtext("{http://purl.org/dc/elements/1.1/}creator")
            or node.findtext("author")
            or "IEEE Spectrum Biomedical"
        )

        items.append(
            {
                "id": stable_id("news", link),
                "category": "news",
                "category_label": "Noticia BioTech",
                "title": title,
                "summary": truncate(summary, 320),
                "full_abstract": truncate(summary, 1200),
                "authors": creator,
                "source": "IEEE Spectrum · Biomedical",
                "published": published,
                "url": link,
                "image": image_url,
                "open_access": True,
                "tags": infer_tags(f"{title} {summary}", "Ingeniería Biomédica"),
            }
        )
        if len(items) >= limit:
            break
    return items


def fetch_arxiv_papers(seen_urls: set[str], limit: int = 3, start_offset: int = 0) -> list[dict[str, Any]]:
    query = (
        'ti:"bioelectronics" OR ti:"biosensor" OR ti:"neural interface" '
        'OR ti:"brain-computer interface" OR ti:"EEG" OR ti:"wearable" '
        'OR ti:"biomedical" OR ti:"prosthetic" OR ti:"ECG"'
    )
    params = urllib.parse.urlencode(
        {
            "search_query": query,
            "sortBy": "submittedDate",
            "sortOrder": "descending",
            "start": start_offset,
            "max_results": 25,
        }
    )
    url = f"https://export.arxiv.org/api/query?{params}"
    items: list[dict[str, Any]] = []
    try:
        raw = http_get(url)
        root = ET.fromstring(raw)
    except Exception as exc:
        print(f"[WARN] arXiv API falló: {exc}", file=sys.stderr)
        return items

    ns = {"a": "http://www.w3.org/2005/Atom", "arxiv": "http://arxiv.org/schemas/atom"}
    for entry in root.findall("a:entry", ns):
        entry_url = (entry.findtext("a:id", "", ns) or "").strip()
        title = clean_text(entry.findtext("a:title", "", ns))
        abstract = clean_text(entry.findtext("a:summary", "", ns))
        if not entry_url or not title or entry_url in seen_urls:
            continue
        if not is_biomed_relevant(title):
            continue

        authors_list = [
            clean_text(a.findtext("a:name", "", ns))
            for a in entry.findall("a:author", ns)
        ]
        authors_str = ", ".join(authors_list[:4])
        if len(authors_list) > 4:
            authors_str += f" et al. ({len(authors_list)})"

        published = (entry.findtext("a:published", "", ns) or "")[:10]
        primary_cat_el = entry.find("arxiv:primary_category", ns)
        primary_cat = primary_cat_el.attrib.get("term", "arXiv") if primary_cat_el is not None else "arXiv"
        arxiv_id = entry_url.rstrip("/").split("/")[-1]
        pdf_url = entry_url.replace("/abs/", "/pdf/")

        items.append(
            {
                "id": stable_id("arxiv", entry_url),
                "category": "paper",
                "category_label": "Preprint · arXiv",
                "title": title,
                "summary": truncate(abstract, 360),
                "full_abstract": abstract,
                "authors": authors_str or "Autores en arXiv",
                "source": f"arXiv · {primary_cat}",
                "identifier": f"arXiv:{arxiv_id}",
                "published": published,
                "url": entry_url,
                "pdf_url": pdf_url,
                "open_access": True,
                "tags": infer_tags(f"{title} {abstract}", "Preprint BioTech"),
            }
        )
        if len(items) >= limit:
            break
    return items


def fetch_europepmc_papers(seen_urls: set[str], limit: int = 3, page: int = 1) -> list[dict[str, Any]]:
    query = (
        'TITLE:("bioelectronics" OR "biosensor" OR "neural interface" OR '
        '"brain-computer interface" OR "wearable sensor" OR "biomedical device" OR '
        '"organ-on-chip") AND OPEN_ACCESS:Y'
    )
    params = urllib.parse.urlencode(
        {
            "query": query,
            "resultType": "core",
            "format": "json",
            "pageSize": 18,
            "sort": "P_PDATE_D desc",
        }
    )
    url = f"https://www.ebi.ac.uk/europepmc/webservices/rest/search?{params}"
    items: list[dict[str, Any]] = []
    try:
        payload = json.loads(http_get(url))
    except Exception as exc:
        print(f"[WARN] Europe PMC API falló: {exc}", file=sys.stderr)
        return items

    results = payload.get("resultList", {}).get("result", [])
    start_idx = max(0, (page - 1) * limit)
    for rec in results[start_idx:]:
        title = clean_text(rec.get("title"))
        if not title:
            continue
        lower_title = title.lower()
        if any(skip in lower_title for skip in ("author correction", "erratum", "corrigendum", "retraction")):
            continue

        pmcid = rec.get("pmcid")
        doi = rec.get("doi")
        if pmcid:
            link = f"https://europepmc.org/article/PMC/{pmcid}"
        elif doi:
            link = f"https://doi.org/{doi}"
        else:
            continue

        if link in seen_urls:
            continue

        abstract = clean_text(rec.get("abstractText")) or (
            "Artículo científico de acceso abierto indexado en Europe PMC sobre bioelectrónica e ingeniería biomédica."
        )
        authors = clean_text(rec.get("authorString")) or "Equipo de investigación"
        journal = (
            rec.get("journalInfo", {}).get("journal", {}).get("title")
            or rec.get("journalTitle")
            or "Europe PMC Open Access"
        )
        published = rec.get("firstPublicationDate") or str(rec.get("pubYear") or "")
        cited = rec.get("citedByCount", 0)

        items.append(
            {
                "id": stable_id("epmc", link),
                "category": "paper",
                "category_label": "Paper Open Access",
                "title": title,
                "summary": truncate(abstract, 360),
                "full_abstract": abstract,
                "authors": authors,
                "source": f"{journal}",
                "identifier": f"DOI:{doi}" if doi else pmcid,
                "published": published,
                "cited_by": cited,
                "url": link,
                "open_access": True,
                "tags": infer_tags(f"{title} {abstract}", "Investigación Biomédica"),
            }
        )
        if len(items) >= limit:
            break
    return items


def extract_crossref_year(work: dict[str, Any]) -> str:
    for field in ("issued", "published", "published-print", "published-online", "created"):
        parts = work.get(field, {}).get("date-parts", [])
        if parts and parts[0] and parts[0][0]:
            year = parts[0][0]
            if len(parts[0]) >= 3 and parts[0][1] and parts[0][2]:
                return f"{year:04d}-{parts[0][1]:02d}-{parts[0][2]:02d}"
            return str(year)
    return ""


def fetch_crossref_theses(
    seen_urls: set[str],
    day_index: int,
    limit: int = 2,
) -> list[dict[str, Any]]:
    items: list[dict[str, Any]] = []
    # Prueba hasta 3 temas rotativos para asegurar tesis relevantes y no repetidas
    for shift in range(3):
        topic_query, topic_es = DISSERTATION_TOPICS[(day_index + shift) % len(DISSERTATION_TOPICS)]
        params = urllib.parse.urlencode(
            {
                "query.title": topic_query,
                "filter": "type:dissertation",
                "rows": 12,
            }
        )
        url = f"https://api.crossref.org/works?{params}"
        try:
            payload = json.loads(http_get(url))
        except Exception as exc:
            print(f"[WARN] Crossref Dissertations falló ({topic_query}): {exc}", file=sys.stderr)
            continue

        for work in payload.get("message", {}).get("items", []):
            titles = work.get("title") or []
            title = clean_text(titles[0]) if titles else ""
            link = (work.get("URL") or "").strip()
            if not title or not link or link in seen_urls:
                continue
            if not is_biomed_relevant(title):
                continue

            institutions = work.get("institution") or []
            inst_name = clean_text(institutions[0].get("name")) if institutions else "Repositorio Universitario"

            authors_raw = work.get("author") or []
            author_names = []
            for a in authors_raw[:3]:
                full = f"{a.get('given', '')} {a.get('family', '')}".strip()
                if full:
                    author_names.append(full)
            authors_str = ", ".join(author_names) if author_names else inst_name

            abstract = clean_text(work.get("abstract"))
            if not abstract:
                abstract = (
                    f"Tesis académica en el área de {topic_es} publicada por {inst_name}. "
                    f"Documento recomendado para profundizar en metodología experimental, estado del arte "
                    f"y diseño técnico en ingeniería biomédica y bioelectrónica."
                )

            doi = work.get("DOI", "")
            published = extract_crossref_year(work)

            items.append(
                {
                    "id": stable_id("thesis", link),
                    "category": "thesis",
                    "category_label": "Tesis Recomendada",
                    "title": title,
                    "summary": truncate(abstract, 340),
                    "full_abstract": abstract,
                    "authors": authors_str,
                    "institution": inst_name,
                    "source": inst_name,
                    "identifier": f"DOI:{doi}" if doi else "",
                    "published": published,
                    "url": link,
                    "open_access": True,
                    "tags": infer_tags(f"{title} {topic_es}", topic_es),
                }
            )
            seen_urls.add(link)
            if len(items) >= limit:
                return items
    return items


def load_curriculum() -> list[dict[str, Any]]:
    if not CURRICULUM_PATH.exists():
        return []
    return json.loads(CURRICULUM_PATH.read_text(encoding="utf-8"))


def pick_starter_reading(curriculum: list[dict[str, Any]], day_index: int) -> dict[str, Any] | None:
    if not curriculum:
        return None
    pick = dict(curriculum[day_index % len(curriculum)])
    pick["category"] = "starter"
    pick["category_label"] = f"Ruta Into BioTech · {pick.get('level', 'Inicial')}"
    pick["full_abstract"] = pick.get("summary", "")
    pick["published"] = str(pick.get("year", ""))
    pick["open_access"] = True
    return pick


def load_archive() -> dict[str, Any]:
    if ARCHIVE_PATH.exists():
        try:
            return json.loads(ARCHIVE_PATH.read_text(encoding="utf-8"))
        except Exception:
            pass
    return {"editions": [], "curriculum": []}


def build_edition(
    edition_date: dt.date,
    seen_urls: set[str],
    curriculum: list[dict[str, Any]],
    batch_offset: int = 0,
) -> dict[str, Any]:
    day_index = edition_date.timetuple().tm_yday + edition_date.year * 366

    news = fetch_ieee_news(seen_urls, limit=3, start_offset=batch_offset * 3)
    for it in news:
        seen_urls.add(it["url"])

    arxiv = fetch_arxiv_papers(seen_urls, limit=3, start_offset=batch_offset * 4)
    for it in arxiv:
        seen_urls.add(it["url"])

    epmc = fetch_europepmc_papers(seen_urls, limit=2, page=batch_offset + 1)
    for it in epmc:
        seen_urls.add(it["url"])

    theses = fetch_crossref_theses(seen_urls, day_index=day_index, limit=2)
    starter = pick_starter_reading(curriculum, day_index=day_index)

    all_items: list[dict[str, Any]] = []
    all_items.extend(news)
    all_items.extend(arxiv)
    all_items.extend(epmc)
    all_items.extend(theses)
    if starter:
        all_items.append(starter)

    # Elegir tema editorial del día según la etiqueta más frecuente
    tag_counts: dict[str, int] = {}
    for item in all_items:
        for t in item.get("tags", []):
            tag_counts[t] = tag_counts.get(t, 0) + 1
    top_topic = max(tag_counts.items(), key=lambda x: x[1])[0] if tag_counts else "Bioelectrónica"

    return {
        "date": edition_date.isoformat(),
        "generated_at_utc": dt.datetime.now(dt.timezone.utc).replace(microsecond=0).isoformat(),
        "focus_topic": top_topic,
        "counts": {
            "total": len(all_items),
            "news": len(news),
            "paper": len(arxiv) + len(epmc),
            "thesis": len(theses),
            "starter": 1 if starter else 0,
        },
        "items": all_items,
    }


def save_outputs(archive: dict[str, Any], curriculum: list[dict[str, Any]]) -> None:
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    editions = sorted(archive.get("editions", []), key=lambda e: e["date"], reverse=True)[:365]

    total_items = sum(len(ed.get("items", [])) for ed in editions)
    meta = {
        "project": "BioPulse Diario",
        "subtitle": "Bitácora diaria de bioelectrónica, ingeniería biomédica, tesis y lecturas para entrar en BioTech",
        "last_updated_utc": dt.datetime.now(dt.timezone.utc).replace(microsecond=0).isoformat(),
        "total_editions": len(editions),
        "total_items": total_items,
        "latest_date": editions[0]["date"] if editions else "",
    }

    full_payload = {
        "meta": meta,
        "curriculum": curriculum,
        "editions": editions,
    }
    ARCHIVE_PATH.write_text(json.dumps(full_payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    if editions:
        latest_payload = {
            "meta": meta,
            "edition": editions[0],
        }
        LATEST_PATH.write_text(json.dumps(latest_payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    print(
        f"[OK] Archivo actualizado: {len(editions)} ediciones, {total_items} recursos indexados "
        f"(última edición: {meta['latest_date']})."
    )


def main() -> int:
    parser = argparse.ArgumentParser(description="Recopila la edición diaria de BioPulse Diario.")
    parser.add_argument(
        "--date",
        help="Fecha objetivo YYYY-MM-DD (por defecto: hoy en UTC).",
    )
    parser.add_argument(
        "--bootstrap-days",
        type=int,
        default=0,
        help="Si > 0 y no existe historial, genera N días recientes con artículos reales distintos.",
    )
    parser.add_argument(
        "--skip-if-exists",
        action="store_true",
        help="No regenera ni sobreescribe archivos si la edición de la fecha objetivo ya existe.",
    )
    args = parser.parse_args()

    today_utc = dt.datetime.now(dt.timezone.utc).date()
    target_date = dt.date.fromisoformat(args.date) if args.date else today_utc

    curriculum = load_curriculum()
    archive = load_archive()
    editions_by_date: dict[str, dict[str, Any]] = {
        ed["date"]: ed for ed in archive.get("editions", [])
    }

    if args.skip_if_exists and target_date.isoformat() in editions_by_date:
        print(f"[INFO] La edición {target_date.isoformat()} ya existe; ejecución de respaldo omitida.")
        return 0

    seen_urls: set[str] = set()
    for d, ed in editions_by_date.items():
        if d == target_date.isoformat():
            continue
        for item in ed.get("items", []):
            if item.get("category") != "starter" and item.get("url"):
                seen_urls.add(item["url"])

    if args.bootstrap_days > 1 and not editions_by_date:
        # Construir N días recientes (del más antiguo a hoy) para tener historial navegable real
        for idx in range(args.bootstrap_days - 1, -1, -1):
            day = target_date - dt.timedelta(days=idx)
            print(f"[INFO] Generando edición inicial para {day.isoformat()}...")
            ed = build_edition(day, seen_urls, curriculum, batch_offset=idx)
            editions_by_date[day.isoformat()] = ed
    else:
        print(f"[INFO] Generando edición del día {target_date.isoformat()}...")
        ed = build_edition(target_date, seen_urls, curriculum, batch_offset=0)
        if ed["counts"]["total"] == 0:
            print("[ERROR] No se pudo recopilar ningún elemento hoy.", file=sys.stderr)
            return 1
        editions_by_date[target_date.isoformat()] = ed

    archive["editions"] = list(editions_by_date.values())
    save_outputs(archive, curriculum)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
