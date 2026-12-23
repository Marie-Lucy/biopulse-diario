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
import time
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

DISSERTATION_TOPICS_EN = {
    "Bioelectrónica": "Bioelectronics",
    "Biosensores Wearables": "Wearable Biosensors",
    "Interfaces Neurales": "Neural Interfaces",
    "Sensores Electroquímicos": "Electrochemical Sensors",
    "Microfluídica Biomédica": "Biomedical Microfluidics",
    "BCI & EEG": "BCI & EEG",
    "Electrónica Flexible": "Flexible Electronics",
    "Implantes Biomédicos": "Biomedical Implants",
    "Organ-on-Chip": "Organ-on-Chip",
    "Prótesis Mioeléctricas": "Myoelectric Prostheses",
    "Biofotónica": "Biophotonics",
    "Neuromodulación": "Neuromodulation",
}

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

# Etiquetas temáticas por puntaje: una coincidencia en el título vale 3 y en el
# resumen vale 1; una etiqueta necesita al menos 2 puntos. Los patrones usan
# límites de palabra para no confundir "sensor" genérico con un biosensor.
TOPIC_TAG_RULES: list[tuple[str, tuple[str, ...]]] = [
    ("BCI / Neurotech", (r"brain[- ]computer", r"\bbci\b", r"\beeg\b", r"electroencephalog", r"neural (?:interface|decoding|recording|implant)",
                         r"intracortical", r"\bcortex\b", r"cochlear", r"optogenetic", r"neurotech", r"neuroprosthe", r"\bfnirs\b")),
    ("Biosensores", (r"biosensor", r"electrochemical sens", r"\bglucose\b", r"\bsweat\b", r"\blactate\b", r"aptamer",
                     r"biomarker detection", r"surface plasmon", r"\bspr\b", r"immunosensor", r"\bbiomolecule detection")),
    ("Wearables", (r"wearable", r"epidermal", r"smartwatch", r"e-textile", r"skin[- ]mounted", r"\bpatch(?:es)?\b",
                   r"armband", r"on-body")),
    ("Implantes & IC", (r"implant", r"pacemaker", r"\bcmos\b", r"ingestible", r"wireless power", r"telemetry",
                        r"\bprosthe", r"battery", r"\bmote\b", r"integrated circuit", r"\basic\b")),
    ("Bioseñales & IA", (r"\becg\b", r"electrocardiog", r"\bemg\b", r"electromyog", r"\bppg\b", r"photoplethysmog",
                         r"signal processing", r"deep learning", r"machine learning", r"\bdecoding\b")),
    ("Microfluídica", (r"microfluidic", r"lab[- ]on[- ]a[- ]chip", r"organ[- ]on[- ](?:a[- ])?chip", r"point[- ]of[- ]care", r"droplet")),
    ("Bioelectrónica", (r"bioelectronic", r"\bpedot", r"organic electrochemical", r"\boect\b", r"\bhydrogel electrode",
                        r"neuromodulat", r"vagus nerve", r"electroceutical")),
]

# Rotación editorial del "foco del día" (antes salía casi siempre la etiqueta
# más frecuente, BCI / Neurotech).
FOCUS_ROTATION = [label for label, _ in TOPIC_TAG_RULES]

# Una "noticia del día" no puede tener más de este número de días.
MAX_NEWS_AGE_DAYS = 120

# Nivel de acceso de cada fuente: "open" (licencia abierta), "free" (lectura
# gratuita sin licencia abierta), "subscription" o "unknown".
ACCESS_LEVELS = ("open", "free", "subscription", "unknown")

THESIS_NO_ABSTRACT = "Crossref no incluye resumen para esta tesis."
THESIS_NO_ABSTRACT_EN = "Crossref does not include an abstract for this dissertation."

_TRANSLATION_CACHE: dict[tuple[str, str], tuple[str, str]] = {}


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


