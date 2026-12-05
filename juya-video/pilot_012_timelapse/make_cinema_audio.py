"""pilot_012_timelapse 电影级时间考古声景混音脚本（3.20s 冷开场机械跳年咔嗒 + 倒带下潜 + 激光切屏扫描音 + 温暖终章淡出）。"""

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
OUT_TIMELINE = BASE / "timeline_cinema.json"
OUT_WAV = BASE / "mixed_audio.wav"

INTRO_SEC = 3.20
OUTRO_PAD = 1.15


def lowpass_zero_phase(x: np.ndarray, sr: int, cutoff: float) -> np.ndarray:
    b, a = butter(3, min(0.95, cutoff / (sr * 0.5)), btype="low")
    return filtfilt(b, a, x).astype(np.float32)


def highpass_zero_phase(x: np.ndarray, sr: int, cutoff: float) -> np.ndarray:
    b, a = butter(2, max(0.001, cutoff / (sr * 0.5)), btype="high")
    return filtfilt(b, a, x).astype(np.float32)


def add_shutter_tick(buf: np.ndarray, sr: int, t0: float, freq: float = 1320.0, amp: float = 0.085) -> None:
    """干脆机械胶片跳年咔嗒声（零白噪，纯高Q短正弦脉冲）。"""
    s = int(t0 * sr)
    dur = 0.055
    n = min(int(dur * sr), len(buf) - s)
    if s < 0 or n <= 0:
        return
    t = np.arange(n) / sr
    env = np.exp(-t / 0.011) * np.minimum(1.0, t / 0.002)
    wave = 0.7 * np.sin(2.0 * np.pi * freq * t) + 0.3 * np.sin(2.0 * np.pi * (freq * 1.48) * t)
    buf[s : s + n] += (amp * env * wave).astype(np.float32)


def add_rewind_drop(buf: np.ndarray, sr: int, t0: float, dur: float = 0.72, amp: float = 0.13) -> None:
    s = int(t0 * sr)
    n = min(int(dur * sr), len(buf) - s)
    if s < 0 or n <= 0:
        return
    t = np.arange(n) / sr
    freq = 140.0 * np.exp(-t / 0.22) + 36.0
    phase = 2.0 * np.pi * np.cumsum(freq) / sr
    attack = 0.5 * (1.0 - np.cos(np.pi * np.minimum(1.0, t / 0.03)))
    tail = np.minimum(1.0, (dur - t) / 0.07)
    env = attack * np.exp(-t / 0.34) * tail
    buf[s : s + n] += (amp * env * np.sin(phase)).astype(np.float32)


def add_smooth_sweep(buf: np.ndarray, sr: int, t0: float, dur: float = 0.55, amp: float = 0.072) -> None:
    s = int(t0 * sr)
    n = min(int(dur * sr), len(buf) - s)
    if s < 0 or n <= 0:
        return
    t = np.linspace(0.0, 1.0, n, endpoint=False)
    env = 0.5 * (1.0 - np.cos(2.0 * np.pi * t))
    freq = 88.0 + 185.0 * np.sin(np.pi * t)
    phase = 2.0 * np.pi * np.cumsum(freq) / sr
    wave = 0.74 * np.sin(phase) + 0.26 * np.sin(2.0 * phase)
    buf[s : s + n] += (amp * env * wave).astype(np.float32)


def add_laser_scan(buf: np.ndarray, sr: int, t0: float, dur: float = 2.6, amp: float = 0.048) -> None:
    """激光刀锋切屏时的温暖泛音扫描滑音。"""
    s = int(t0 * sr)
    n = min(int(dur * sr), len(buf) - s)
    if s < 0 or n <= 0:
        return
    t = np.linspace(0.0, 1.0, n, endpoint=False)
    env = np.sin(np.pi * t) ** 1.3
    freq = 220.0 + 175.0 * t
    phase = 2.0 * np.pi * np.cumsum(freq) / sr
    wave = 0.78 * np.sin(phase) + 0.22 * np.sin(1.5 * phase)
    buf[s : s + n] += (amp * env * wave).astype(np.float32)


