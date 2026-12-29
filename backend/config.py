from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent
WORKSPACE_DIR = BASE_DIR / "workspace"
PROJECTS_DIR = WORKSPACE_DIR / "projects"
PROJECTS_DIR.mkdir(parents=True, exist_ok=True)

# Curated Khmer Voice Library:
# - engine="edge": 100% Free Microsoft Neural Khmer voices with studio-tuned vocal personas & FFmpeg mastering
# - engine="gemini": Expressive Gemini 3.8 Flash TTS studio voices (native Khmer support + real acting emotion)
KHMER_VOICES = [
    # ==================== FREE STUDIO MALE VOICES ====================
    {
        "id": "piseth_natural",
        "engine": "edge",
        "base_voice": "km-KH-PisethNeural",
        "gender": "male",
        "rate_offset": 0,
        "pitch_offset": 0,
        "af_filter": "highpass=f=85,equalizer=f=220:t=q:w=1.2:g=1.8,equalizer=f=3200:t=q:w=1.4:g=1.5",
        "name_km": "ពិសិដ្ឋ — ធម្មជាតិ ច្បាស់ល្អ",
        "name_en": "Piseth — Natural Clear",
        "tag_km": "ប្រុស • ធម្មជាតិ",
        "tag_en": "Male • Natural",
        "sample_text": "សួស្តី! នេះជាសំឡេងបុរសធម្មជាតិ ច្បាស់ល្អ និងស្រទន់ងាយស្តាប់។",
    },
    {
        "id": "piseth_cinema",
        "engine": "edge",
        "base_voice": "km-KH-PisethNeural",
        "gender": "male",
        "rate_offset": -4,
        "pitch_offset": -4,
        "af_filter": "highpass=f=75,equalizer=f=160:t=q:w=1.1:g=3.2,equalizer=f=2800:t=q:w=1.3:g=1.6,acompressor=threshold=-18dB:ratio=2.5:attack=10:release=120",
        "name_km": "វិបុល — តួឯកភាពយន្ត / រឿងភាគ",
        "name_en": "Vibol — Cinema Drama Hero",
        "tag_km": "ប្រុស • ធ្ងន់កក់ក្តៅ",
        "tag_en": "Male • Warm Cinema",
        "sample_text": "ទោះបីផ្លូវខាងមុខលំបាកយ៉ាងណា ក៏ខ្ញុំមិនព្រមបោះបង់អ្នកចោលឡើយ។",
    },
    {
        "id": "piseth_youth",
        "engine": "edge",
        "base_voice": "km-KH-PisethNeural",
        "gender": "male",
        "rate_offset": 6,
        "pitch_offset": 4,
        "af_filter": "highpass=f=95,equalizer=f=260:t=q:w=1.2:g=1.2,equalizer=f=4200:t=q:w=1.4:g=2.2",
        "name_km": "វីរៈ — យុវវ័យ ស្វាហាប់រស់រវើក",
        "name_en": "Vireak — Youthful & Lively",
        "tag_km": "ប្រុស • ក្មេងស្វាហាប់",
        "tag_en": "Male • Energetic",
        "sample_text": "អូហូ! ពិតជាអស្ចារ្យមែនទែន តោះយើងទៅមើលទាំងអស់គ្នាឥឡូវនេះ!",
    },
    {
        "id": "piseth_narrator",
        "engine": "edge",
        "base_voice": "km-KH-PisethNeural",
        "gender": "male",
        "rate_offset": -8,
        "pitch_offset": -7,
        "af_filter": "highpass=f=70,equalizer=f=140:t=q:w=1.0:g=4.0,equalizer=f=2400:t=q:w=1.3:g=1.2,acompressor=threshold=-20dB:ratio=3:attack=12:release=150",
        "name_km": "សុវណ្ណ — អ្នកនិទានរឿង / សង្ខេបកុន",
        "name_en": "Sovann — Deep Story Narrator",
        "tag_km": "ប្រុស • សំឡេងជ្រៅ",
        "tag_en": "Male • Deep Narrator",
        "sample_text": "រឿងរ៉ាវទាំងអស់បានចាប់ផ្តើមឡើង នៅក្នុងរាត្រីដ៏ស្ងប់ស្ងាត់មួយ។",
    },
    # ==================== FREE STUDIO FEMALE VOICES ====================
    {
        "id": "sreymom_natural",
        "engine": "edge",
        "base_voice": "km-KH-SreymomNeural",
        "gender": "female",
        "rate_offset": 0,
        "pitch_offset": 0,
        "af_filter": "highpass=f=100,equalizer=f=260:t=q:w=1.2:g=1.6,equalizer=f=3600:t=q:w=1.4:g=1.5",
        "name_km": "ស្រីមុំ — ធម្មជាតិ ផ្អែមច្បាស់",
        "name_en": "Sreymom — Natural Sweet",
        "tag_km": "ស្រី • ធម្មជាតិ",
        "tag_en": "Female • Natural",
        "sample_text": "សួស្តី! នេះជាសំឡេងនារីធម្មជាតិ ផ្អែមល្ហែម និងច្បាស់ល្អណាស់។",
    },
    {
        "id": "sreymom_sweet",
        "engine": "edge",
        "base_voice": "km-KH-SreymomNeural",
        "gender": "female",
        "rate_offset": -5,
        "pitch_offset": 3,
        "af_filter": "highpass=f=110,equalizer=f=300:t=q:w=1.2:g=2.2,equalizer=f=5000:t=q:w=1.5:g=1.8,acompressor=threshold=-18dB:ratio=2.2:attack=10:release=120",
        "name_km": "ចន្ទ្រា — ផ្អែមស្រទន់ តួឯកស្រីរឿងភាគ",
        "name_en": "Chandra — Soft Romantic Drama",
        "tag_km": "ស្រី • ផ្អែមស្រទន់",
        "tag_en": "Female • Gentle Sweet",
        "sample_text": "បងកុំបារម្ភអី ខ្ញុំនឹងនៅក្បែរបងជារៀងរហូត មិនទៅណាទេ។",
    },
    {
        "id": "sreymom_lively",
        "engine": "edge",
        "base_voice": "km-KH-SreymomNeural",
        "gender": "female",
        "rate_offset": 8,
        "pitch_offset": 6,
        "af_filter": "highpass=f=120,equalizer=f=340:t=q:w=1.2:g=1.4,equalizer=f=4500:t=q:w=1.4:g=2.4",
        "name_km": "ម៉ាលីស — ស្រស់ស្រាយ រស់រវើក (TikTok)",
        "name_en": "Malis — Bright & Energetic",
        "tag_km": "ស្រី • រស់រវើក",
        "tag_en": "Female • Bright",
        "sample_text": "សួស្តីអ្នកទាំងអស់គ្នា! ថ្ងៃនេះខ្ញុំនឹងនាំទៅមើលរឿងដ៏គួរឱ្យចាប់អារម្មណ៍មួយ!",
    },
    {
        "id": "sreymom_mature",
        "engine": "edge",
        "base_voice": "km-KH-SreymomNeural",
        "gender": "female",
        "rate_offset": -4,
        "pitch_offset": -5,
        "af_filter": "highpass=f=90,equalizer=f=210:t=q:w=1.1:g=2.8,equalizer=f=3000:t=q:w=1.3:g=1.4,acompressor=threshold=-18dB:ratio=2.5:attack=10:release=120",
        "name_km": "បុប្ផា — សុភាព កក់ក្តៅចាស់ទុំ",
        "name_en": "Bopha — Warm & Poised",
        "tag_km": "ស្រី • កក់ក្តៅថ្លៃថ្នូរ",
        "tag_en": "Female • Warm Mature",
        "sample_text": "សូមស្វាគមន៍មកកាន់កម្មវិធីរបស់យើង ថ្ងៃនេះមានរឿងពិសេសចែកជូន។",
    },
    # ==================== GEMINI 3.8 EXPRESSIVE AI FEMALE VOICES ====================
    {
        "id": "gemini_sulafat",
        "engine": "gemini",
        "base_voice": "Sulafat",
        "gender": "female",
        "style_hint": "warm, melodic, and natural native Khmer female voice",
        "name_km": "Sulafat (AI) — កក់ក្តៅ ផ្អែមពិរោះខ្លាំង",
        "name_en": "Sulafat (AI) — Warm & Melodic",
        "tag_km": "ស្រី • Gemini AI",
        "tag_en": "Female • Gemini AI",
        "sample_text": "សួស្តី! នេះជាសំឡេង AI ខ្មែរដ៏កក់ក្តៅ និងផ្អែមពិរោះដូចមនុស្សពិត។",
    },
    {
        "id": "gemini_aoede",
        "engine": "gemini",
        "base_voice": "Aoede",
        "gender": "female",
        "style_hint": "breezy, smooth, expressive native Khmer female actress voice",
        "name_km": "Aoede (AI) — ស្រទន់ រលូនធម្មជាតិ",
        "name_en": "Aoede (AI) — Breezy & Natural",
        "tag_km": "ស្រី • Gemini AI",
        "tag_en": "Female • Gemini AI",
        "sample_text": "មេឃថ្ងៃនេះស្រស់ស្អាតណាស់ តោះយើងដើរលេងជាមួយគ្នាទៅ។",
    },
    {
        "id": "gemini_leda",
        "engine": "gemini",
        "base_voice": "Leda",
        "gender": "female",
        "style_hint": "youthful, sweet, bright native Khmer young woman voice",
        "name_km": "Leda (AI) — យុវវ័យ ផ្អែមស្រស់ស្រាយ",
        "name_en": "Leda (AI) — Youthful & Sweet",
        "tag_km": "ស្រី • Gemini AI",
        "tag_en": "Female • Gemini AI",
        "sample_text": "ពិតមែនឬ? ខ្ញុំសប្បាយចិត្តខ្លាំងណាស់ដែលបានជួបអ្នកនៅទីនេះ!",
    },
    {
        "id": "gemini_vindemiatrix",
        "engine": "gemini",
        "base_voice": "Vindemiatrix",
        "gender": "female",
        "style_hint": "gentle, tender, calm native Khmer female drama voice",
        "name_km": "Vindemiatrix (AI) — សុភាព ផ្អែមល្ហែម",
        "name_en": "Vindemiatrix (AI) — Gentle & Tender",
        "tag_km": "ស្រី • Gemini AI",
        "tag_en": "Female • Gemini AI",
        "sample_text": "កុំភ័យអីណា អ្វីៗគ្រប់យ៉ាងនឹងល្អប្រសើរឡើងវិញឆាប់ៗនេះ។",
    },
    {
        "id": "gemini_zephyr",
        "engine": "gemini",
        "base_voice": "Zephyr",
        "gender": "female",
        "style_hint": "bright, engaging, lively native Khmer female host voice",
        "name_km": "Zephyr (AI) — ភ្លឺថ្លា រស់រវើកទាក់ទាញ",
        "name_en": "Zephyr (AI) — Bright & Engaging",
        "tag_km": "ស្រី • Gemini AI",
        "tag_en": "Female • Gemini AI",
        "sample_text": "កុំភ្លេចតាមដានវគ្គបន្ទាប់ណា ធានាថាជក់ចិត្តមិនខាន!",
    },
    # ==================== GEMINI 3.8 EXPRESSIVE AI MALE VOICES ====================
    {
        "id": "gemini_algieba",
        "engine": "gemini",
        "base_voice": "Algieba",
        "gender": "male",
        "style_hint": "smooth, charismatic, studio-quality native Khmer male actor voice",
        "name_km": "Algieba (AI) — រលូន ពិរោះកម្រិតស្ទូឌីយោ",
        "name_en": "Algieba (AI) — Smooth Cinema Lead",
        "tag_km": "ប្រុស • Gemini AI",
        "tag_en": "Male • Gemini AI",
        "sample_text": "សួស្តី! នេះជាសំឡេងបុរស AI កម្រិតស្ទូឌីយោ ដែលរលូន និងពិរោះស្តាប់។",
    },
    {
        "id": "gemini_charon",
        "engine": "gemini",
        "base_voice": "Charon",
        "gender": "male",
        "style_hint": "deep, calm, authoritative native Khmer male narrator voice",
        "name_km": "Charon (AI) — ជ្រៅ ស្ងប់ អ្នកនិទានរឿង",
        "name_en": "Charon (AI) — Deep Narrator",
        "tag_km": "ប្រុស • Gemini AI",
        "tag_en": "Male • Gemini AI",
        "sample_text": "នៅពីក្រោយភាពស្ងប់ស្ងាត់នេះ មានអាថ៌កំបាំងដ៏ធំមួយកំពុងលាក់ទុក។",
    },
    {
        "id": "gemini_puck",
        "engine": "gemini",
        "base_voice": "Puck",
        "gender": "male",
        "style_hint": "upbeat, energetic, friendly native Khmer young male voice",
        "name_km": "Puck (AI) — ស្វាហាប់ រស់រវើក",
        "name_en": "Puck (AI) — Upbeat & Energetic",
        "tag_km": "ប្រុស • Gemini AI",
        "tag_en": "Male • Gemini AI",
        "sample_text": "ឡូយមែនទែន! មិននឹកស្មានថារឿងនេះទៅជាបែបនេះសោះ!",
    },
    {
        "id": "gemini_orus",
        "engine": "gemini",
        "base_voice": "Orus",
        "gender": "male",
        "style_hint": "firm, heroic, emotional native Khmer male drama lead voice",
        "name_km": "Orus (AI) — ម៉ឺងម៉ាត់ តួឯកប្រុស",
        "name_en": "Orus (AI) — Firm & Heroic",
        "tag_km": "ប្រុស • Gemini AI",
        "tag_en": "Male • Gemini AI",
        "sample_text": "ដរាបណាខ្ញុំនៅមានដង្ហើម ខ្ញុំនឹងការពារគ្រួសារនេះឱ្យបាន!",
    },
    {
        "id": "gemini_achird",
        "engine": "gemini",
        "base_voice": "Achird",
        "gender": "male",
        "style_hint": "friendly, warm, conversational native Khmer male voice",
        "name_km": "Achird (AI) — រួសរាយ ធម្មជាតិកក់ក្តៅ",
        "name_en": "Achird (AI) — Friendly & Warm",
        "tag_km": "ប្រុស • Gemini AI",
        "tag_en": "Male • Gemini AI",
        "sample_text": "សុខសប្បាយជាទេមិត្តភក្តិ? ថ្ងៃនេះមានរឿងល្អចង់ប្រាប់។",
    },
]

