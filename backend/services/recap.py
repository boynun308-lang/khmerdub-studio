from __future__ import annotations

import json
import time
import uuid
from pathlib import Path
from typing import Callable, Optional

from pydantic import BaseModel, Field

from config import RECAP_STYLES
from models import Cue, RecapConfig, RecapSummary
from services.translator import translate_cues_free


class _RecapBeat(BaseModel):
    start: float = Field(description="Start time in seconds for this narration beat")
    end: float = Field(description="End time in seconds for this narration beat")
    scene_note: str = Field(description="Short Chinese/scene summary of what happens in this part")
    narration_km: str = Field(
        description="Fluent, engaging Khmer Unicode movie-recap narration spoken aloud during this time window"
    )
    emotion: str = Field(
        default="dramatic",
        description="Narrator tone for TTS (e.g. engaging, dramatic, suspenseful, warm, excited, humorous)",
    )


class _GeminiRecapOutput(BaseModel):
    title_km: str = Field(description="Catchy, viral Khmer title for this movie recap video")
    hook_km: str = Field(description="Opening 1-sentence hook in Khmer to grab viewer attention")
    social_caption: str = Field(
        description="Ready-to-post 2-3 sentence Khmer caption for Facebook/TikTok/YouTube"
    )
    hashtags: list[str] = Field(
        description="5 to 8 relevant Khmer and movie recap hashtags (e.g. #សម្រាយរឿង #រឿងចិន)"
    )
    beats: list[_RecapBeat] = Field(
        description="Chronological scene-by-scene Khmer storytelling narration covering the full video duration"
    )


def _pacing_instruction(pacing: str) -> str:
    if pacing == "concise":
        return "Keep beats concise (1 beat every 7-12 seconds), punchy, short sentences with breathing room."
    if pacing == "detailed":
        return "Provide rich, vivid scene-by-scene storytelling (1 beat every 4-7 seconds), explaining every key twist, reaction, and detail."
    return "Use balanced storytelling pacing (1 beat every 5-9 seconds), matching the rhythm of top Cambodian movie recap videos."


def _build_recap_system_prompt(recap: RecapConfig, duration: float, custom_glossary: str = "") -> str:
    style_meta = next((s for s in RECAP_STYLES if s["id"] == recap.style), RECAP_STYLES[0])
    glossary_part = (
        f"\nCharacter Names / Glossary (MUST use these exact Khmer names):\n{custom_glossary.strip()}\n"
        if custom_glossary.strip()
        else ""
    )
    context_part = (
        f"\nExtra Story Info from Creator:\n{recap.story_context.strip()}\n"
        if recap.story_context.strip()
        else ""
    )
    hook_rule = (
        f"Start the very first beat with this opening hook (or closely adapt it): {recap.custom_hook.strip()}\n"
        if recap.include_hook and recap.custom_hook.strip()
        else (
            "Start the first beat with an irresistible Cambodian movie-recap hook that makes viewers stop scrolling.\n"
            if recap.include_hook
            else "Jump directly into narrating the story from the opening scene.\n"
        )
    )
    outro_rule = (
        f"In the final beat near the end of the video, smoothly include this closing call-to-action: {recap.custom_outro.strip()}\n"
        if recap.include_outro and recap.custom_outro.strip()
        else (
            "End the final beat with a cliffhanger or natural Cambodian recap sign-off inviting viewers to follow for the next part.\n"
            if recap.include_outro
            else "End cleanly when the scene concludes.\n"
        )
    )

    return (
        "You are Cambodia's #1 professional Movie Recap scriptwriter and storyteller (អ្នកសរសេរស្គ្រីបសម្រាយរឿងអាជីព). "
        f"{style_meta['prompt']}\n"
        f"Pacing: {_pacing_instruction(recap.pacing)}\n"
        f"Total video duration: {duration:.1f} seconds. Ensure beat timestamps stay strictly within [0.0, {max(1.0, duration):.1f}], "
        "do not overlap, and each Khmer narration sentence can be comfortably spoken within its [start, end] duration.\n"
        "IMPORTANT LANGUAGE RULES:\n"
        "- Write 100% fluent, natural modern Khmer Unicode (NO raw Chinese characters in narration_km, NO robotic literal translation).\n"
        "- Narrate as an engaging storyteller explaining the story to viewers ('សម្រាយរឿង'), NOT word-for-word subtitle translation.\n"
        f"- {hook_rule}"
        f"- {outro_rule}"
        "- Return ONLY valid JSON matching the schema."
        f"{context_part}"
        f"{glossary_part}"
    )


