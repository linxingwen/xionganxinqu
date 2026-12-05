"""pilot_007_cinema 零杂音电影级声景混音脚本（11 幕精准音效同步 + 人声高通与自动 Ducking）。"""

import json
import subprocess
import tempfile
from pathlib import Path

import numpy as np
import soundfile as sf
from scipy.signal import butter, filtfilt

BASE = Path(__file__).resolve().parent
VO_WAV = BASE / "vo.wav"
TIMELINE_PATH = BASE / "timeline.json"
OUT_WAV = BASE / "mixed_audio.wav"


def lowpass_zero_phase(x: np.ndarray, sr: int, cutoff: float) -> np.ndarray:
    b, a = butter(3, min(0.95, cutoff / (sr * 0.5)), btype="low")
    return filtfilt(b, a, x).astype(np.float32)


def highpass_zero_phase(x: np.ndarray, sr: int, cutoff: float) -> np.ndarray:
    b, a = butter(2, max(0.001, cutoff / (sr * 0.5)), btype="high")
    return filtfilt(b, a, x).astype(np.float32)


def add_smooth_sweep(buf: np.ndarray, sr: int, t0: float, dur: float = 0.52, amp: float = 0.080) -> None:
    s = int(t0 * sr)
    n = int(dur * sr)
    if s < 0 or s >= len(buf):
        return
    n = min(n, len(buf) - s)
    t = np.linspace(0.0, 1.0, n, endpoint=False)
    env = 0.5 * (1.0 - np.cos(2.0 * np.pi * t))
    freq = 95.0 + 170.0 * np.sin(np.pi * t)
    phase = 2.0 * np.pi * np.cumsum(freq) / sr
    wave = 0.72 * np.sin(phase) + 0.28 * np.sin(2.0 * phase)
    buf[s : s + n] += (amp * env * wave).astype(np.float32)


def add_drop(buf: np.ndarray, sr: int, t0: float, dur: float = 0.72, amp: float = 0.12) -> None:
    s = int(t0 * sr)
    n = int(dur * sr)
    if s < 0 or s >= len(buf):
        return
    n = min(n, len(buf) - s)
    t = np.arange(n) / sr
    freq = 86.0 * np.exp(-t / 0.28) + 34.0
    phase = 2.0 * np.pi * np.cumsum(freq) / sr
    attack = 0.5 * (1.0 - np.cos(np.pi * np.minimum(1.0, t / 0.025)))
    tail = np.minimum(1.0, (dur - t) / 0.06)
    env = attack * np.exp(-t / 0.32) * tail
    buf[s : s + n] += (amp * env * np.sin(phase)).astype(np.float32)


def add_sonar_ping(buf: np.ndarray, sr: int, t0: float, freq: float, amp: float = 0.065) -> None:
    s = int(t0 * sr)
    dur = 0.38
    n = min(int(dur * sr), len(buf) - s)
    if s < 0 or n <= 0:
        return
    t = np.arange(n) / sr
    attack = 0.5 * (1.0 - np.cos(np.pi * np.minimum(1.0, t / 0.015)))
    tail = np.minimum(1.0, (dur - t) / 0.05)
    env = attack * np.exp(-t / 0.12) * tail
    tone = 0.76 * np.sin(2.0 * np.pi * freq * t) + 0.24 * np.sin(2.0 * np.pi * (freq * 1.5) * t)
    buf[s : s + n] += (amp * env * tone).astype(np.float32)


def shift_zeros(x: np.ndarray, samples: int) -> np.ndarray:
    out = np.zeros_like(x)
    if 0 < samples < len(x):
        out[samples:] = x[:-samples]
    else:
        out[:] = x
    return out