VOICE_BY_ID = {v["id"]: v for v in KHMER_VOICES}

# Backward-compatible aliases for legacy voice IDs
LEGACY_VOICE_ALIASES = {
    "km-KH-PisethNeural": "piseth_natural",
    "km-KH-SreymomNeural": "sreymom_natural",
}

KHMER_FONTS = {
    "battambang": {
        "id": "battambang",
        "ffmpeg_name": "Khmer OS Battambang",
        "label_km": "បាត់ដំបង (Khmer OS Battambang)",
        "label_en": "Khmer OS Battambang",
        "css": "'Battambang', 'Khmer OS Battambang', sans-serif",
    },
    "siemreap": {
        "id": "siemreap",
        "ffmpeg_name": "Khmer OS Siemreap",
        "label_km": "សៀមរាប (Khmer OS Siemreap)",
        "label_en": "Khmer OS Siemreap",
        "css": "'Kantumruy Pro', 'Khmer OS Siemreap', sans-serif",
    },
    "content": {
        "id": "content",
        "ffmpeg_name": "Khmer OS Content",
        "label_km": "ខន់ថេន (Khmer OS Content)",
        "label_en": "Khmer OS Content",
        "css": "'Noto Sans Khmer', 'Khmer OS Content', sans-serif",
    },
    "ui": {
        "id": "ui",
        "ffmpeg_name": "Khmer UI",
        "label_km": "Khmer UI (ច្បាស់ទំនើប)",
        "label_en": "Khmer UI",
        "css": "'Kantumruy Pro', 'Khmer UI', sans-serif",
    },
    "muol": {
        "id": "muol",
        "ffmpeg_name": "Khmer OS Muol Light",
        "label_km": "មូលស្តើង (រឿងភាគបុរាណ)",
        "label_en": "Khmer OS Muol Light",
        "css": "'Moul', 'Khmer OS Muol Light', serif",
    },
}