def _convert_gemini_recap_to_cues(
    parsed: _GeminiRecapOutput,
    duration: float,
    narrator_gender: str = "male",
) -> tuple[list[Cue], RecapSummary]:
    cues: list[Cue] = []
    max_t = max(1.0, float(duration)) if duration > 0 else 99999.0

    for beat in parsed.beats:
        km = (beat.narration_km or "").strip()
        if not km:
            continue
        start = round(max(0.0, min(max_t - 0.3, float(beat.start))), 3)
        end = round(max(start + 0.5, min(max_t, float(beat.end))), 3)
        cues.append(
            Cue(
                id=uuid.uuid4().hex[:10],
                start=start,
                end=end,
                zh=(beat.scene_note or "").strip(),
                km=km,
                gender="female" if narrator_gender == "female" else "male",
                emotion=(beat.emotion or "dramatic").strip(),
            )
        )

    cues.sort(key=lambda c: c.start)
    # Prevent overlaps cleanly
    for i in range(1, len(cues)):
        if cues[i].start < cues[i - 1].end:
            cues[i - 1].end = round(max(cues[i - 1].start + 0.4, cues[i].start - 0.05), 3)

    full_script = "\n\n".join(c.km for c in cues)
    hashtags = [
        h if h.startswith("#") else f"#{h}"
        for h in (parsed.hashtags or [])
        if h.strip()
    ] or ["#សម្រាយរឿង", "#រឿងចិន", "#MovieRecap", "#KhmerRecap"]

    summary = RecapSummary(
        title_km=(parsed.title_km or "").strip(),
        hook_km=(parsed.hook_km or (cues[0].km if cues else "")).strip(),
        social_caption=(parsed.social_caption or "").strip(),
        hashtags=hashtags,
        full_script=full_script,
    )
    return cues, summary


def _wait_for_gemini_file_active(client, uploaded_file, timeout_s: int = 120):
    name = getattr(uploaded_file, "name", None)
    if not name:
        return uploaded_file
    deadline = time.time() + timeout_s
    cur = uploaded_file
    while time.time() < deadline:
        state_obj = getattr(cur, "state", None)
        state_str = str(getattr(state_obj, "name", state_obj) or "").upper()
        if "ACTIVE" in state_str or not state_str:
            return cur
        if "FAILED" in state_str:
            raise RuntimeError("Gemini failed to process the uploaded video proxy.")
        time.sleep(2.0)
        cur = client.files.get(name=name)
    return cur


def generate_recap_gemini_video(
    proxy_video: Path,
    api_key: str,
    model_name: str,
    recap: RecapConfig,
    duration: float,
    narrator_gender: str = "male",
    custom_glossary: str = "",
    on_progress: Optional[Callable[[float, str], None]] = None,
) -> tuple[list[Cue], RecapSummary]:
    """Gemini watches the actual video scenes + hears Chinese speech to craft a Khmer Movie Recap."""
    from google import genai

    if not api_key or not api_key.strip():
        raise ValueError("Gemini API Key is required for Gemini Visual Story Recap.")

    client = genai.Client(api_key=api_key.strip())
    uploaded = None
    try:
        if on_progress:
            on_progress(0.15, "កំពុងបញ្ជូនវីដេអូទៅ Gemini ដើម្បីមើលសាច់រឿងផ្ទាល់...")
        uploaded = client.files.upload(file=str(proxy_video))

        if on_progress:
            on_progress(0.35, "Gemini កំពុងវិភាគរូបភាព និងសាច់រឿងក្នុងវីដេអូ...")
        uploaded = _wait_for_gemini_file_active(client, uploaded)

        if on_progress:
            on_progress(0.55, f"Gemini ({model_name}) កំពុងនិពន្ធស្គ្រីបសម្រាយរឿងភាសាខ្មែរ...")

        system_instruction = _build_recap_system_prompt(recap, duration, custom_glossary)

        interaction = client.interactions.create(
            model=model_name,
            system_instruction=system_instruction,
            input=[
                {
                    "type": "text",
                    "text": (
                        f"Watch this {duration:.1f}-second Chinese video carefully (both visual action and spoken dialogue) "
                        "and create a gripping, time-synced Khmer Movie Recap (សម្រាយរឿង) with viral title, caption, hashtags, and narration beats."
                    ),
                },
                {
                    "type": "video",
                    "uri": uploaded.uri,
                    "mime_type": uploaded.mime_type or "video/mp4",
                },
            ],
            response_format={
                "type": "text",
                "mime_type": "application/json",
                "schema": _GeminiRecapOutput.model_json_schema(),
            },
        )

        raw = (interaction.output_text or "").strip()
        parsed = _GeminiRecapOutput.model_validate_json(raw)
        cues, summary = _convert_gemini_recap_to_cues(parsed, duration, narrator_gender)

        if on_progress:
            on_progress(1.0, f"និពន្ធស្គ្រីបសម្រាយរឿងរួចរាល់៖ {len(cues)} វគ្គ!")
        return cues, summary
    finally:
        if uploaded is not None and getattr(uploaded, "name", None):
            try:
                client.files.delete(name=uploaded.name)
            except Exception:
                pass


