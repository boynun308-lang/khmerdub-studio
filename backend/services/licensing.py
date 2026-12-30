from __future__ import annotations

import datetime as dt
import hashlib
import hmac
import json
import os
import secrets
from pathlib import Path
from typing import Any, Dict, List, Optional

from config import BASE_DIR, WORKSPACE_DIR

LICENSES_FILE = WORKSPACE_DIR / "licenses.json"
PAYMENT_CONFIG_FILE = WORKSPACE_DIR / "payment_config.json"
PAYMENT_QR_FILE = WORKSPACE_DIR / "aba_qr.png"
BUNDLED_QR_FILE = BASE_DIR / "static_assets" / "aba_qr.png"

LICENSE_SECRET = os.environ.get("LICENSE_SECRET", "khmerdub-studio-default-secret-2026")
ADMIN_PASSWORD = os.environ.get("ADMIN_PASSWORD", "khmerdub2026")
ENV_REVOKED = {
    k.strip().upper()
    for k in os.environ.get("REVOKED_KEYS", "").split(",")
    if k.strip()
}

DEFAULT_PAYMENT_CONFIG: Dict[str, Any] = {
    "telegram_url": os.environ.get("PAYMENT_TELEGRAM", "https://t.me/MeeYongDee"),
    "aba_name": os.environ.get("PAYMENT_ABA_NAME", "SOVANN DANUN"),
    "aba_number": os.environ.get("PAYMENT_ABA_NUMBER", ""),
    "note_km": "ស្កេន ABA KHQR ឬផ្ទេរប្រាក់ រួចផ្ញើវិក្កយបត្រមក Telegram ដើម្បីទទួលបានកូដ VIP ភ្លាមៗ!",
    "plans": [
        {"id": "7D", "name_km": "សាកល្បង VIP (7 ថ្ងៃ)", "name_en": "7-Day Pass", "days": 7, "price": "$3.99", "popular": False},
        {"id": "30D", "name_km": "ប្រចាំខែ PRO (30 ថ្ងៃ)", "name_en": "Monthly Pro", "days": 30, "price": "$9.99", "popular": True},
        {"id": "365D", "name_km": "ប្រចាំឆ្នាំ VIP (1 ឆ្នាំ)", "name_en": "Yearly VIP", "days": 365, "price": "$49.00", "popular": False},
        {"id": "LIFE", "name_km": "មួយជីវិត (Lifetime)", "name_en": "Lifetime VIP", "days": 36500, "price": "$75.00", "popular": False},
    ],
}


def _sign_payload(payload: str) -> str:
    digest = hmac.new(
        LICENSE_SECRET.encode("utf-8"),
        payload.encode("utf-8"),
        hashlib.sha256,
    ).hexdigest()
    return digest[:10].upper()


def _load_store() -> Dict[str, Any]:
    if LICENSES_FILE.exists():
        try:
            return json.loads(LICENSES_FILE.read_text(encoding="utf-8"))
        except Exception:
            pass
    return {"issued": [], "revoked": []}


def _save_store(store: Dict[str, Any]) -> None:
    WORKSPACE_DIR.mkdir(parents=True, exist_ok=True)
    LICENSES_FILE.write_text(
        json.dumps(store, ensure_ascii=False, indent=2), encoding="utf-8"
    )


def get_active_qr_path() -> Optional[Path]:
    if PAYMENT_QR_FILE.exists():
        return PAYMENT_QR_FILE
    if BUNDLED_QR_FILE.exists():
        return BUNDLED_QR_FILE
    return None


def get_payment_config() -> Dict[str, Any]:
    cfg = dict(DEFAULT_PAYMENT_CONFIG)
    if PAYMENT_CONFIG_FILE.exists():
        try:
            saved = json.loads(PAYMENT_CONFIG_FILE.read_text(encoding="utf-8"))
            cfg.update(saved)
        except Exception:
            pass
    cfg["has_qr"] = get_active_qr_path() is not None
    return cfg


def save_payment_config(updates: Dict[str, Any]) -> Dict[str, Any]:
    cfg = get_payment_config()
    for field in ("telegram_url", "aba_name", "aba_number", "note_km", "plans"):
        if field in updates and updates[field] is not None:
            cfg[field] = updates[field]
    cfg.pop("has_qr", None)
    WORKSPACE_DIR.mkdir(parents=True, exist_ok=True)
    PAYMENT_CONFIG_FILE.write_text(
        json.dumps(cfg, ensure_ascii=False, indent=2), encoding="utf-8"
    )
    return get_payment_config()