GEMINI_MODELS = [
    {
        "id": "gemini-helium",
        "label": "Gemini Helium (Recommended — Fast & Natural)",
        "badge": "Balanced",
    },
    {
        "id": "gemini-4-neon",
        "label": "Gemini 4 Neon (Ultra Drama & Context Quality)",
        "badge": "Pro",
    },
    {
        "id": "gemini-3.5-flash-lite",
        "label": "Gemini 3.5 Flash-Lite (Fastest / Low Cost)",
        "badge": "Lite",
    },
]

GEMINI_TTS_MODELS = [
    {
        "id": "gemini-3.8-flash-tts",
        "label": "Gemini 3.8 Flash TTS (ពិរោះបំផុត / Most Expressive)",
    },
    {
        "id": "gemini-3.8-flash-lite-tts",
        "label": "Gemini 3.8 Flash-Lite TTS (លឿន & សន្សំសំចៃ / Fast)",
    },
]

WHISPER_MODELS = [
    {"id": "tiny", "label": "Tiny (លឿនបំផុត / Fastest)"},
    {"id": "base", "label": "Base (លឿន / Fast)"},
    {"id": "small", "label": "Small (ណែនាំ / Recommended)"},
    {"id": "medium", "label": "Medium (ច្បាស់ខ្ពស់ / High Accuracy)"},
    {"id": "large-v3", "label": "Large v3 (កំពូល / Best Accuracy)"},
]