def generate_recap_gemini_from_transcript(
    source_cues: list[Cue],
    api_key: str,
    model_name: str,
    recap: RecapConfig,
    duration: float,
    narrator_gender: str = "male",
    custom_glossary: str = "",
    on_progress: Optional[Callable[[float, str], None]] = None,
) -> tuple[list[Cue], RecapSummary]:
    """Turn Whisper Chinese transcript cues into a captivating Khmer Movie Recap script using Gemini."""
    from google import genai

    if not api_key or not api_key.strip():
        raise ValueError("Gemini API Key is required.")

    client = genai.Client(api_key=api_key.strip())
    if on_progress:
        on_progress(0.25, f"Gemini ({model_name}) កំពុងរៀបចំសាច់រឿង និងសរសេរស្គ្រីបសម្រាយរឿងខ្មែរ...")

    transcript_payload = [
        {
            "start": round(c.start, 2),
            "end": round(c.end, 2),
            "gender": c.gender,
            "zh": c.zh,
        }
        for c in source_cues
    ]

    system_instruction = _build_recap_system_prompt(recap, duration, custom_glossary)

    interaction = client.interactions.create(
        model=model_name,
        system_instruction=system_instruction,
        input=(
            "Here is the timestamped Chinese dialogue transcript of the video:\n"
            + json.dumps(transcript_payload, ensure_ascii=False)
            + "\n\nRewrite and narrate this as a captivating, flowing Cambodian Movie Recap (សម្រាយរឿង) covering the full timeline."
        ),
        response_format={
            "type": "text",
            "mime_type": "application/json",
            "schema": _GeminiRecapOutput.model_json_schema(),
        },
    )

    raw = (interaction.output_text or "").strip()
    parsed = _GeminiRecapOutput.model_validate_json(raw)
    cues, summary = _convert_gemini_recap_to_cues(parsed, duration, narrator_gender)

    if on_progress:
        on_progress(1.0, f"និពន្ធស្គ្រីបសម្រាយរឿងរួចរាល់៖ {len(cues)} វគ្គ!")
    return cues, summary