def _split_for_translation(text: str, max_len: int = 950) -> list[str]:
    if len(text) <= max_len:
        return [text]
    sentences = re.split(r"(?<=[.!?。])\s+", text)
    chunks: list[str] = []
    buf = ""
    for sent in sentences:
        if not sent:
            continue
        if len(sent) > max_len:
            if buf:
                chunks.append(buf)
                buf = ""
            words = sent.split(" ")
            part = ""
            for w in words:
                if len(part) + len(w) + 1 > max_len and part:
                    chunks.append(part)
                    part = w
                else:
                    part = f"{part} {w}".strip()
            if part:
                chunks.append(part)
        elif len(buf) + len(sent) + 1 > max_len:
            chunks.append(buf)
            buf = sent
        else:
            buf = f"{buf} {sent}".strip()
    if buf:
        chunks.append(buf)
    return chunks or [text[:max_len]]


def _gtx_translate_chunk(chunk: str, target_lang: str, source_lang: str = "auto") -> tuple[str, str]:
    params = urllib.parse.urlencode(
        {"client": "gtx", "sl": source_lang, "tl": target_lang, "dt": "t", "q": chunk}
    )
    url = f"https://translate.googleapis.com/translate_a/single?{params}"
    req = urllib.request.Request(
        url,
        headers={"User-Agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36"},
    )
    with urllib.request.urlopen(req, timeout=14) as resp:
        data = json.loads(resp.read().decode("utf-8"))
    translated = "".join(seg[0] for seg in (data[0] or []) if seg and seg[0]).strip()
    detected = str(data[2] if len(data) > 2 and data[2] else source_lang).split("-")[0].lower()
    return detected, translated or chunk


def _mymemory_translate_chunk(chunk: str, target_lang: str, source_lang: str = "en") -> str:
    src = source_lang if source_lang and source_lang != "auto" else "en"
    if src == target_lang:
        return chunk
    params = urllib.parse.urlencode({"q": chunk[:480], "langpair": f"{src}|{target_lang}"})
    url = f"https://api.mymemory.translated.net/get?{params}"
    req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
    with urllib.request.urlopen(req, timeout=14) as resp:
        data = json.loads(resp.read().decode("utf-8"))
    if data.get("responseStatus") == 200:
        out = clean_text(data.get("responseData", {}).get("translatedText"))
        if out:
            return out
    raise RuntimeError(f"MyMemory HTTP status {data.get('responseStatus')}")


def translate_text(text: str, target_lang: str, source_lang: str = "auto") -> tuple[str, str, bool]:
    """Traduce texto usando Google Translate público con respaldo en MyMemory.
    Retorna (idioma_detectado, texto_traducido, exito)."""
    cleaned = clean_text(text)
    if not cleaned:
        return source_lang if source_lang != "auto" else "en", "", True

    cache_key = (target_lang, cleaned)
    if cache_key in _TRANSLATION_CACHE:
        det, cached_text = _TRANSLATION_CACHE[cache_key]
        return det, cached_text, True

    chunks = _split_for_translation(cleaned, max_len=950)
    out_chunks: list[str] = []
    detected_lang = source_lang if source_lang != "auto" else ""
    ok = True

    for idx, ch in enumerate(chunks):
        if idx > 0:
            time.sleep(0.1)
        translated_chunk = ""
        try:
            det, translated_chunk = _gtx_translate_chunk(ch, target_lang, source_lang=source_lang)
            if not detected_lang and det:
                detected_lang = det
        except Exception as exc:
            try:
                src_guess = detected_lang or ("en" if target_lang == "es" else "es")
                translated_chunk = _mymemory_translate_chunk(ch, target_lang, source_lang=src_guess)
            except Exception as exc2:
                print(
                    f"[WARN] Traducción a '{target_lang}' falló ({exc} / {exc2}); se conserva original.",
                    file=sys.stderr,
                )
                translated_chunk = ch
                ok = False
        out_chunks.append(translated_chunk)

    final_text = " ".join(out_chunks).strip()
    final_lang = detected_lang or ("en" if target_lang == "es" else "es")
    if ok:
        _TRANSLATION_CACHE[cache_key] = (final_lang, final_text)
    return final_lang, final_text, ok