TRANSLATION_STYLES = [
    {
        "id": "natural",
        "label_km": "ធម្មជាតិ ងាយស្តាប់",
        "label_en": "Natural Conversational",
        "prompt": "Translate into smooth, natural everyday spoken Khmer that sounds like a native Cambodian speaker. Avoid stiff word-for-word literal translation.",
    },
    {
        "id": "drama",
        "label_km": "ភាពយន្ត និងរឿងភាគចិន",
        "label_en": "C-Drama & Movie",
        "prompt": "Translate into expressive, cinematic Khmer suitable for Chinese movies, wuxia/xianxia, and C-dramas. Adapt Chinese idioms (成语), honorifics, and emotional tone naturally into Khmer.",
    },
    {
        "id": "viral",
        "label_km": "ខ្លីៗ ទាក់ទាញ (TikTok / Reels)",
        "label_en": "Short-form & Punchy",
        "prompt": "Translate into crisp, concise, engaging spoken Khmer ideal for short-form videos, Douyin/TikTok recaps, and fast-paced narration.",
    },
    {
        "id": "formal",
        "label_km": "ផ្លូវការ និងព័ត៌មាន",
        "label_en": "Formal & Documentary",
        "prompt": "Translate into polite, accurate, formal Khmer suitable for documentaries, tutorials, news, and educational videos.",
    },
]