def generate_recap_free(
    source_cues: list[Cue],
    recap: RecapConfig,
    duration: float,
    title: str = "",
    narrator_gender: str = "male",
    on_progress: Optional[Callable[[float, str], None]] = None,
) -> tuple[list[Cue], RecapSummary]:
    """100% Free Mode Recap builder: merges dialogue into story beats, translates to Khmer, adds Hook & Outro."""
    if not source_cues:
        raise RuntimeError("មិនមានអត្ថបទសន្ទនាចិនដើម្បីសម្រាយរឿងទេ (No speech detected).")

    if on_progress:
        on_progress(0.15, "កំពុងរៀបចំវគ្គសាច់រឿងសម្រាប់សម្រាយរឿង (Free Mode)...")

    target_window = {"concise": 10.0, "balanced": 7.0, "detailed": 4.5}.get(recap.pacing, 7.0)
    merged: list[Cue] = []
    buf_start = source_cues[0].start
    buf_end = source_cues[0].end
    buf_zh: list[str] = [source_cues[0].zh.strip()]

    for c in source_cues[1:]:
        gap = c.start - buf_end
        span = c.end - buf_start
        if span <= target_window and gap <= 2.2 and len(" ".join(buf_zh)) < 90:
            buf_end = c.end
            if c.zh.strip():
                buf_zh.append(c.zh.strip())
        else:
            merged.append(
                Cue(
                    id=uuid.uuid4().hex[:10],
                    start=round(buf_start, 3),
                    end=round(max(buf_start + 0.6, buf_end), 3),
                    zh="，".join(buf_zh),
                    km="",
                    gender="female" if narrator_gender == "female" else "male",
                )
            )
            buf_start = c.start
            buf_end = c.end
            buf_zh = [c.zh.strip()]

    merged.append(
        Cue(
            id=uuid.uuid4().hex[:10],
            start=round(buf_start, 3),
            end=round(max(buf_start + 0.6, buf_end), 3),
            zh="，".join(buf_zh),
            km="",
            gender="female" if narrator_gender == "female" else "male",
        )
    )

    def _tr_cb(frac: float, msg: str):
        if on_progress:
            on_progress(0.2 + frac * 0.72, f"កំពុងសម្រាយ និងបកប្រែវគ្គសាច់រឿង ({int(frac * 100)}%)...")

    translated = translate_cues_free(merged, _tr_cb)

    # Style-aware Khmer storytelling transitions for natural flow
    default_hooks = {
        "classic": "សួស្តីអ្នកទាំងអស់គ្នា! ថ្ងៃនេះសូមនាំមកទស្សនាសម្រាយរឿងដ៏ជក់ចិត្តមួយ។",
        "tiktok": "អ្នកទាំងអស់គ្នាធ្លាប់ឃើញរឿងបែបនេះទេ? មកមើលទាំងអស់គ្នា!",
        "cdrama": "សូមស្វាគមន៍មកកាន់ការសម្រាយរឿងភាគចិនដ៏រំជួលចិត្តនេះ!",
        "suspense": "អ្វីដែលកើតឡើងនៅក្នុងវគ្គនេះ ពិតជាគួរឱ្យរន្ធត់មិននឹកស្មានដល់!",
        "comedy": "ហាហា! មកមើលរឿងកំប្លែងដ៏គួរឱ្យចង់សើចនេះទាំងអស់គ្នា!",
    }

    hook_text = (recap.custom_hook or "").strip() or default_hooks.get(recap.style, default_hooks["classic"])
    outro_text = (recap.custom_outro or "").strip()

    if translated and recap.include_hook and hook_text:
        if translated[0].start >= 2.2:
            translated.insert(
                0,
                Cue(
                    id=uuid.uuid4().hex[:10],
                    start=0.0,
                    end=round(min(translated[0].start - 0.1, 3.2), 3),
                    zh="[Opening Hook]",
                    km=hook_text,
                    gender="female" if narrator_gender == "female" else "male",
                ),
            )
        else:
            translated[0] = translated[0].model_copy(update={"km": f"{hook_text} {translated[0].km}"})

    if translated and recap.include_outro and outro_text:
        last_end = translated[-1].end
        if duration > last_end + 2.0:
            translated.append(
                Cue(
                    id=uuid.uuid4().hex[:10],
                    start=round(last_end + 0.15, 3),
                    end=round(min(duration, last_end + 3.2), 3),
                    zh="[Outro CTA]",
                    km=outro_text,
                    gender="female" if narrator_gender == "female" else "male",
                )
            )
        else:
            translated[-1] = translated[-1].model_copy(update={"km": f"{translated[-1].km} {outro_text}"})

    full_script = "\n\n".join(c.km for c in translated if c.km.strip())
    recap_title = f"សម្រាយរឿង៖ {title}" if title else "សម្រាយរឿងចិនដ៏ជក់ចិត្ត"
    caption = (
        f"🎬 {recap_title}\n"
        f"{hook_text}\n"
        + (f"{outro_text}" if outro_text else "សូមរីករាយទស្សនា!")
    )
    hashtags = ["#សម្រាយរឿង", "#សម្រាយរឿងចិន", "#រឿងភាគចិន", "#KhmerRecap", "#MovieRecap"]

    summary = RecapSummary(
        title_km=recap_title,
        hook_km=hook_text,
        social_caption=caption,
        hashtags=hashtags,
        full_script=full_script,
    )

    if on_progress:
        on_progress(1.0, f"រៀបចំសម្រាយរឿងរួចរាល់៖ {len(translated)} វគ្គ!")
    return translated, summary