def verify_admin_password(password: Optional[str]) -> bool:
    if not password:
        return False
    return hmac.compare_digest(password.strip(), ADMIN_PASSWORD)


def generate_vip_key(plan: str = "30D", days: int = 30, note: str = "") -> Dict[str, Any]:
    """Generate a stateless HMAC-signed VIP key that survives restarts/redeploys."""
    plan_code = "".join(ch for ch in plan.upper() if ch.isalnum())[:6] or "PRO"
    today = dt.date.today()
    if plan_code == "LIFE" or days >= 36500:
        expiry_str = "99991231"
        plan_code = "LIFE"
    else:
        exp_date = today + dt.timedelta(days=max(1, int(days)))
        expiry_str = exp_date.strftime("%Y%m%d")

    nonce = secrets.token_hex(2).upper()
    body = f"KDUB-{plan_code}-{expiry_str}-{nonce}"
    sig = _sign_payload(body)
    key = f"{body}-{sig}"

    record = {
        "key": key,
        "plan": plan_code,
        "expiry": expiry_str,
        "note": note.strip(),
        "created_at": dt.datetime.utcnow().isoformat(timespec="seconds") + "Z",
        "revoked": False,
    }
    store = _load_store()
    store["issued"].insert(0, record)
    store["issued"] = store["issued"][:300]
    _save_store(store)
    return record


def revoke_vip_key(key: str) -> bool:
    norm = key.strip().upper()
    if not norm:
        return False
    store = _load_store()
    if norm not in store["revoked"]:
        store["revoked"].append(norm)
    for item in store["issued"]:
        if item.get("key") == norm:
            item["revoked"] = True
    _save_store(store)
    return True


def list_issued_keys() -> List[Dict[str, Any]]:
    store = _load_store()
    revoked = set(store.get("revoked", [])) | ENV_REVOKED
    out = []
    for item in store.get("issued", []):
        entry = dict(item)
        entry["revoked"] = entry.get("revoked", False) or (entry.get("key") in revoked)
        out.append(entry)
    return out


def verify_vip_key(raw_key: Optional[str]) -> Dict[str, Any]:
    """Validate an HMAC-signed VIP key and check expiry & revocation."""
    if not raw_key or not raw_key.strip():
        return {"valid": False, "reason": "Missing VIP key"}

    key = raw_key.strip().upper()

    # Check revocation list
    store = _load_store()
    revoked = set(store.get("revoked", [])) | ENV_REVOKED
    if key in revoked:
        return {"valid": False, "reason": "កូដ VIP នេះត្រូវបានបិទ (Revoked)"}

    parts = key.split("-")
    if len(parts) != 5 or parts[0] != "KDUB":
        return {"valid": False, "reason": "ទម្រង់កូដ VIP មិនត្រឹមត្រូវ (Invalid format)"}

    prefix, plan_code, expiry_str, nonce, provided_sig = parts
    expected_sig = _sign_payload(f"{prefix}-{plan_code}-{expiry_str}-{nonce}")
    if not hmac.compare_digest(provided_sig, expected_sig):
        return {"valid": False, "reason": "កូដ VIP មិនត្រឹមត្រូវ (Invalid key)"}

    if expiry_str == "99991231":
        return {
            "valid": True,
            "plan": plan_code,
            "expiry": "Lifetime",
            "days_left": 9999,
            "is_lifetime": True,
        }

    try:
        exp_date = dt.datetime.strptime(expiry_str, "%Y%m%d").date()
    except ValueError:
        return {"valid": False, "reason": "កាលបរិច្ឆេទផុតកំណត់មិនត្រឹមត្រូវ"}

    today = dt.date.today()
    days_left = (exp_date - today).days
    if days_left < 0:
        return {
            "valid": False,
            "reason": f"កូដ VIP ផុតកំណត់ហើយ ({exp_date.isoformat()}) — សូមបន្តសុពលភាព!",
        }

    return {
        "valid": True,
        "plan": plan_code,
        "expiry": exp_date.isoformat(),
        "days_left": days_left,
        "is_lifetime": False,
    }