RECAP_STYLES = [
    {
        "id": "classic",
        "icon": "film",
        "label_km": "សម្រាយកុនទូទៅ (ជក់ចិត្ត)",
        "label_en": "Classic Movie Recap",
        "desc_km": "ស្ទាត់ជំនាញ រលូន ដូច Channel សម្រាយរឿងល្បីៗ",
        "desc_en": "Smooth, engaging storytelling like top recap channels",
        "prompt": (
            "Write in the iconic Cambodian movie-recap storytelling voice (ស្ទាយសម្រាយរឿងល្បីៗលើ Facebook/YouTube). "
            "Use vivid third-person Khmer narration ('តួឯកប្រុសរបស់យើង', 'តួឯកស្រី', 'ភ្លាមៗនោះ', 'មិននឹកស្មានថា...'). "
            "Explain character motives, plot twists, and emotions clearly and smoothly."
        ),
    },
    {
        "id": "tiktok",
        "icon": "flame",
        "label_km": "TikTok / Reels (លឿនទាក់ទាញ)",
        "label_en": "Viral Short-Form Hook",
        "desc_km": "បើកឆាកខ្លាំង ឃ្លាខ្លីៗ ទាក់ទាញភ្លាមៗ",
        "desc_en": "Punchy hook in first 3s, fast-paced viral narration",
        "prompt": (
            "Write an ultra-engaging, fast-paced Khmer movie recap tailored for TikTok, Reels, and YouTube Shorts. "
            "Start immediately with an irresistible curiosity hook in the first 3 seconds! Keep every sentence punchy, energetic, and easy to follow."
        ),
    },
    {
        "id": "cdrama",
        "icon": "swords",
        "label_km": "រឿងភាគចិន / គុននិយម",
        "label_en": "C-Drama & Wuxia",
        "desc_km": "ភាសាស៊ីជម្រៅ រំជួលចិត្ត សមនឹងរឿងបុរាណ-ក្បាច់គុន",
        "desc_en": "Emotional, poetic narration for C-dramas & martial arts",
        "prompt": (
            "Write an evocative, dramatic Khmer narration tailored for Chinese historical dramas, wuxia, xianxia, and romance series. "
            "Capture emotional tension, honor, betrayal, and epic martial-arts moments using rich, flowing Khmer."
        ),
    },
    {
        "id": "suspense",
        "icon": "ghost",
        "label_km": "រន្ធត់ / អាថ៌កំបាំង",
        "label_en": "Suspense & Thriller",
        "desc_km": "បង្កើនភាពភ្ញាក់ផ្អើល ធ្វើឱ្យចង់ដឹងវគ្គបន្ត",
        "desc_en": "Tense, mysterious storytelling that builds suspense",
        "prompt": (
            "Write a gripping, suspenseful Khmer movie recap for mystery, horror, or thriller scenes. "
            "Build tension step by step ('ប៉ុន្តែអ្វីដែលគួរឱ្យរន្ធត់នោះគឺ...', 'នៅពីក្រោយទ្វារនោះ...') and keep viewers hooked until the twist."
        ),
    },
    {
        "id": "comedy",
        "icon": "smile",
        "label_km": "កំប្លែង / លេងសើចសប្បាយ",
        "label_en": "Funny & Witty Recap",
        "desc_km": "និយាយលេងសប្បាយ ឌឺដងគួរឱ្យចង់សើច",
        "desc_en": "Playful, humorous Khmer commentary & witty reactions",
        "prompt": (
            "Write a fun, witty, light-hearted Khmer movie recap with playful commentary and humorous reactions "
            "that make Cambodian viewers smile and laugh while clearly following the plot."
        ),
    },
]