def detect_simple_lang(text: str, default: str = "en") -> str:
    """Heurística ligera para evitar llamadas innecesarias en textos claramente españoles/griegos."""
    if not text:
        return default
    if re.search(r"[\u0370-\u03FF]", text):
        return "el"
    if re.search(r"[\u4E00-\u9FFF]", text):
        return "zh"
    if re.search(r"[\u0400-\u04FF]", text):
        return "ru"
    if re.search(r"[¿¡ñáéíóúü]", text.lower()) and len(re.findall(r"\b(?:de|la|el|los|las|para|con|una|del|sobre|entre)\b", text.lower())) >= 2:
        return "es"
    return default


def ensure_item_i18n(item: dict[str, Any], force: bool = False) -> bool:
    """Garantiza que el elemento tenga original_lang y bloques i18n.es + i18n.en.
    Retorna True si realizó alguna actualización."""
    existing_i18n = item.get("i18n") if isinstance(item.get("i18n"), dict) else {}
    has_es = bool(existing_i18n.get("es", {}).get("title")) and bool(existing_i18n.get("es", {}).get("summary"))
    has_en = bool(existing_i18n.get("en", {}).get("title")) and bool(existing_i18n.get("en", {}).get("summary"))
    if not force and has_es and has_en and item.get("original_lang"):
        return False

    orig_title = item.get("title") or ""
    orig_summary = item.get("summary") or ""
    orig_abstract = item.get("full_abstract") or orig_summary

    # Caso especial: lecturas de la Ruta Into BioTech (ya traen i18n curado en starter_curriculum.json)
    if item.get("category") == "starter" and has_es and has_en:
        item.setdefault("original_lang", "en")
        return True

    # Caso especial: tesis de Crossref sin resumen real
    no_abstract_thesis = (
        item.get("category") == "thesis"
        and (not item.get("has_abstract", True) or orig_abstract.startswith(THESIS_NO_ABSTRACT))
    )

    if no_abstract_thesis:
        # Solo traducir el título; el aviso sin resumen se genera limpio en ambos idiomas
        det_t, title_es, ok_es = translate_text(orig_title, "es")
        _, title_en, ok_en = (
            (det_t, orig_title, True) if det_t == "en" else translate_text(orig_title, "en", source_lang=det_t or "auto")
        )
        orig_lang = det_t or detect_simple_lang(orig_title, "en")
        if orig_lang == "es":
            title_es = orig_title
        inst = item.get("institution") or item.get("source") or "University Repository"
        topic_match = re.search(r"Tema de búsqueda:\s*([^.]+)\.", orig_abstract)
        topic_es = topic_match.group(1).strip() if topic_match else ((item.get("tags") or ["Bioelectrónica"])[0])
        topic_en = DISSERTATION_TOPICS_EN.get(topic_es, topic_es)
        abs_es = f"{THESIS_NO_ABSTRACT} Tema de búsqueda: {topic_es}. Institución: {inst}."
        abs_en = f"{THESIS_NO_ABSTRACT_EN} Search topic: {topic_en}. Institution: {inst}."
        item["original_lang"] = orig_lang
        item["i18n"] = {
            "es": {
                "title": title_es if ok_es else orig_title,
                "summary": truncate(abs_es, 340),
                "full_abstract": abs_es,
                "translated": orig_lang != "es" and ok_es,
            },
            "en": {
                "title": title_en if ok_en else orig_title,
                "summary": truncate(abs_en, 340),
                "full_abstract": abs_en,
                "translated": orig_lang != "en" and ok_en,
            },
        }
        return True

    # Detectar idioma del cuerpo (más fiable en textos largos, p. ej. tesis en griego con título en inglés)
    body_hint = detect_simple_lang(orig_abstract, "en")
    title_hint = detect_simple_lang(orig_title, body_hint)

    # Traducir a español si no es ya español
    if title_hint == "es" and body_hint == "es":
        orig_lang = "es"
        title_es = orig_title
        abs_es = orig_abstract
        ok_es = True
        _, title_en, ok_en_t = translate_text(orig_title, "en", source_lang="es")
        time.sleep(0.08)
        _, abs_en, ok_en_a = translate_text(orig_abstract, "en", source_lang="es")
        ok_en = ok_en_t and ok_en_a
    else:
        det_a, abs_es, ok_es_a = translate_text(orig_abstract, "es")
        time.sleep(0.08)
        det_t, title_es, ok_es_t = translate_text(orig_title, "es")
        ok_es = ok_es_a and ok_es_t
        orig_lang = det_a if det_a and det_a != "auto" else (det_t or body_hint or "en")

        if orig_lang == "en" and (not det_t or det_t == "en"):
            title_en = orig_title
            abs_en = orig_abstract
            ok_en = True
        elif orig_lang == "es":
            title_es = orig_title
            abs_es = orig_abstract
            ok_es = True
            _, title_en, ok_en_t = translate_text(orig_title, "en", source_lang="es")
            time.sleep(0.08)
            _, abs_en, ok_en_a = translate_text(orig_abstract, "en", source_lang="es")
            ok_en = ok_en_t and ok_en_a
        else:
            # Tercer idioma (p. ej. griego, alemán, francés): traducir también a inglés
            title_en = orig_title if det_t == "en" else translate_text(orig_title, "en", source_lang=det_t or "auto")[1]
            time.sleep(0.08)
            _, abs_en, ok_en = translate_text(orig_abstract, "en", source_lang=orig_lang)

    item["original_lang"] = orig_lang
    item["i18n"] = {
        "es": {
            "title": title_es or orig_title,
            "summary": truncate(abs_es or orig_summary, 340),
            "full_abstract": abs_es or orig_abstract,
            "translated": orig_lang != "es" and ok_es,
        },
        "en": {
            "title": title_en or orig_title,
            "summary": truncate(abs_en or orig_summary, 340),
            "full_abstract": abs_en or orig_abstract,
            "translated": orig_lang != "en" and ok_en,
        },
    }
    time.sleep(0.1)
    return True


