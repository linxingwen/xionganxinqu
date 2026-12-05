"""pilot_008_cinema 零杂音电影级声景混音脚本（6 幕精准音效同步 + 0.35s 干脆收尾 + 人声高通与自动 Ducking）。"""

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


def add_smooth_sweep(buf: np.ndarray, sr: int, t0: float, dur: float = 0.45, amp: float = 0.080) -> None:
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


def add_drop(buf: np.ndarray, sr: int, t0: float, dur: float = 0.65, amp: float = 0.12) -> None:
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
    env = attack * np.exp(-t / 0.30) * tail
    buf[s : s + n] += (amp * env * np.sin(phase)).astype(np.float32)


def add_sonar_ping(buf: np.ndarray, sr: int, t0: float, freq: float, amp: float = 0.065) -> None:
    s = int(t0 * sr)
    dur = 0.35
    n = min(int(dur * sr), len(buf) - s)
    if s < 0 or n <= 0:
        return
    t = np.arange(n) / sr
    attack = 0.5 * (1.0 - np.cos(np.pi * np.minimum(1.0, t / 0.015)))
    tail = np.minimum(1.0, (dur - t) / 0.05)
    env = attack * np.exp(-t / 0.11) * tail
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
    total_sec = dur + 0.35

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

    # 1. C minor 纯净深邃氛围 Pad（第0秒即满能量引入，结尾干脆收束）
    pad = (
        0.44 * np.sin(2 * np.pi * 65.41 * t)
        + 0.28 * np.sin(2 * np.pi * 98.00 * t)
        + 0.18 * np.sin(2 * np.pi * 155.56 * t) * (0.55 + 0.45 * np.sin(2 * np.pi * 0.12 * t))
        + 0.10 * np.sin(2 * np.pi * 233.08 * t) * (0.55 + 0.45 * np.cos(2 * np.pi * 0.08 * t))
    )
    pad = lowpass_zero_phase(pad.astype(np.float32), sr, 350.0)
    fade_in = 0.5 * (1.0 - np.cos(np.pi * np.minimum(1.0, t / 0.25)))
    fade_out = 0.5 * (1.0 - np.cos(np.pi * np.minimum(1.0, np.maximum(0.0, (total_sec - t) / 0.55))))
    pad *= fade_in * fade_out

    # 2. 104 BPM 平滑低频脉动（sin^2 严格连续归零，绝对零爆音）
    beat_period = 60.0 / 104.0
    phase_beat = (t % beat_period) / beat_period
    pulse_env = (np.sin(np.pi * phase_beat) ** 2.4) * np.exp(-phase_beat / 0.45)
    pulse_gate = np.clip((t - 0.6) / 0.8, 0.0, 1.0) * np.clip((total_sec - 0.5 - t) / 0.8, 0.0, 1.0)
    sub_pulse = 0.14 * np.sin(2 * np.pi * 55.0 * t) * pulse_env * pulse_gate

    music = (0.105 * pad + sub_pulse).astype(np.float32)

    # 3. 平滑人声闪避
    win = int(0.24 * sr)
    vo_env = np.convolve(np.abs(vo_padded), np.ones(win, dtype=np.float32) / win, mode="same")
    speech_active = np.clip((vo_env - 0.010) / 0.035, 0.0, 1.0)
    music *= 1.0 - 0.58 * speech_active

    # 4. 6 幕精准纯正弦提示音
    sfx = np.zeros(total_n, dtype=np.float32)
    add_drop(sfx, sr, 0.04, dur=0.55, amp=0.115)  # 0秒直接落锤抓耳
    if len(sents) > 1:
        s1a = float(sents[1]["a"])
        add_smooth_sweep(sfx, sr, max(0.0, s1a - 0.08), dur=0.45, amp=0.080)
        add_sonar_ping(sfx, sr, s1a + 3.2, 659.25, amp=0.055)
    if len(sents) > 2:
        s2a = float(sents[2]["a"])
        add_smooth_sweep(sfx, sr, s2a - 0.08, dur=0.45, amp=0.080)
        add_sonar_ping(sfx, sr, s2a + 1.2, 523.25, amp=0.052)
        add_sonar_ping(sfx, sr, s2a + 2.0, 587.33, amp=0.055)
        add_sonar_ping(sfx, sr, s2a + 2.8, 783.99, amp=0.062)
    if len(sents) > 3:
        s3a = float(sents[3]["a"])
        add_smooth_sweep(sfx, sr, s3a - 0.08, dur=0.45, amp=0.078)
        add_sonar_ping(sfx, sr, s3a + 0.5, 783.99, amp=0.060)
    if len(sents) > 4:
        s4a = float(sents[4]["a"])
        add_smooth_sweep(sfx, sr, s4a - 0.08, dur=0.45, amp=0.080)
        add_sonar_ping(sfx, sr, s4a + 0.6, 523.25, amp=0.060)
        add_sonar_ping(sfx, sr, s4a + 3.5, 880.00, amp=0.055)
    if len(sents) > 5:
        s5a = float(sents[5]["a"])
        add_drop(sfx, sr, s5a, dur=0.60, amp=0.11)
        add_sonar_ping(sfx, sr, max(0.0, dur - 0.35), 783.99, amp=0.065)

    bed = music + sfx
    left = np.clip(vo_padded * 0.95 + bed, -0.95, 0.95)
    right = np.clip(vo_padded * 0.95 + shift_zeros(bed, 420), -0.95, 0.95)
    tail_n = min(int(0.050 * sr), total_n)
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
