"""pilot_011_cinema 零杂音电影级声景混音脚本（6 幕聚光灯转场音效 + 0.35s 干脆收尾 + 75Hz 人声高通与自动 Ducking）。"""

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


def add_smooth_sweep(buf: np.ndarray, sr: int, t0: float, dur: float = 0.48, amp: float = 0.082) -> None:
    s = int(t0 * sr)
    n = int(dur * sr)
    if s < 0 or s >= len(buf):
        return
    n = min(n, len(buf) - s)
    t = np.linspace(0.0, 1.0, n, endpoint=False)
    env = 0.5 * (1.0 - np.cos(2.0 * np.pi * t))
    freq = 92.0 + 165.0 * np.sin(np.pi * t)
    phase = 2.0 * np.pi * np.cumsum(freq) / sr
    wave = 0.72 * np.sin(phase) + 0.28 * np.sin(2.0 * phase)
    buf[s : s + n] += (amp * env * wave).astype(np.float32)


def add_drop(buf: np.ndarray, sr: int, t0: float, dur: float = 0.62, amp: float = 0.125) -> None:
    s = int(t0 * sr)
    n = int(dur * sr)
    if s < 0 or s >= len(buf):
        return
    n = min(n, len(buf) - s)
    t = np.arange(n) / sr
    freq = 88.0 * np.exp(-t / 0.26) + 33.0
    phase = 2.0 * np.pi * np.cumsum(freq) / sr
    attack = 0.5 * (1.0 - np.cos(np.pi * np.minimum(1.0, t / 0.024)))
    tail = np.minimum(1.0, (dur - t) / 0.06)
    env = attack * np.exp(-t / 0.29) * tail
    buf[s : s + n] += (amp * env * np.sin(phase)).astype(np.float32)


def add_sonar_ping(buf: np.ndarray, sr: int, t0: float, freq: float, amp: float = 0.056) -> None:
    s = int(t0 * sr)
    dur = 0.36
    n = min(int(dur * sr), len(buf) - s)
    if s < 0 or n <= 0:
        return
    t = np.arange(n) / sr
    attack = 0.5 * (1.0 - np.cos(np.pi * np.minimum(1.0, t / 0.014)))
    tail = np.minimum(1.0, (dur - t) / 0.05)
    env = attack * np.exp(-t / 0.115) * tail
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

    # 暗房纪录片低频纯正弦和声铺底 (D minor / Fsus 暗调电影质感，绝无噪音)
    pad = (
        0.44 * np.sin(2 * np.pi * 61.74 * t)
        + 0.28 * np.sin(2 * np.pi * 92.50 * t)
        + 0.18 * np.sin(2 * np.pi * 146.83 * t) * (0.55 + 0.45 * np.sin(2 * np.pi * 0.11 * t))
        + 0.10 * np.sin(2 * np.pi * 220.00 * t) * (0.55 + 0.45 * np.cos(2 * np.pi * 0.08 * t))
    )
    pad = lowpass_zero_phase(pad.astype(np.float32), sr, 340.0)
    fade_in = 0.5 * (1.0 - np.cos(np.pi * np.minimum(1.0, t / 0.25)))
    fade_out = 0.5 * (1.0 - np.cos(np.pi * np.minimum(1.0, np.maximum(0.0, (total_sec - t) / 0.55))))
    pad *= fade_in * fade_out

    # 克制纪实脉冲 (92 BPM)
    beat_period = 60.0 / 92.0
    phase_beat = (t % beat_period) / beat_period
    pulse_env = (np.sin(np.pi * phase_beat) ** 2.5) * np.exp(-phase_beat / 0.44)
    pulse_gate = np.clip((t - 0.5) / 0.8, 0.0, 1.0) * np.clip((total_sec - 0.5 - t) / 0.8, 0.0, 1.0)
    sub_pulse = 0.125 * np.sin(2 * np.pi * 52.0 * t) * pulse_env * pulse_gate

    music = (0.10 * pad + sub_pulse).astype(np.float32)

    win = int(0.24 * sr)
    vo_env = np.convolve(np.abs(vo_padded), np.ones(win, dtype=np.float32) / win, mode="same")
    speech_active = np.clip((vo_env - 0.010) / 0.035, 0.0, 1.0)
    music *= 1.0 - 0.58 * speech_active

    sfx = np.zeros(total_n, dtype=np.float32)
    # Act 0: 0.0s 全景亮屏压降
    add_drop(sfx, sr, 0.04, dur=0.55, amp=0.115)
    # Act 1: 容城聚光切入
    if len(sents) > 1:
        s1a = float(sents[1]["a"])
        add_smooth_sweep(sfx, sr, max(0.0, s1a - 0.08), dur=0.45, amp=0.078)
        add_sonar_ping(sfx, sr, s1a + 2.8, 659.25, amp=0.052)
    # Act 2: 高能反转——跨界切入安新大王镇，强力 drop + 三央企坐标 ping
    if len(sents) > 2:
        s2a = float(sents[2]["a"])
        add_drop(sfx, sr, max(0.0, s2a - 0.06), dur=0.62, amp=0.125)
        add_sonar_ping(sfx, sr, s2a + 3.2, 880.00, amp=0.056)
        add_sonar_ping(sfx, sr, s2a + 6.2, 783.99, amp=0.054)
    # Act 3: 安新纵深（国贸/金融岛 + 白洋淀）
    if len(sents) > 3:
        s3a = float(sents[3]["a"])
        add_smooth_sweep(sfx, sr, s3a - 0.08, dur=0.46, amp=0.076)
        add_sonar_ping(sfx, sr, s3a + 2.6, 587.33, amp=0.052)
    # Act 4: 聚光东移雄县
    if len(sents) > 4:
        s4a = float(sents[4]["a"])
        add_smooth_sweep(sfx, sr, s4a - 0.08, dur=0.46, amp=0.080)
        add_sonar_ping(sfx, sr, s4a + 2.2, 698.46, amp=0.054)
    # Act 5: 破界统管全景终章
    if len(sents) > 5:
        s5a = float(sents[5]["a"])
        add_drop(sfx, sr, s5a, dur=0.60, amp=0.110)
        add_sonar_ping(sfx, sr, max(0.0, dur - 0.35), 783.99, amp=0.058)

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