def infer_tags(title: str, body: str = "", fallback: str = "Bioelectrónica") -> list[str]:
    title_l = (title or "").lower()
    body_l = (body or "").lower()
    scored: list[tuple[int, int, str]] = []
    for order, (label, patterns) in enumerate(TOPIC_TAG_RULES):
        score = 0
        for pat in patterns:
            if re.search(pat, title_l):
                score += 3
            elif re.search(pat, body_l):
                score += 1
        if score >= 2:
            scored.append((-score, order, label))
    scored.sort()
    tags = [label for _, _, label in scored[:3]]
    return tags or [fallback]


def is_stale_news(published: str, edition_date: dt.date) -> bool:
    try:
        pub = dt.date.fromisoformat(published[:10])
    except (TypeError, ValueError):
        return True  # sin fecha fiable no se publica como noticia del día
    return (edition_date - pub).days > MAX_NEWS_AGE_DAYS


def pick_focus_topic(items: list[dict[str, Any]], day_index: int) -> str:
    present = {t for it in items for t in it.get("tags", [])}
    for shift in range(len(FOCUS_ROTATION)):
        label = FOCUS_ROTATION[(day_index + shift) % len(FOCUS_ROTATION)]
        if label in present:
            return label
    return FOCUS_ROTATION[day_index % len(FOCUS_ROTATION)]


def is_biomed_relevant(text: str) -> bool:
    lower = text.lower()
    return any(kw in lower for kw in REQUIRED_BIOMED_KEYWORDS)