def main() -> None:
    tl = json.loads(TIMELINE_PATH.read_text(encoding="utf-8"))
    sents = tl["sentences"]
    dur = float(tl["duration"])
    total_sec = dur + 2.0

    with tempfile.NamedTemporaryFile(suffix=".wav", delete=False) as tf:
        tmp_vo = Path(tf.name)
    try:
        subprocess.run(
            ["ffmpeg", "-y", "-i", str(VO_WAV), "-ar", "48000", "-ac", "1", str(tmp_vo)],
            check=True,
            capture_output=True,
        )
        vo, sr = sf.read(str(tmp_vo), dtype="float32")
    finally:
        tmp_vo.unlink(missing_ok=True)

    vo = highpass_zero_phase(vo, sr, 75.0)
    total_n = int(np.ceil(total_sec * sr))
    vo_padded = np.zeros(total_n, dtype=np.float32)
    vo_padded[: min(len(vo), total_n)] = vo[: min(len(vo), total_n)]

    t = np.arange(total_n, dtype=np.float32) / sr

    # 1. C minor 纯净深邃氛围 Pad
    pad = (
        0.44 * np.sin(2 * np.pi * 65.41 * t)
        + 0.28 * np.sin(2 * np.pi * 98.00 * t)
        + 0.18 * np.sin(2 * np.pi * 155.56 * t) * (0.55 + 0.45 * np.sin(2 * np.pi * 0.12 * t))
        + 0.10 * np.sin(2 * np.pi * 233.08 * t) * (0.55 + 0.45 * np.cos(2 * np.pi * 0.08 * t))
    )
    pad = lowpass_zero_phase(pad.astype(np.float32), sr, 350.0)
    fade_in = 0.5 * (1.0 - np.cos(np.pi * np.minimum(1.0, t / 1.2)))
    fade_out = 0.5 * (1.0 - np.cos(np.pi * np.minimum(1.0, np.maximum(0.0, (total_sec - t) / 1.8))))
    pad *= fade_in * fade_out

    # 2. 104 BPM 平滑低频脉动（sin^2 严格连续归零，绝对零爆音）
    beat_period = 60.0 / 104.0
    phase_beat = (t % beat_period) / beat_period
    pulse_env = (np.sin(np.pi * phase_beat) ** 2.4) * np.exp(-phase_beat / 0.45)
    pulse_gate = np.clip((t - 2.0) / 1.5, 0.0, 1.0) * np.clip((total_sec - 2.4 - t) / 1.8, 0.0, 1.0)
    sub_pulse = 0.14 * np.sin(2 * np.pi * 55.0 * t) * pulse_env * pulse_gate

    music = (0.105 * pad + sub_pulse).astype(np.float32)

    # 3. 平滑人声闪避
    win = int(0.24 * sr)
    vo_env = np.convolve(np.abs(vo_padded), np.ones(win, dtype=np.float32) / win, mode="same")
    speech_active = np.clip((vo_env - 0.010) / 0.035, 0.0, 1.0)
    music *= 1.0 - 0.58 * speech_active

    # 4. 11 幕精准纯正弦提示音
    sfx = np.zeros(total_n, dtype=np.float32)
    add_smooth_sweep(sfx, sr, 0.12, dur=0.52, amp=0.080)
    if len(sents) > 1:
        add_drop(sfx, sr, float(sents[1]["a"]), dur=0.70, amp=0.12)
        add_sonar_ping(sfx, sr, float(sents[1]["a"]) + 1.2, 783.99, amp=0.055)
        add_sonar_ping(sfx, sr, float(sents[1]["a"]) + 4.4, 392.00, amp=0.058)
    if len(sents) > 2:
        add_smooth_sweep(sfx, sr, float(sents[2]["a"]) - 0.06, dur=0.50, amp=0.078)
    if len(sents) > 3:
        s3a = float(sents[3]["a"])
        add_drop(sfx, sr, s3a, dur=0.65, amp=0.11)
        add_sonar_ping(sfx, sr, s3a + 1.0, 523.25, amp=0.050)
        add_sonar_ping(sfx, sr, s3a + 2.0, 587.33, amp=0.055)
        add_sonar_ping(sfx, sr, s3a + 3.0, 783.99, amp=0.065)
    if len(sents) > 4:
        add_smooth_sweep(sfx, sr, float(sents[4]["a"]) - 0.08, dur=0.52, amp=0.080)
        add_sonar_ping(sfx, sr, float(sents[4]["a"]) + 0.35, 659.25, amp=0.065)
    if len(sents) > 5:
        add_sonar_ping(sfx, sr, float(sents[5]["a"]) + 0.25, 587.33, amp=0.052)
        add_sonar_ping(sfx, sr, float(sents[5]["a"]) + 3.20, 880.00, amp=0.058)
    if len(sents) > 6:
        add_smooth_sweep(sfx, sr, float(sents[6]["a"]) - 0.08, dur=0.52, amp=0.080)
        add_sonar_ping(sfx, sr, float(sents[6]["a"]) + 0.35, 783.99, amp=0.068)
    if len(sents) > 7:
        s7a = float(sents[7]["a"])
        for k, f in enumerate([523.25, 587.33, 659.25, 783.99, 880.00]):
            add_sonar_ping(sfx, sr, s7a + 1.4 + k * 0.85, f, amp=0.042)
    if len(sents) > 8:
        add_smooth_sweep(sfx, sr, float(sents[8]["a"]) - 0.08, dur=0.52, amp=0.080)
        add_sonar_ping(sfx, sr, float(sents[8]["a"]) + 0.35, 523.25, amp=0.065)
    if len(sents) > 9:
        add_sonar_ping(sfx, sr, float(sents[9]["a"]) + 3.80, 987.77, amp=0.058)
    if len(sents) > 10:
        add_smooth_sweep(sfx, sr, float(sents[10]["a"]) - 0.08, dur=0.55, amp=0.080)
        add_sonar_ping(sfx, sr, dur - 0.20, 523.25, amp=0.058)
        add_sonar_ping(sfx, sr, dur - 0.05, 783.99, amp=0.068)

    bed = music + sfx
    left = np.clip(vo_padded * 0.94 + bed, -0.95, 0.95)
    right = np.clip(vo_padded * 0.94 + shift_zeros(bed, 420), -0.95, 0.95)
    tail_n = min(int(0.060 * sr), total_n)
    tail_env = np.linspace(1.0, 0.0, tail_n, dtype=np.float32)
    left[-tail_n:] *= tail_env
    right[-tail_n:] *= tail_env

    stereo = np.stack([left, right], axis=1)
    peak = float(np.max(np.abs(stereo)))
    if peak > 0.88:
        stereo *= 0.88 / peak

    sf.write(str(OUT_WAV), stereo, sr, subtype="PCM_16")
    print(f"Saved {OUT_WAV} ({total_sec:.2f}s, peak={float(np.max(np.abs(stereo))):.3f})")


if __name__ == "__main__":
    main()
