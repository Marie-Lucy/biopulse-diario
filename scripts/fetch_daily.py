#!/usr/bin/env python3
"""
BioPulse Diario — Recopilador automático bilingüe (ES/EN) de noticias, preprints,
tesis con resumen real y lecturas fundamentales de bioelectrónica y BioTech.

Usa únicamente la biblioteca estándar de Python 3 (sin dependencias externas)
para ejecutarse en segundos dentro de GitHub Actions.

Fuentes abiertas:
  - Noticias: IEEE Spectrum Biomedical, MIT News (Health), New Atlas (Medical),
    STAT News (solo artículos gratuitos) y ScienceDaily (Medical Devices).
  - Papers: arXiv + Europe PMC Open Access.
  - Tesis: OpenAlex Dissertations (con resumen y PDF abierto) + Crossref (has-abstract:true).
  - Salidas: data/latest.json, data/index.json, data/months/YYYY-MM.json,
    data/archive.json (compacto) y feed.xml (RSS 2.0).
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
from email.utils import format_datetime, parsedate_to_datetime
from pathlib import Path
from typing import Any

ROOT_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = ROOT_DIR / "data"
MONTHS_DIR = DATA_DIR / "months"
ARCHIVE_PATH = DATA_DIR / "archive.json"
INDEX_PATH = DATA_DIR / "index.json"
LATEST_PATH = DATA_DIR / "latest.json"
CURRICULUM_PATH = DATA_DIR / "starter_curriculum.json"
FEED_PATH = ROOT_DIR / "feed.xml"

SITE_URL = "https://marie-lucy.github.io/biopulse-diario/"
USER_AGENT = "BioPulseDiario/1.2 (Open Biomedical & Bioelectronics Digest; GitHub Actions)"
BROWSER_UA = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"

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

NEWS_FEEDS: list[dict[str, Any]] = [
    {
        "name": "IEEE Spectrum · Biomedical",
        "url": "https://spectrum.ieee.org/feeds/topic/biomedical.rss",
        "strict_biomed": False,
        "require_image": False,
        "max_take": 2,
    },
    {
        "name": "MIT News · Health",
        "url": "https://news.mit.edu/rss/topic/health",
        "strict_biomed": True,
        "require_image": True,
        "max_take": 2,
    },
    {
        "name": "New Atlas · Medical",
        "url": "https://newatlas.com/medical/index.rss",
        "strict_biomed": True,
        "require_image": True,
        "max_take": 2,
    },
    {
        "name": "STAT News",
        "url": "https://www.statnews.com/feed/",
        "strict_biomed": True,
        "require_image": True,
        "skip_prefix": "STAT+:",
        "max_take": 1,
    },
    {
        "name": "ScienceDaily · Medical Devices",
        "url": "https://www.sciencedaily.com/rss/health_medicine/medical_devices.xml",
        "strict_biomed": True,
        "require_image": False,
        "max_take": 1,
    },
]

REQUIRED_BIOMED_KEYWORDS = (
    "bioelectronic",
    "biosensor",
    "biomedical",
    "implant",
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
    "neural",
    "neuron",
    "synaps",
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
    "cardiac",
    "heart",
    "brain",
    "medical device",
    "medical robot",
    "sensor",
    "diagnostic",
    "ultrasound",
    "mri",
    "imaging",
    "biotech",
    "tissue",
    "cell",
    "clinical",
    "patient",
    "therapy",
)

TOPIC_TAG_RULES: list[tuple[str, tuple[str, ...]]] = [
    ("BCI / Neurotech", (r"brain[- ]computer", r"\bbci\b", r"\beeg\b", r"electroencephalog", r"neural (?:interface|decoding|recording|implant)",
                         r"intracortical", r"\bcortex\b", r"cochlear", r"optogenetic", r"neurotech", r"neuroprosthe", r"\bfnirs\b", r"synaps")),
    ("Biosensores", (r"biosensor", r"electrochemical sens", r"\bglucose\b", r"\bsweat\b", r"\blactate\b", r"aptamer",
                     r"biomarker detection", r"surface plasmon", r"\bspr\b", r"immunosensor", r"\bbiomolecule detection")),
    ("Wearables", (r"wearable", r"epidermal", r"smartwatch", r"e-textile", r"skin[- ]mounted", r"\bpatch(?:es)?\b",
                   r"armband", r"on-body")),
    ("Implantes & IC", (r"implant", r"pacemaker", r"\bcmos\b", r"ingestible", r"wireless power", r"telemetry",
                        r"\bprosthe", r"battery", r"\bmote\b", r"integrated circuit", r"\basic\b")),
    ("Bioseñales & IA", (r"\becg\b", r"electrocardiog", r"\bemg\b", r"electromyog", r"\bppg\b", r"photoplethysmog",
                         r"signal processing", r"deep learning", r"machine learning", r"\bdecoding\b", r"\bai\b")),
    ("Microfluídica", (r"microfluidic", r"lab[- ]on[- ]a[- ]chip", r"organ[- ]on[- ](?:a[- ])?chip", r"point[- ]of[- ]care", r"droplet")),
    ("Bioelectrónica", (r"bioelectronic", r"\bpedot", r"organic electrochemical", r"\boect\b", r"\bhydrogel electrode",
                        r"neuromodulat", r"vagus nerve", r"electroceutical")),
]

FOCUS_ROTATION = [label for label, _ in TOPIC_TAG_RULES]
MAX_NEWS_AGE_DAYS = 45
ACCESS_LEVELS = ("open", "free", "subscription", "unknown")

THESIS_NO_ABSTRACT = "Crossref no incluye resumen para esta tesis."
THESIS_NO_ABSTRACT_EN = "Crossref does not include an abstract for this dissertation."

_TRANSLATION_CACHE: dict[tuple[str, str], tuple[str, str]] = {}


def http_get(url: str, timeout: int = 16, browser_ua: bool = False) -> bytes:
    req = urllib.request.Request(
        url,
        headers={
            "User-Agent": BROWSER_UA if browser_ua else USER_AGENT,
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


def estimate_reading_minutes(text: str, category: str = "paper") -> int:
    words = len((text or "").split())
    base = 4 if category == "news" else (8 if category == "thesis" else 6)
    return max(2, min(25, base + words // 180))


# ──────────────────────────────────────────────────────────────────────
# Automatic Bilingual Translation (ES / EN, zero dependencies + fallback)
# ──────────────────────────────────────────────────────────────────────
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
            part = ""
            for w in sent.split(" "):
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


def _clients5_translate_chunk(chunk: str, target_lang: str, source_lang: str = "auto") -> tuple[str, str]:
    params = urllib.parse.urlencode(
        {"client": "dict-chrome-ex", "sl": source_lang, "tl": target_lang, "q": chunk}
    )
    url = f"https://clients5.google.com/translate_a/t?{params}"
    req = urllib.request.Request(url, headers={"User-Agent": BROWSER_UA})
    with urllib.request.urlopen(req, timeout=14) as resp:
        data = json.loads(resp.read().decode("utf-8"))
    # Puede devolver [["texto", "en"]] o ["texto"] según sl
    if isinstance(data, list) and data:
        first = data[0]
        if isinstance(first, list) and first:
            translated = str(first[0] or "").strip()
            detected = str(first[1] if len(first) > 1 and first[1] else source_lang).split("-")[0].lower()
            return detected, translated or chunk
        if isinstance(first, str):
            return source_lang, first.strip() or chunk
    raise RuntimeError("clients5 respuesta vacía")


def _gtx_translate_chunk(chunk: str, target_lang: str, source_lang: str = "auto") -> tuple[str, str]:
    params = urllib.parse.urlencode(
        {"client": "gtx", "sl": source_lang, "tl": target_lang, "dt": "t", "q": chunk}
    )
    url = f"https://translate.googleapis.com/translate_a/single?{params}"
    req = urllib.request.Request(url, headers={"User-Agent": BROWSER_UA})
    with urllib.request.urlopen(req, timeout=14) as resp:
        data = json.loads(resp.read().decode("utf-8"))
    translated = "".join(seg[0] for seg in (data[0] or []) if seg and seg[0]).strip()
    detected = str(data[2] if len(data) > 2 and data[2] else source_lang).split("-")[0].lower()
    return detected, translated or chunk


def _mymemory_translate_chunk(chunk: str, target_lang: str, source_lang: str = "en") -> str:
    src = source_lang if source_lang and source_lang != "auto" else "en"
    if src == target_lang:
        return chunk
    params = urllib.parse.urlencode(
        {"q": chunk[:480], "langpair": f"{src}|{target_lang}", "de": "biopulse.digest@users.noreply.github.com"}
    )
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
    """Traduce texto con cascada gratuita de 3 niveles: clients5 -> gtx -> MyMemory."""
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
            time.sleep(0.15)
        translated_chunk = ""
        last_err = ""
        for provider in ("clients5", "gtx", "mymemory"):
            try:
                if provider == "clients5":
                    det, translated_chunk = _clients5_translate_chunk(ch, target_lang, source_lang=source_lang)
                    if not detected_lang and det and det != "auto":
                        detected_lang = det
                elif provider == "gtx":
                    det, translated_chunk = _gtx_translate_chunk(ch, target_lang, source_lang=source_lang)
                    if not detected_lang and det and det != "auto":
                        detected_lang = det
                else:
                    src_guess = detected_lang or ("en" if target_lang == "es" else "es")
                    translated_chunk = _mymemory_translate_chunk(ch, target_lang, source_lang=src_guess)
                if translated_chunk:
                    break
            except Exception as exc:
                last_err = f"{provider}: {exc}"
                translated_chunk = ""
        if not translated_chunk:
            print(
                f"[WARN] Traducción a '{target_lang}' falló ({last_err}); se conserva original.",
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
    if not text:
        return default
    if re.search(r"[\u0370-\u03FF]", text):
        return "el"
    if re.search(r"[\u4E00-\u9FFF]", text):
        return "zh"
    if re.search(r"[\u0400-\u04FF]", text):
        return "ru"
    if re.search(r"[¿¡ñáéíóúü]", text.lower()) and len(
        re.findall(r"\b(?:de|la|el|los|las|para|con|una|del|sobre|entre)\b", text.lower())
    ) >= 2:
        return "es"
    return default


def compact_item_i18n(item: dict[str, Any]) -> None:
    """Elimina duplicación en i18n cuando el bloque coincide con el idioma original,
    reduciendo el tamaño de los JSON en ~45% sin perder ninguna traducción."""
    i18n = item.get("i18n")
    if not isinstance(i18n, dict):
        return
    orig_lang = str(item.get("original_lang") or "en").split("-")[0].lower()
    orig_title = item.get("title") or ""
    orig_abs = item.get("full_abstract") or item.get("summary") or ""
    for lang in list(i18n.keys()):
        entry = i18n.get(lang)
        if not isinstance(entry, dict):
            del i18n[lang]
            continue
        if lang == orig_lang and entry.get("title") == orig_title and (entry.get("full_abstract") or entry.get("summary")) == orig_abs:
            del i18n[lang]


def ensure_item_i18n(item: dict[str, Any], force: bool = False) -> bool:
    """Garantiza traducciones ES/EN compactas (solo guarda idiomas distintos al original)."""
    orig_lang_existing = str(item.get("original_lang") or "").split("-")[0].lower()
    existing_i18n = item.get("i18n") if isinstance(item.get("i18n"), dict) else {}

    def has_lang(lang: str) -> bool:
        if orig_lang_existing == lang and item.get("title"):
            return True
        block = existing_i18n.get(lang)
        return bool(
            isinstance(block, dict)
            and block.get("title")
            and block.get("summary")
            and block.get("translated", True) is not False
        )

    if not force and orig_lang_existing and has_lang("es") and has_lang("en"):
        compact_item_i18n(item)
        return False

    orig_title = item.get("title") or ""
    orig_summary = item.get("summary") or ""
    orig_abstract = item.get("full_abstract") or orig_summary

    if item.get("category") == "starter" and isinstance(existing_i18n.get("es"), dict) and isinstance(existing_i18n.get("en"), dict):
        item.setdefault("original_lang", "en")
        compact_item_i18n(item)
        return True

    no_abstract_thesis = (
        item.get("category") == "thesis"
        and (not item.get("has_abstract", True) or orig_abstract.startswith(THESIS_NO_ABSTRACT))
    )

    if no_abstract_thesis:
        det_t, title_es, ok_es = translate_text(orig_title, "es")
        orig_lang = det_t or detect_simple_lang(orig_title, "en")
        _, title_en, ok_en = (
            (orig_lang, orig_title, True)
            if orig_lang == "en"
            else translate_text(orig_title, "en", source_lang=orig_lang or "auto")
        )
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
        compact_item_i18n(item)
        return True

    body_hint = detect_simple_lang(orig_abstract, "en")
    title_hint = detect_simple_lang(orig_title, body_hint)

    if title_hint == "es" and body_hint == "es":
        orig_lang = "es"
        title_es, abs_es, ok_es = orig_title, orig_abstract, True
        _, title_en, ok_en_t = translate_text(orig_title, "en", source_lang="es")
        time.sleep(0.06)
        _, abs_en, ok_en_a = translate_text(orig_abstract, "en", source_lang="es")
        ok_en = ok_en_t and ok_en_a
    else:
        det_a, abs_es, ok_es_a = translate_text(orig_abstract, "es")
        time.sleep(0.06)
        det_t, title_es, ok_es_t = translate_text(orig_title, "es")
        ok_es = ok_es_a and ok_es_t
        orig_lang = det_a if det_a and det_a != "auto" else (det_t or body_hint or "en")

        if orig_lang == "en" and (not det_t or det_t == "en"):
            title_en, abs_en, ok_en = orig_title, orig_abstract, True
        elif orig_lang == "es":
            title_es, abs_es, ok_es = orig_title, orig_abstract, True
            _, title_en, ok_en_t = translate_text(orig_title, "en", source_lang="es")
            time.sleep(0.06)
            _, abs_en, ok_en_a = translate_text(orig_abstract, "en", source_lang="es")
            ok_en = ok_en_t and ok_en_a
        else:
            title_en = orig_title if det_t == "en" else translate_text(orig_title, "en", source_lang=det_t or "auto")[1]
            time.sleep(0.06)
            _, abs_en, ok_en = translate_text(orig_abstract, "en", source_lang=orig_lang)

    item["original_lang"] = orig_lang
    item["i18n"] = {}
    if orig_lang != "es":
        item["i18n"]["es"] = {
            "title": title_es or orig_title,
            "summary": truncate(abs_es or orig_summary, 340),
            "full_abstract": abs_es or orig_abstract,
            "translated": ok_es,
        }
    if orig_lang != "en":
        item["i18n"]["en"] = {
            "title": title_en or orig_title,
            "summary": truncate(abs_en or orig_summary, 340),
            "full_abstract": abs_en or orig_abstract,
            "translated": ok_en,
        }
    compact_item_i18n(item)
    time.sleep(0.08)
    return True


# ──────────────────────────────────────────────────────────────────────
# Tagging & Filtering
# ──────────────────────────────────────────────────────────────────────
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


def is_stale_news(published: str, edition_date: dt.date, max_days: int = MAX_NEWS_AGE_DAYS) -> bool:
    try:
        pub = dt.date.fromisoformat(published[:10])
    except (TypeError, ValueError):
        return True
    return (edition_date - pub).days > max_days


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


# ──────────────────────────────────────────────────────────────────────
# Source 1: Multi-Source Biomedical News (with real editorial photos)
# ──────────────────────────────────────────────────────────────────────
def _extract_rss_image(node: ET.Element, desc_raw: str) -> str | None:
    for tag in ("{http://search.yahoo.com/mrss/}content", "{http://search.yahoo.com/mrss/}thumbnail"):
        el = node.find(tag)
        if el is not None and el.attrib.get("url"):
            return html.unescape(el.attrib["url"])
    enc = node.find("enclosure")
    if enc is not None and enc.attrib.get("url") and "image" in (enc.attrib.get("type") or "image"):
        return html.unescape(enc.attrib["url"])
    content_enc = node.findtext("{http://purl.org/rss/1.0/modules/content/}encoded") or ""
    m = re.search(r'<img[^>]+src=["\']([^"\']+)["\']', f"{desc_raw} {content_enc}")
    if m:
        url = html.unescape(m.group(1))
        if url.startswith("http"):
            return url
    return None


def _parse_rss_date(raw: str) -> str:
    if not raw:
        return ""
    raw = raw.strip()
    if re.match(r"^\d{4}-\d{2}-\d{2}", raw):
        return raw[:10]
    try:
        return parsedate_to_datetime(raw).date().isoformat()
    except Exception:
        return ""


def fetch_biomed_news(
    seen_urls: set[str], edition_date: dt.date, limit: int = 3, start_offset: int = 0
) -> list[dict[str, Any]]:
    """Recopila noticias biomédicas frescas con foto real desde múltiples fuentes abiertas."""
    collected: list[dict[str, Any]] = []
    local_seen = set(seen_urls)

    for feed in NEWS_FEEDS:
        if len(collected) >= limit:
            break
        try:
            raw = http_get(feed["url"], timeout=12, browser_ua=True)
            root = ET.fromstring(raw)
        except Exception as exc:
            print(f"[WARN] RSS {feed['name']} falló: {exc}", file=sys.stderr)
            continue

        nodes = root.findall(".//item")
        taken_from_feed = 0
        max_take = min(feed.get("max_take", 2), limit - len(collected))
        skip_prefix = feed.get("skip_prefix", "")

        for node in nodes[start_offset:]:
            link = (node.findtext("link") or "").strip()
            title = clean_text(node.findtext("title"))
            if not link or not title or link in local_seen:
                continue
            if skip_prefix and title.startswith(skip_prefix):
                continue

            desc_raw = node.findtext("description") or ""
            summary = clean_text(desc_raw)
            if feed.get("strict_biomed") and not is_biomed_relevant(f"{title} {summary}"):
                continue

            image_url = _extract_rss_image(node, desc_raw)
            if feed.get("require_image") and not image_url:
                continue

            pub_raw = (
                node.findtext("pubDate")
                or node.findtext("{http://purl.org/dc/elements/1.1/}date")
                or ""
            )
            published = _parse_rss_date(pub_raw)
            if is_stale_news(published, edition_date, MAX_NEWS_AGE_DAYS):
                continue

            creator = clean_text(
                node.findtext("{http://purl.org/dc/elements/1.1/}creator")
                or node.findtext("author")
                or feed["name"]
            )
            body = summary or title

            collected.append(
                {
                    "id": stable_id("news", link),
                    "category": "news",
                    "category_label": "Noticia BioTech",
                    "title": title,
                    "summary": truncate(body, 320),
                    "full_abstract": truncate(body, 1200),
                    "authors": creator,
                    "source": feed["name"],
                    "published": published,
                    "reading_minutes": estimate_reading_minutes(body, "news"),
                    "url": link,
                    "image": image_url,
                    "access": "free",
                    "open_access": False,
                    "tags": infer_tags(title, body, "Ingeniería Biomédica"),
                }
            )
            local_seen.add(link)
            taken_from_feed += 1
            if taken_from_feed >= max_take or len(collected) >= limit:
                break

    # Ordenar primero las noticias con fotografía real (evitando ilustraciones cuando haya foto)
    collected.sort(
        key=lambda it: (
            0 if (it.get("image") and not re.search(r"illustration", it["image"], re.I)) else (1 if it.get("image") else 2),
            -(int(it.get("published", "0000-00-00").replace("-", "") or 0)),
        )
    )
    return collected[:limit]


# ──────────────────────────────────────────────────────────────────────
# Source 2: arXiv Preprints
# ──────────────────────────────────────────────────────────────────────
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

        authors_list = [clean_text(a.findtext("a:name", "", ns)) for a in entry.findall("a:author", ns)]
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
                "reading_minutes": estimate_reading_minutes(abstract, "paper"),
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


# ──────────────────────────────────────────────────────────────────────
# Source 3: Europe PMC Open Access Papers
# ──────────────────────────────────────────────────────────────────────
def fetch_europepmc_papers(seen_urls: set[str], limit: int = 2, page: int = 1) -> list[dict[str, Any]]:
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
            "Open-access biomedical engineering research article indexed in Europe PMC."
        )
        authors = clean_text(rec.get("authorString")) or "Research team"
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
                "reading_minutes": estimate_reading_minutes(abstract, "paper"),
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


# ──────────────────────────────────────────────────────────────────────
# Source 4: Dissertations with Real Abstracts (OpenAlex + Crossref)
# ──────────────────────────────────────────────────────────────────────
def _reconstruct_openalex_abstract(inv_index: dict[str, list[int]] | None) -> str:
    if not isinstance(inv_index, dict) or not inv_index:
        return ""
    max_pos = 0
    for positions in inv_index.values():
        if positions:
            m = max(positions)
            if m > max_pos:
                max_pos = m
    if max_pos > 1500:
        max_pos = 1500
    words = [""] * (max_pos + 1)
    for word, positions in inv_index.items():
        for pos in positions:
            if 0 <= pos <= max_pos:
                words[pos] = word
    return clean_text(" ".join(w for w in words if w))


def _fetch_openalex_theses(seen_urls: set[str], day_index: int, limit: int = 2) -> list[dict[str, Any]]:
    items: list[dict[str, Any]] = []
    for shift in range(3):
        topic_query, topic_es = DISSERTATION_TOPICS[(day_index + shift) % len(DISSERTATION_TOPICS)]
        params = urllib.parse.urlencode(
            {
                "search": topic_query,
                "filter": "type:dissertation,has_abstract:true",
                "sort": "publication_date:desc",
                "per-page": 10,
            }
        )
        url = f"https://api.openalex.org/works?{params}"
        try:
            payload = json.loads(http_get(url, timeout=14))
        except Exception as exc:
            print(f"[WARN] OpenAlex Dissertations falló ({topic_query}): {exc}", file=sys.stderr)
            continue

        for work in payload.get("results", []):
            title = clean_text(work.get("title"))
            abstract = _reconstruct_openalex_abstract(work.get("abstract_inverted_index"))
            if not title or len(abstract) < 80:
                continue
            if not is_biomed_relevant(f"{title} {abstract[:240]}"):
                continue

            oa = work.get("open_access") or {}
            doi_url = work.get("doi") or ""
            primary_loc = work.get("primary_location") or {}
            landing = primary_loc.get("landing_page_url") or ""
            pdf_url = oa.get("oa_url") or primary_loc.get("pdf_url") or ""
            link = (doi_url or landing or pdf_url or work.get("id") or "").strip()
            if not link or link in seen_urls:
                continue

            authorships = work.get("authorships") or []
            author_names = [
                clean_text((a.get("author") or {}).get("display_name"))
                for a in authorships[:3]
                if (a.get("author") or {}).get("display_name")
            ]
            inst_name = ""
            for a in authorships:
                insts = a.get("institutions") or []
                if insts and insts[0].get("display_name"):
                    inst_name = clean_text(insts[0]["display_name"])
                    break
            if not inst_name:
                src = (primary_loc.get("source") or {}).get("display_name")
                inst_name = clean_text(src) or "University Repository"

            authors_str = ", ".join(author_names) if author_names else inst_name
            doi_clean = re.sub(r"^https?://doi\.org/", "", doi_url).strip()
            published = (work.get("publication_date") or str(work.get("publication_year") or ""))[:10]
            is_oa = bool(oa.get("is_oa"))

            items.append(
                {
                    "id": stable_id("thesis", link),
                    "category": "thesis",
                    "category_label": "Tesis",
                    "title": title,
                    "summary": truncate(abstract, 340),
                    "full_abstract": truncate(abstract, 1600),
                    "authors": authors_str,
                    "institution": inst_name,
                    "source": inst_name,
                    "identifier": f"DOI:{doi_clean}" if doi_clean else "",
                    "published": published,
                    "reading_minutes": estimate_reading_minutes(abstract, "thesis"),
                    "url": link,
                    "pdf_url": pdf_url if pdf_url and pdf_url != link else None,
                    "access": "open" if is_oa else "free",
                    "open_access": is_oa,
                    "has_abstract": True,
                    "tags": infer_tags(title, abstract, topic_es),
                }
            )
            seen_urls.add(link)
            if len(items) >= limit:
                return items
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


def fetch_theses(seen_urls: set[str], day_index: int, limit: int = 2) -> list[dict[str, Any]]:
    """Prioriza tesis con resumen real (OpenAlex + Crossref has-abstract:true)."""
    items = _fetch_openalex_theses(seen_urls, day_index=day_index, limit=limit)
    if len(items) >= limit:
        return items

    # Respaldo: Crossref filtrando primero tesis con resumen real (has-abstract:true)
    for filter_str in ("type:dissertation,has-abstract:true", "type:dissertation"):
        for shift in range(3):
            if len(items) >= limit:
                return items
            topic_query, topic_es = DISSERTATION_TOPICS[(day_index + shift) % len(DISSERTATION_TOPICS)]
            params = urllib.parse.urlencode(
                {"query.title": topic_query, "filter": filter_str, "rows": 12}
            )
            url = f"https://api.crossref.org/works?{params}"
            try:
                payload = json.loads(http_get(url, timeout=14))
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
                author_names = [
                    f"{a.get('given', '')} {a.get('family', '')}".strip()
                    for a in authors_raw[:3]
                    if a.get("given") or a.get("family")
                ]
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
                        "full_abstract": truncate(abstract, 1600),
                        "authors": authors_str,
                        "institution": inst_name,
                        "source": inst_name,
                        "identifier": f"DOI:{doi}" if doi else "",
                        "published": published,
                        "reading_minutes": estimate_reading_minutes(abstract, "thesis"),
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


# ──────────────────────────────────────────────────────────────────────
# Curriculum, Edition Builder & Storage Sharding + RSS 2.0 Feed
# ──────────────────────────────────────────────────────────────────────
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
    compact_item_i18n(pick)
    return pick


def load_all_editions() -> list[dict[str, Any]]:
    """Carga todas las ediciones desde data/months/*.json (o respaldo en data/archive.json)."""
    by_date: dict[str, dict[str, Any]] = {}
    if MONTHS_DIR.exists():
        for mf in sorted(MONTHS_DIR.glob("*.json")):
            try:
                payload = json.loads(mf.read_text(encoding="utf-8"))
                for ed in payload.get("editions", []):
                    if ed.get("date"):
                        by_date[ed["date"]] = ed
            except Exception:
                pass
    if ARCHIVE_PATH.exists():
        try:
            arch = json.loads(ARCHIVE_PATH.read_text(encoding="utf-8"))
            for ed in arch.get("editions", []):
                if ed.get("date") and ed["date"] not in by_date:
                    by_date[ed["date"]] = ed
        except Exception:
            pass
    return sorted(by_date.values(), key=lambda e: e["date"], reverse=True)


def edition_day_index(edition_date: dt.date) -> int:
    return edition_date.timetuple().tm_yday + edition_date.year * 366


def build_edition(
    edition_date: dt.date,
    seen_urls: set[str],
    curriculum: list[dict[str, Any]],
    batch_offset: int = 0,
    translate: bool = True,
) -> dict[str, Any]:
    day_index = edition_day_index(edition_date)

    news = fetch_biomed_news(seen_urls, edition_date, limit=3, start_offset=batch_offset * 2)
    for it in news:
        seen_urls.add(it["url"])

    arxiv = fetch_arxiv_papers(seen_urls, limit=3, start_offset=batch_offset * 4)
    for it in arxiv:
        seen_urls.add(it["url"])

    epmc = fetch_europepmc_papers(seen_urls, limit=2, page=batch_offset + 1)
    for it in epmc:
        seen_urls.add(it["url"])

    theses = fetch_theses(seen_urls, day_index=day_index, limit=2)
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


def translate_and_compact_editions(editions: list[dict[str, Any]], curriculum: list[dict[str, Any]], force: bool = False) -> int:
    by_id = {c["id"]: c for c in curriculum}
    updated = 0
    for ed in editions:
        for idx, item in enumerate(ed.get("items", [])):
            if not item.get("reading_minutes"):
                item["reading_minutes"] = estimate_reading_minutes(
                    item.get("full_abstract") or item.get("summary") or "", item.get("category", "paper")
                )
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
            else:
                compact_item_i18n(item)
    return updated


def write_rss_feed(editions: list[dict[str, Any]], meta: dict[str, Any]) -> None:
    """Genera feed.xml (RSS 2.0 válido) con los últimos 25 documentos."""
    rss = ET.Element("rss", {"version": "2.0", "xmlns:atom": "http://www.w3.org/2005/Atom"})
    ch = ET.SubElement(rss, "channel")
    ET.SubElement(ch, "title").text = "BioPulse Diario — Bioelectrónica y BioTech"
    ET.SubElement(ch, "link").text = SITE_URL
    ET.SubElement(ch, "description").text = meta.get("subtitle", "")
    ET.SubElement(ch, "language").text = "es"
    ET.SubElement(ch, "lastBuildDate").text = format_datetime(dt.datetime.now(dt.timezone.utc))
    ET.SubElement(
        ch,
        "{http://www.w3.org/2005/Atom}link",
        {"href": f"{SITE_URL}feed.xml", "rel": "self", "type": "application/rss+xml"},
    )

    seen_ids: set[str] = set()
    count = 0
    for ed in editions[:10]:
        ed_date = ed.get("date", "")
        for item in ed.get("items", []):
            if item.get("category") == "starter":
                continue
            item_id = item.get("id", "")
            if not item_id or item_id in seen_ids:
                continue
            seen_ids.add(item_id)

            es_block = (item.get("i18n") or {}).get("es") or {}
            title = es_block.get("title") or item.get("title") or ""
            summary = es_block.get("summary") or item.get("summary") or ""
            deep_link = f"{SITE_URL}?edition={ed_date}&item={urllib.parse.quote(item_id)}"

            entry = ET.SubElement(ch, "item")
            ET.SubElement(entry, "title").text = title
            ET.SubElement(entry, "link").text = deep_link
            guid = ET.SubElement(entry, "guid", {"isPermaLink": "false"})
            guid.text = f"biopulse:{ed_date}:{item_id}"
            ET.SubElement(entry, "description").text = f"{summary} ({item.get('source', '')})"
            ET.SubElement(entry, "category").text = item.get("category_label") or item.get("category") or "BioTech"
            try:
                y, m, d = [int(x) for x in ed_date[:10].split("-")]
                pub_dt = dt.datetime(y, m, d, 12, 0, tzinfo=dt.timezone.utc)
                ET.SubElement(entry, "pubDate").text = format_datetime(pub_dt)
            except Exception:
                pass
            count += 1
            if count >= 25:
                break
        if count >= 25:
            break

    xml_bytes = ET.tostring(rss, encoding="utf-8", xml_declaration=True)
    FEED_PATH.write_bytes(xml_bytes + b"\n")


def _dump_compact_json(path: Path, payload: Any) -> None:
    path.write_text(json.dumps(payload, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")


def save_outputs(editions: list[dict[str, Any]], curriculum: list[dict[str, Any]]) -> None:
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    MONTHS_DIR.mkdir(parents=True, exist_ok=True)

    editions = sorted(editions, key=lambda e: e["date"], reverse=True)[:365]
    for ed in editions:
        for item in ed.get("items", []):
            compact_item_i18n(item)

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
        "curriculum_count": len(curriculum),
    }

    # 1. Shards mensuales: data/months/YYYY-MM.json
    by_month: dict[str, list[dict[str, Any]]] = {}
    for ed in editions:
        month_key = ed["date"][:7]
        by_month.setdefault(month_key, []).append(ed)

    for month_key, month_editions in by_month.items():
        _dump_compact_json(MONTHS_DIR / f"{month_key}.json", {"month": month_key, "editions": month_editions})

    # 2. Índice ultraligero: data/index.json (~2 KB)
    index_payload = {
        "meta": meta,
        "months": sorted(by_month.keys(), reverse=True),
        "editions": [
            {
                "date": ed["date"],
                "month": ed["date"][:7],
                "focus_topic": ed.get("focus_topic", ""),
                "counts": ed.get("counts", {}),
            }
            for ed in editions
        ],
    }
    _dump_compact_json(INDEX_PATH, index_payload)

    # 3. Última edición para pintura instantánea: data/latest.json
    if editions:
        _dump_compact_json(LATEST_PATH, {"meta": meta, "edition": editions[0]})

    # 4. Archivo compacto de respaldo (últimas 30 ediciones para compatibilidad)
    _dump_compact_json(
        ARCHIVE_PATH,
        {"meta": meta, "curriculum": curriculum, "editions": editions[:30]},
    )

    # 5. Feed RSS 2.0
    write_rss_feed(editions, meta)

    print(
        f"[OK] Salidas actualizadas: {len(editions)} ediciones ({len(by_month)} meses), "
        f"{total_items} recursos indexados (última: {meta['latest_date']})."
    )


def main() -> int:
    parser = argparse.ArgumentParser(description="Recopila la edición diaria bilingüe (ES/EN) de BioPulse Diario.")
    parser.add_argument("--date", help="Fecha objetivo YYYY-MM-DD (por defecto: hoy en UTC).")
    parser.add_argument("--bootstrap-days", type=int, default=0, help="Genera N días iniciales si no hay historial.")
    parser.add_argument("--skip-if-exists", action="store_true", help="Omite si ya existe la edición de la fecha.")
    parser.add_argument("--translate-archive", action="store_true", help="Traduce y compacta ediciones existentes.")
    parser.add_argument("--force-translate", action="store_true", help="Re-traduce todo al usar --translate-archive.")
    parser.add_argument("--no-translate", action="store_true", help="Omite la traducción automática.")
    args = parser.parse_args()

    today_utc = dt.datetime.now(dt.timezone.utc).date()
    target_date = dt.date.fromisoformat(args.date) if args.date else today_utc

    curriculum = load_curriculum()
    editions = load_all_editions()
    editions_by_date: dict[str, dict[str, Any]] = {ed["date"]: ed for ed in editions}

    if args.translate_archive:
        updated = translate_and_compact_editions(editions, curriculum, force=args.force_translate)
        print(f"[INFO] Traducciones/compactación aplicadas en {updated} elementos.")
        save_outputs(editions, curriculum)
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

    all_eds = list(editions_by_date.values())
    save_outputs(all_eds, curriculum)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