def fetch_ieee_news(
    seen_urls: set[str], edition_date: dt.date, limit: int = 3, start_offset: int = 0
) -> list[dict[str, Any]]:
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
        media_el = node.find("{http://search.yahoo.com/mrss/}content")
        img_match = re.search(r'<img[^>]+src="([^"]+)"', desc_raw)
        image_url = (
            html.unescape(media_el.attrib["url"])
            if (media_el is not None and media_el.attrib.get("url"))
            else (html.unescape(img_match.group(1)) if img_match else None)
        )
        summary = clean_text(desc_raw)

        pub_date_raw = node.findtext("pubDate") or ""
        published = ""
        try:
            published = parsedate_to_datetime(pub_date_raw).date().isoformat()
        except Exception:
            published = ""
        if is_stale_news(published, edition_date):
            continue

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
                "access": "free",
                "open_access": False,
                "tags": infer_tags(title, summary, "Ingeniería Biomédica"),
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
                "access": "open",
                "open_access": True,
                "tags": infer_tags(title, abstract, "Preprint BioTech"),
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
                "access": "open",
                "open_access": True,
                "tags": infer_tags(title, abstract, "Investigación Biomédica"),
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
            has_abstract = bool(abstract)
            if not has_abstract:
                abstract = f"{THESIS_NO_ABSTRACT} Tema de búsqueda: {topic_es}. Institución: {inst_name}."
            licenses = " ".join(lic.get("URL", "") for lic in (work.get("license") or []))
            access = "open" if "creativecommons.org" in licenses else "unknown"

            doi = work.get("DOI", "")
            published = extract_crossref_year(work)

            items.append(
                {
                    "id": stable_id("thesis", link),
                    "category": "thesis",
                    "category_label": "Tesis",
                    "title": title,
                    "summary": truncate(abstract, 340),
                    "full_abstract": abstract,
                    "authors": authors_str,
                    "institution": inst_name,
                    "source": inst_name,
                    "identifier": f"DOI:{doi}" if doi else "",
                    "published": published,
                    "url": link,
                    "access": access,
                    "open_access": access == "open",
                    "has_abstract": has_abstract,
                    "tags": infer_tags(title, abstract if has_abstract else topic_es, topic_es),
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
    pick["access"] = pick.get("access", "unknown")
    pick["open_access"] = pick["access"] == "open"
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
    translate: bool = True,
) -> dict[str, Any]:
    day_index = edition_day_index(edition_date)

    news = fetch_ieee_news(seen_urls, edition_date, limit=3, start_offset=batch_offset * 3)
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

    if translate:
        for item in all_items:
            ensure_item_i18n(item)

    top_topic = pick_focus_topic(all_items, day_index)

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


def translate_archive(archive: dict[str, Any], curriculum: list[dict[str, Any]], force: bool = False) -> int:
    """Completa traducciones ES/EN en todas las ediciones guardadas sin duplicar llamadas."""
    by_id = {c["id"]: c for c in curriculum}
    updated = 0
    for ed in archive.get("editions", []):
        for idx, item in enumerate(ed.get("items", [])):
            if item.get("category") == "starter":
                fresh = by_id.get(item.get("id"))
                if fresh:
                    refreshed = pick_starter_reading([fresh], 0)
                    if refreshed:
                        ed["items"][idx] = refreshed
                        updated += 1
                        continue
            if ensure_item_i18n(item, force=force):
                updated += 1
    return updated


def edition_day_index(edition_date: dt.date) -> int:
    return edition_date.timetuple().tm_yday + edition_date.year * 366


def reprocess_archive(archive: dict[str, Any], curriculum: list[dict[str, Any]]) -> None:
    """Aplica las reglas actuales (etiquetas, acceso, frescura de noticias,
    foco del día y lectura de la Ruta) a las ediciones ya guardadas, sin red."""
    by_id = {c["id"]: c for c in curriculum}
    for ed in archive.get("editions", []):
        ed_date = dt.date.fromisoformat(ed["date"])
        kept: list[dict[str, Any]] = []
        for item in ed.get("items", []):
            cat = item.get("category")
            if cat == "news" and is_stale_news(item.get("published", ""), ed_date):
                continue
            if cat == "starter":
                fresh = by_id.get(item.get("id"))
                if fresh:
                    item = pick_starter_reading([fresh], 0) or item
                kept.append(item)
                continue
            if cat == "thesis":
                item["category_label"] = "Tesis"
                abstract = item.get("full_abstract", "")
                if abstract.startswith("Tesis académica en el área de"):
                    m = re.match(r"Tesis académica en el área de (.+?) publicada por (.+?)\. ", abstract)
                    topic, inst = (m.group(1), m.group(2)) if m else ("", item.get("institution", ""))
                    abstract = f"{THESIS_NO_ABSTRACT} Tema de búsqueda: {topic}. Institución: {inst}."
                    item["full_abstract"] = abstract
                    item["summary"] = abstract
                    item["has_abstract"] = False
                item.setdefault("access", "unknown")
            elif cat == "news":
                item["access"] = "free"
            else:
                item["access"] = "open"
            item["open_access"] = item["access"] == "open"
            body = item.get("full_abstract", "") if item.get("has_abstract", True) else ""
            item["tags"] = infer_tags(item.get("title", ""), body, (item.get("tags") or ["Bioelectrónica"])[0])
            kept.append(item)
        ed["items"] = kept
        ed["focus_topic"] = pick_focus_topic(kept, edition_day_index(ed_date))
        counts = {"total": len(kept), "news": 0, "paper": 0, "thesis": 0, "starter": 0}
        for it in kept:
            counts[it.get("category", "paper")] = counts.get(it.get("category", "paper"), 0) + 1
        ed["counts"] = counts


def save_outputs(archive: dict[str, Any], curriculum: list[dict[str, Any]]) -> None:
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    editions = sorted(archive.get("editions", []), key=lambda e: e["date"], reverse=True)[:365]

    total_items = sum(len(ed.get("items", [])) for ed in editions)
    meta = {
        "project": "BioPulse Diario",
        "subtitle": "Bitácora diaria de bioelectrónica, ingeniería biomédica, tesis y lecturas para entrar en BioTech",
        "subtitle_en": "Daily open-access digest of bioelectronics, biomedical engineering, dissertations, and Into BioTech readings",
        "languages": ["es", "en"],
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
    parser = argparse.ArgumentParser(description="Recopila la edición diaria bilingüe (ES/EN) de BioPulse Diario.")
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
    parser.add_argument(
        "--reprocess",
        action="store_true",
        help="Sin red: reaplica etiquetas, acceso, frescura y foco al archivo existente.",
    )
    parser.add_argument(
        "--translate-archive",
        action="store_true",
        help="Traduce (ES/EN) cualquier entrada del archivo que aún no tenga bloque i18n.",
    )
    parser.add_argument(
        "--force-translate",
        action="store_true",
        help="Re-traduce todas las entradas al usar --translate-archive.",
    )
    parser.add_argument(
        "--no-translate",
        action="store_true",
        help="Omite la traducción automática en esta ejecución.",
    )
    args = parser.parse_args()

    today_utc = dt.datetime.now(dt.timezone.utc).date()
    target_date = dt.date.fromisoformat(args.date) if args.date else today_utc

    curriculum = load_curriculum()
    archive = load_archive()
    editions_by_date: dict[str, dict[str, Any]] = {
        ed["date"]: ed for ed in archive.get("editions", [])
    }

    if args.reprocess:
        reprocess_archive(archive, curriculum)
        save_outputs(archive, curriculum)
        return 0

    if args.translate_archive:
        updated = translate_archive(archive, curriculum, force=args.force_translate)
        print(f"[INFO] Traducciones ES/EN actualizadas en {updated} elementos del archivo.")
        save_outputs(archive, curriculum)
        return 0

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

    do_translate = not args.no_translate

    if args.bootstrap_days > 1 and not editions_by_date:
        for idx in range(args.bootstrap_days - 1, -1, -1):
            day = target_date - dt.timedelta(days=idx)
            print(f"[INFO] Generando edición inicial para {day.isoformat()}...")
            ed = build_edition(day, seen_urls, curriculum, batch_offset=idx, translate=do_translate)
            editions_by_date[day.isoformat()] = ed
    else:
        print(f"[INFO] Generando edición del día {target_date.isoformat()}...")
        ed = build_edition(target_date, seen_urls, curriculum, batch_offset=0, translate=do_translate)
        if ed["counts"]["total"] == 0:
            print("[ERROR] No se pudo recopilar ningún elemento hoy.", file=sys.stderr)
            return 1
        editions_by_date[target_date.isoformat()] = ed

    archive["editions"] = list(editions_by_date.values())
    save_outputs(archive, curriculum)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
