from __future__ import annotations

import wave
from pathlib import Path
from typing import Literal

import numpy as np

from models import Cue


def _read_mono_wav_16k(wav_path: Path) -> tuple[np.ndarray, int]:
    with wave.open(str(wav_path), "rb") as wf:
        sr = wf.getframerate()
        n_channels = wf.getnchannels()
        sampwidth = wf.getsampwidth()
        raw = wf.readframes(wf.getnframes())

    if sampwidth == 2:
        audio = np.frombuffer(raw, dtype=np.int16).astype(np.float32) / 32768.0
    elif sampwidth == 4:
        audio = np.frombuffer(raw, dtype=np.int32).astype(np.float32) / 2147483648.0
    else:
        audio = np.frombuffer(raw, dtype=np.uint8).astype(np.float32) / 128.0 - 1.0

    if n_channels > 1:
        audio = audio.reshape(-1, n_channels).mean(axis=1)
    return audio, sr


def _estimate_segment_f0_hz(segment: np.ndarray, sr: int) -> float | None:
    """Fast normalized autocorrelation pitch (F0) estimator for speech segments."""
    if len(segment) < int(sr * 0.12):
        return None

    # Remove DC offset
    segment = segment - float(np.mean(segment))
    rms_all = float(np.sqrt(np.mean(segment * segment)) + 1e-9)
    if rms_all < 0.008:
        return None

    frame_len = int(sr * 0.032)  # 32ms window
    hop = int(sr * 0.016)        # 16ms stride
    min_lag = max(1, int(sr / 340.0))  # 340 Hz upper pitch bound
    max_lag = min(frame_len - 2, int(sr / 75.0))  # 75 Hz lower pitch bound
    if max_lag <= min_lag + 2:
        return None

    window = np.hanning(frame_len).astype(np.float32)
    f0_estimates: list[float] = []

    for start in range(0, len(segment) - frame_len, hop):
        frame = segment[start : start + frame_len]
        energy = float(np.sqrt(np.mean(frame * frame)))
        # Skip quiet / unvoiced frames
        if energy < max(0.012, rms_all * 0.35):
            continue

        frame = (frame - float(np.mean(frame))) * window
        # Fast autocorrelation via FFT
        n_fft = 1 << (frame_len * 2 - 1).bit_length()
        spec = np.fft.rfft(frame, n=n_fft)
        acf = np.fft.irfft(spec * np.conj(spec), n=n_fft)[:frame_len]

        r0 = float(acf[0])
        if r0 <= 1e-9:
            continue

        region = acf[min_lag : max_lag + 1]
        peak_offset = int(np.argmax(region))
        peak_val = float(region[peak_offset]) / r0

        # Require clear periodicity (voiced speech, not background music/noise)
        if peak_val >= 0.42:
            lag = min_lag + peak_offset
            # Parabolic interpolation around peak for sub-sample precision
            if 0 < peak_offset < len(region) - 1:
                y0, y1, y2 = float(region[peak_offset - 1]), float(region[peak_offset]), float(region[peak_offset + 1])
                denom = y0 - 2.0 * y1 + y2
                if abs(denom) > 1e-9:
                    lag = lag + 0.5 * (y0 - y2) / denom
            if lag > 0:
                f0 = sr / float(lag)
                if 75.0 <= f0 <= 340.0:
                    f0_estimates.append(f0)

    if len(f0_estimates) < 2:
        return None

    # Use median to stay immune to octave jumps or brief laughter/noise
    return float(np.median(f0_estimates))


def detect_cues_gender(
    audio_wav: Path,
    cues: list[Cue],
    threshold_hz: float = 172.0,
) -> list[Cue]:
    """Classify each cue as male or female by vocal fundamental frequency (F0)."""
    if not cues or not audio_wav.exists():
        return cues

    try:
        audio, sr = _read_mono_wav_16k(audio_wav)
    except Exception:
        return cues

    total_samples = len(audio)
    if total_samples == 0:
        return cues

    # Compute raw F0 for all cues first so we can adapt cleanly if needed
    f0s: list[float | None] = []
    for cue in cues:
        s_idx = max(0, int(cue.start * sr))
        e_idx = min(total_samples, int(cue.end * sr))
        f0s.append(_estimate_segment_f0_hz(audio[s_idx:e_idx], sr))

    updated: list[Cue] = []
    last_gender: Literal["male", "female"] = "male"
    for cue, f0 in zip(cues, f0s):
        if f0 is not None:
            gender: Literal["male", "female"] = "female" if f0 >= threshold_hz else "male"
            last_gender = gender
        else:
            gender = last_gender
        updated.append(cue.model_copy(update={"gender": gender}))

    return updated