def add_crystal_ping(buf: np.ndarray, sr: int, t0: float, freq: float, amp: float = 0.055) -> None:
    s = int(t0 * sr)
    dur = 0.52
    n = min(int(dur * sr), len(buf) - s)
    if s < 0 or n <= 0:
        return
    t = np.arange(n) / sr
    attack = 0.5 * (1.0 - np.cos(np.pi * np.minimum(1.0, t / 0.015)))
    tail = np.minimum(1.0, (dur - t) / 0.08)
    env = attack * np.exp(-t / 0.16) * tail
    tone = 0.76 * np.sin(2.0 * np.pi * freq * t) + 0.24 * np.sin(2.0 * np.pi * (freq * 1.5) * t)
    buf[s : s + n] += (amp * env * tone).astype(np.float32)


def add_warm_chord(buf: np.ndarray, sr: int, t0: float, freqs: list[float], dur: float = 2.4, amp: float = 0.036) -> None:
    s = int(t0 * sr)
    n = min(int(dur * sr), len(buf) - s)
    if s < 0 or n <= 0:
        return
    t = np.arange(n) / sr
    attack = 0.5 * (1.0 - np.cos(np.pi * np.minimum(1.0, t / 0.18)))
    tail = np.minimum(1.0, (dur - t) / 0.45)
    env = attack * np.exp(-t / 1.15) * tail
    chord = np.zeros(n, dtype=np.float32)
    for f in freqs:
        chord += np.sin(2.0 * np.pi * f * t).astype(np.float32)
    buf[s : s + n] += (amp * (chord / max(1, len(freqs))) * env).astype(np.float32)


def shift_zeros(x: np.ndarray, samples: int) -> np.ndarray:
    out = np.zeros_like(x)
    if 0 < samples < len(x):
        out[samples:] = x[:-samples]
    else:
        out[:] = x
    return out


