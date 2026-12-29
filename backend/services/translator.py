from __future__ import annotations

import json
import time
from typing import Callable, Literal, Optional

from pydantic import BaseModel, Field

from config import TRANSLATION_STYLES
from models import Cue


def _translate_single_google(text: str) -> str:
    from deep_translator import GoogleTranslator

    if not text.strip():
        return ""
    translator = GoogleTranslator(source="zh-CN", target="km")
    for attempt in range(3):
        try:
            res = translator.translate(text)
            return (res or "").strip()
        except Exception:
            if attempt == 2:
                raise
            time.sleep(0.6 * (attempt + 1))
    return text


def translate_cues_free(
    cues: list[Cue],
    on_progress: Optional[Callable[[float, str], None]] = None,
) -> list[Cue]:
    if not cues:
        return cues

    from deep_translator import GoogleTranslator

    translator = GoogleTranslator(source="zh-CN", target="km")
    total = len(cues)
    updated: list[Cue] = []

    batch_size = 12
    for start_idx in range(0, total, batch_size):
        batch = cues[start_idx : start_idx + batch_size]
        zh_texts = [c.zh.strip() for c in batch]
        km_results: list[str] = []

        try:
            joined = "\n".join(zh_texts)
            if len(joined) < 4200 and all(zh_texts):
                translated_block = translator.translate(joined) or ""
                lines = [ln.strip() for ln in translated_block.splitlines()]
                if len(lines) == len(batch):
                    km_results = lines
        except Exception:
            km_results = []

        if len(km_results) != len(batch):
            km_results = []
            for zh in zh_texts:
                try:
                    km_results.append(_translate_single_google(zh))
                except Exception:
                    km_results.append(zh)

        for cue, km_text in zip(batch, km_results):
            updated.append(cue.model_copy(update={"km": km_text}))

        done = min(total, start_idx + len(batch))
        if on_progress:
            on_progress(done / total, f"កំពុងបកប្រែ Free Mode ({done}/{total} ឃ្លា)...")

    return updated


class _TranslatedCueItem(BaseModel):
    index: int = Field(description="Exact integer index from input")
    km: str = Field(description="Natural Khmer Unicode translation")
    gender: Literal["male", "female"] = Field(
        description="Speaker gender ('male' or 'female'), keeping the acoustic_gender hint unless dialogue context clearly proves otherwise"
    )
    emotion: str = Field(
        default="natural",
        description="Short vocal emotion tag for voice acting (natural, warm, cheerful, emotional, dramatic, calm, urgent)",
    )


class _TranslationBatchOutput(BaseModel):
    items: list[_TranslatedCueItem]


def translate_cues_gemini(
    cues: list[Cue],
    api_key: str,
    model_name: str = "gemini-helium",
    translation_style: str = "natural",
    custom_glossary: str = "",
    on_progress: Optional[Callable[[float, str], None]] = None,
) -> list[Cue]:
    if not cues:
        return cues
    if not api_key or not api_key.strip():
        raise ValueError("Gemini API Key is required for Gemini AI mode.")

    from google import genai

    client = genai.Client(api_key=api_key.strip())
    style_meta = next((s for s in TRANSLATION_STYLES if s["id"] == translation_style), TRANSLATION_STYLES[0])
    glossary_block = (
        f"\nGlossary / Name Mappings (MUST follow strictly):\n{custom_glossary.strip()}\n"
        if custom_glossary.strip()
        else ""
    )

    system_instruction = (
        "You are a professional Chinese-to-Khmer audiovisual subtitle and voice-dubbing translator. "
        f"{style_meta['prompt']} "
        "Rules:\n"
        "1. Preserve the exact index for every cue.\n"
        "2. Output clean, modern Khmer Unicode (no Romanized Khmer, no Chinese characters left untranslated).\n"
        "3. Keep phrasing natural, expressive, and concise so it fits the spoken duration for Khmer voice dubbing.\n"
        "4. Use the acoustic_gender hint and surrounding dialogue to choose appropriate Khmer pronouns/particles "
        "(e.g. បង/អូន/ខ្ញុំ/ចាស/បាទ) and return the refined speaker gender ('male' or 'female') plus an emotion tag.\n"
        "5. Return ONLY JSON matching the schema."
        f"{glossary_block}"
    )

    total = len(cues)
    chunk_size = 35
    updated = list(cues)

    for start_idx in range(0, total, chunk_size):
        end_idx = min(total, start_idx + chunk_size)
        context_before = updated[max(0, start_idx - 3) : start_idx]
        chunk = updated[start_idx:end_idx]

        payload = {
            "previous_context": [
                {"zh": c.zh, "km": c.km, "gender": c.gender} for c in context_before
            ],
            "cues_to_translate": [
                {
                    "index": start_idx + offset,
                    "duration_sec": round(max(0.2, c.end - c.start), 2),
                    "acoustic_gender": c.gender,
                    "zh": c.zh,
                }
                for offset, c in enumerate(chunk)
            ],
        }

        if on_progress:
            on_progress(
                start_idx / total,
                f"Gemini ({model_name}) កំពុងបកប្រែឃ្លា {start_idx + 1}–{end_idx} / {total}...",
            )

        interaction = client.interactions.create(
            model=model_name,
            system_instruction=system_instruction,
            input=json.dumps(payload, ensure_ascii=False),
            response_format={
                "type": "text",
                "mime_type": "application/json",
                "schema": _TranslationBatchOutput.model_json_schema(),
            },
        )

        raw = (interaction.output_text or "").strip()
        parsed = _TranslationBatchOutput.model_validate_json(raw)
        item_map = {item.index: item for item in parsed.items}

        for offset, cue in enumerate(chunk):
            global_idx = start_idx + offset
            found = item_map.get(global_idx)
            km_text = found.km.strip() if found and found.km.strip() else _translate_single_google(cue.zh)
            gender = found.gender if found else cue.gender
            emotion = (found.emotion or "natural").strip() if found else cue.emotion
            updated[global_idx] = cue.model_copy(
                update={"km": km_text, "gender": gender, "emotion": emotion}
            )

        if on_progress:
            on_progress(
                end_idx / total,
                f"Gemini បកប្រែបាន {end_idx}/{total} ឃ្លា",
            )

    return updated


def retranslate_single_cue(
    zh: str,
    context_before: str = "",
    context_after: str = "",
    engine_mode: str = "free",
    gemini_api_key: Optional[str] = None,
    gemini_model: str = "gemini-helium",
    translation_style: str = "natural",
    custom_glossary: str = "",
) -> str:
    if not zh.strip():
        return ""
    if engine_mode == "gemini" and gemini_api_key and gemini_api_key.strip():
        from google import genai

        style_meta = next((s for s in TRANSLATION_STYLES if s["id"] == translation_style), TRANSLATION_STYLES[0])
        client = genai.Client(api_key=gemini_api_key.strip())
        prompt = (
            f"Context before: {context_before or '(none)'}\n"
            f"Line to translate (Chinese): {zh}\n"
            f"Context after: {context_after or '(none)'}\n"
            + (f"Glossary:\n{custom_glossary}\n" if custom_glossary.strip() else "")
            + "Return ONLY the natural Khmer Unicode translation with no quotes or explanation."
        )
        interaction = client.interactions.create(
            model=gemini_model,
            system_instruction=f"You are a Chinese-to-Khmer dubbing translator. {style_meta['prompt']}",
            input=prompt,
        )
        return (interaction.output_text or "").strip().strip('"').strip("'")

    return _translate_single_google(zh)
