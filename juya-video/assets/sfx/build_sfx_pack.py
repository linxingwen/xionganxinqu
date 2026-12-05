"""生成 juya-video/assets/sfx/ 48kHz 16-bit 立体声原创可商用 SFX 音效包。"""

from __future__ import annotations

import wave
from pathlib import Path

import numpy as np

SR = 48000
OUT_DIR = Path(__file__).resolve().parent


def write_stereo_wav(path: Path, stereo: np.ndarray, peak_db: float = -1.5) -> None:
    peak = float(np.max(np.abs(stereo)))
    if peak > 1e-8:
        target = 10.0 ** (peak_db / 20.0)
        stereo = stereo * (target / peak)
    pcm = np.clip(stereo * 32767.0, -32768, 32767).astype("<i2")
    with wave.open(str(path), "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(SR)
        wf.writeframes(pcm.tobytes())


def time_varying_bandpass(noise: np.ndarray, f_center: np.ndarray, q: float = 2.2) -> np.ndarray:
    """用一阶/二阶时变双二阶带通滤波器生成顺滑扫频风声，避免块效应。"""
    n = len(noise)
    out = np.zeros(n, dtype=np.float64)
    x1 = x2 = y1 = y2 = 0.0
    two_pi_over_sr = 2.0 * np.pi / SR
    for i in range(n):
        w0 = max(0.01, min(np.pi * 0.9, f_center[i] * two_pi_over_sr))
        alpha = np.sin(w0) / (2.0 * q)
        cos_w0 = np.cos(w0)
        b0 = alpha
        b1 = 0.0
        b2 = -alpha
        a0 = 1.0 + alpha
        a1 = -2.0 * cos_w0
        a2 = 1.0 - alpha

        x0 = float(noise[i])
        y0 = (b0 * x0 + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2) / a0
        out[i] = y0
        x2, x1 = x1, x0
        y2, y1 = y1, y0
    return out


def make_whoosh_soft() -> np.ndarray:
    dur = 0.38
    n = int(SR * dur)
    t = np.linspace(0.0, dur, n, endpoint=False)
    rng = np.random.default_rng(101)
    u = np.linspace(0.0, 1.0, n)

    f_sweep = 260.0 + 1300.0 * np.sin(np.pi * u) ** 1.35
    env = (np.sin(np.pi * u) ** 1.6) * np.exp(-1.4 * u)

    l_noise = rng.standard_normal(n)
    r_noise = 0.7 * l_noise + 0.7 * rng.standard_normal(n)
    left = time_varying_bandpass(l_noise, f_sweep, q=2.0) * env
    right = time_varying_bandpass(r_noise, f_sweep * 1.03, q=2.0) * env

    # 叠一层极轻的空气感低切层
    air = np.sin(2 * np.pi * (180 + 260 * u) * t) * 0.06 * env
    return np.column_stack([left + air, right + air])


def make_boom_sub() -> np.ndarray:
    dur = 0.55
    n = int(SR * dur)
    t = np.linspace(0.0, dur, n, endpoint=False)
    rng = np.random.default_rng(202)

    # 低频下潜：145Hz -> 42Hz
    freq = 42.0 + 103.0 * np.exp(-t / 0.055)
    phase = 2.0 * np.pi * np.cumsum(freq) / SR
    sub_env = (1.0 - np.exp(-t / 0.005)) * np.exp(-t / 0.18)
    sub = np.sin(phase) * sub_env + 0.25 * np.sin(2.0 * phase) * sub_env * np.exp(-t / 0.08)

    # 柔和瞬态敲击
    click_noise = rng.standard_normal(n)
    f_click = np.full(n, 320.0)
    click = time_varying_bandpass(click_noise, f_click, q=1.2) * np.exp(-t / 0.018) * 0.45

    mono = np.tanh((sub + click) * 1.35)
    fade_out = np.minimum(1.0, (dur - t) / 0.04)
    mono *= fade_out
    return np.column_stack([mono, mono])


def make_pop_card() -> np.ndarray:
    dur = 0.14
    n = int(SR * dur)
    t = np.linspace(0.0, dur, n, endpoint=False)

    # 弹性起音：480Hz -> 920Hz
    freq = 920.0 - 440.0 * np.exp(-t / 0.014)
    phase = 2.0 * np.pi * np.cumsum(freq) / SR
    env = (1.0 - np.exp(-t / 0.003)) * np.exp(-t / 0.032)
    tone = (np.sin(phase) + 0.28 * np.sin(2.0 * phase + 0.4)) * env
    fade_out = np.minimum(1.0, (dur - t) / 0.015)
    tone *= fade_out
    return np.column_stack([tone, tone * 0.96])


def make_tick_data() -> np.ndarray:
    dur = 0.06
    n = int(SR * dur)
    t = np.linspace(0.0, dur, n, endpoint=False)
    rng = np.random.default_rng(303)

    env = (1.0 - np.exp(-t / 0.0012)) * np.exp(-t / 0.009)
    tone = (0.7 * np.sin(2 * np.pi * 1950.0 * t) + 0.35 * np.sin(2 * np.pi * 3250.0 * t)) * env
    impulse = rng.standard_normal(n) * np.exp(-t / 0.003) * 0.18
    mono = (tone + impulse) * np.minimum(1.0, (dur - t) / 0.008)
    return np.column_stack([mono, mono])


def make_riser_short() -> np.ndarray:
    dur = 0.65
    n = int(SR * dur)
    t = np.linspace(0.0, dur, n, endpoint=False)
    u = np.linspace(0.0, 1.0, n)
    rng = np.random.default_rng(404)

    f_sweep = 220.0 * (11.0 ** u)
    env = (u ** 1.7) * np.minimum(1.0, (dur - t) / 0.02)

    l_noise = rng.standard_normal(n)
    r_noise = 0.65 * l_noise + 0.75 * rng.standard_normal(n)
    left = time_varying_bandpass(l_noise, f_sweep, q=2.6) * env
    right = time_varying_bandpass(r_noise, f_sweep * 1.025, q=2.6) * env

    # 柔和上升和声底
    f_harm = 130.0 * (2.5 ** u)
    phase = 2 * np.pi * np.cumsum(f_harm) / SR
    harm = np.sin(phase) * 0.22 * env
    return np.column_stack([left + harm, right + harm])


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    items = [
        ("whoosh_soft.wav", make_whoosh_soft(), -2.5),
        ("boom_sub.wav", make_boom_sub(), -1.5),
        ("pop_card.wav", make_pop_card(), -2.0),
        ("tick_data.wav", make_tick_data(), -2.0),
        ("riser_short.wav", make_riser_short(), -2.5),
    ]
    for name, audio, peak_db in items:
        out_path = OUT_DIR / name
        write_stereo_wav(out_path, audio, peak_db=peak_db)
        print(f"Generated {out_path.name}: {len(audio)/SR:.2f}s ({out_path.stat().st_size} bytes)")


if __name__ == "__main__":
    main()