def main() -> None:
    tl = json.loads(TIMELINE_PATH.read_text(encoding="utf-8"))
    vo_dur = float(tl["duration"])
    total_sec = INTRO_SEC + vo_dur + OUTRO_PAD

    shifted_sents = [
        {"i": s["i"], "text": s["text"], "a": round(float(s["a"]) + INTRO_SEC, 3), "b": round(float(s["b"]) + INTRO_SEC, 3)}
        for s in tl["sentences"]
    ]
    cinema_tl = {
        "voice": tl.get("voice", "male_young_low"),
        "intro_sec": INTRO_SEC,
        "vo_duration": vo_dur,
        "duration": round(total_sec, 3),
        "sentences": shifted_sents,
    }
    OUT_TIMELINE.write_text(json.dumps(cinema_tl, ensure_ascii=False, indent=2), encoding="utf-8")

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
    intro_n = int(round(INTRO_SEC * sr))
    copy_n = min(len(vo), total_n - intro_n)
    vo_padded[intro_n : intro_n + copy_n] = vo[:copy_n]

    t = np.arange(total_n, dtype=np.float32) / sr

    # 电影时间考古双和声铺底：前段冷静历史感 (C2-G2-Eb3)，后段转为温暖宏大 (Eb2-Bb2-G3)
    warm_blend = np.clip((t - shifted_sents[4]["a"]) / 4.0, 0.0, 1.0)
    pad_early = (
        0.44 * np.sin(2 * np.pi * 65.41 * t)
        + 0.28 * np.sin(2 * np.pi * 98.00 * t)
        + 0.18 * np.sin(2 * np.pi * 155.56 * t) * (0.55 + 0.45 * np.sin(2 * np.pi * 0.10 * t))
        + 0.10 * np.sin(2 * np.pi * 233.08 * t) * (0.55 + 0.45 * np.cos(2 * np.pi * 0.08 * t))
    )
    pad_late = (
        0.42 * np.sin(2 * np.pi * 77.78 * t)
        + 0.28 * np.sin(2 * np.pi * 116.54 * t)
        + 0.20 * np.sin(2 * np.pi * 196.00 * t) * (0.60 + 0.40 * np.sin(2 * np.pi * 0.12 * t))
        + 0.10 * np.sin(2 * np.pi * 293.66 * t) * (0.55 + 0.45 * np.cos(2 * np.pi * 0.09 * t))
    )
    pad = ((1.0 - warm_blend) * pad_early + warm_blend * pad_late).astype(np.float32)
    pad = lowpass_zero_phase(pad, sr, 360.0)
    fade_in = 0.5 * (1.0 - np.cos(np.pi * np.minimum(1.0, t / 0.35)))
    fade_out = 0.5 * (1.0 - np.cos(np.pi * np.minimum(1.0, np.maximum(0.0, (total_sec - t) / 0.90))))
    pad *= fade_in * fade_out

    # 极克制时间脉搏 (84 BPM)
    beat_period = 60.0 / 84.0
    phase_beat = (t % beat_period) / beat_period
    pulse_env = (np.sin(np.pi * phase_beat) ** 2.6) * np.exp(-phase_beat / 0.46)
    pulse_gate = np.clip((t - 3.2) / 1.0, 0.0, 1.0) * np.clip((total_sec - 1.2 - t) / 1.2, 0.0, 1.0)
    sub_pulse = 0.115 * np.sin(2 * np.pi * 55.0 * t) * pulse_env * pulse_gate

    music = (0.11 * pad + sub_pulse).astype(np.float32)

    win = int(0.25 * sr)
    vo_env = np.convolve(np.abs(vo_padded), np.ones(win, dtype=np.float32) / win, mode="same")
    speech_active = np.clip((vo_env - 0.010) / 0.035, 0.0, 1.0)
    music *= 1.0 - 0.56 * speech_active

    sfx = np.zeros(total_n, dtype=np.float32)
    # 0.0s - 3.2s 冷开场：7 次逐年机械胶片跳格咔嗒 + 倒带下潜回 2017
    tick_times = [0.22, 0.54, 0.86, 1.18, 1.50, 1.82, 2.14]
    for idx, tt in enumerate(tick_times):
        add_shutter_tick(sfx, sr, tt, freq=1180.0 + idx * 75.0, amp=0.088)
    add_rewind_drop(sfx, sr, 2.48, dur=0.72, amp=0.13)

    # 7 幕转场与关键时刻音效
    add_crystal_ping(sfx, sr, shifted_sents[1]["a"] + 3.2, 523.25, amp=0.050)
    add_smooth_sweep(sfx, sr, shifted_sents[2]["a"] - 0.12, dur=0.55, amp=0.075)
    add_crystal_ping(sfx, sr, shifted_sents[2]["a"] + 1.8, 659.25, amp=0.052)
    add_smooth_sweep(sfx, sr, shifted_sents[3]["a"] - 0.12, dur=0.55, amp=0.075)

    # Act 5 (shifted_sents[4]): 激光一刀切开九年 + 5 座地标依次点亮定标音
    s4a = shifted_sents[4]["a"]
    s4b = shifted_sents[4]["b"]
    add_rewind_drop(sfx, sr, s4a - 0.08, dur=0.65, amp=0.12)
    add_laser_scan(sfx, sr, s4a + 3.0, dur=3.2, amp=0.052)
    ping_notes = [587.33, 659.25, 783.99, 880.00, 987.77]
    for idx, freq in enumerate(ping_notes):
        add_crystal_ping(sfx, sr, s4a + 4.4 + idx * 1.15, freq, amp=0.052)

    # Act 6 (北翼实景)
    add_smooth_sweep(sfx, sr, shifted_sents[5]["a"] - 0.10, dur=0.55, amp=0.075)
    add_crystal_ping(sfx, sr, shifted_sents[5]["a"] + 2.4, 783.99, amp=0.052)

    # Act 7 (老村幽灵坐标终章：两声温暖克制的钢琴泛音和弦)
    s6a = shifted_sents[6]["a"]
    add_warm_chord(sfx, sr, s6a + 0.15, [196.00, 293.66, 392.00, 466.16], dur=3.2, amp=0.042)
    add_warm_chord(sfx, sr, s6a + 4.80, [233.08, 349.23, 466.16, 587.33], dur=3.6, amp=0.042)
    add_crystal_ping(sfx, sr, total_sec - 1.10, 783.99, amp=0.050)

    bed = music + sfx
    left = np.clip(vo_padded * 0.95 + bed, -0.95, 0.95)
    right = np.clip(vo_padded * 0.95 + shift_zeros(bed, 440), -0.95, 0.95)
    tail_n = min(int(0.18 * sr), total_n)
    tail_env = np.linspace(1.0, 0.0, tail_n, dtype=np.float32)
    left[-tail_n:] *= tail_env
    right[-tail_n:] *= tail_env

    stereo = np.stack([left, right], axis=1)
    peak = float(np.max(np.abs(stereo)))
    if peak > 0.88:
        stereo *= 0.88 / peak

    sf.write(str(OUT_WAV), stereo, sr, subtype="PCM_16")
    print(f"Saved {OUT_WAV} ({total_sec:.2f}s, peak={float(np.max(np.abs(stereo))):.3f}) & {OUT_TIMELINE}")


if __name__ == "__main__":
    main()
