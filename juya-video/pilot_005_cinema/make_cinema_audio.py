"""零杂音电影级声景混音脚本（纯连续正弦音色、无白噪/无硬截断咔嗒音 + 人声高通与自动 Ducking）。"""

import json
import subprocess
import tempfile
from pathlib import Path

import numpy as np
import soundfile as sf
from scipy.signal import butter, filtfilt

BASE = Path(__file__).resolve().parent
P5 = BASE.parent / "pilot_005_雄忻高铁联调"
VO_MP3 = P5 / "remotion" / "public" / "vo.mp3"
TIMELINE_PATH = P5 / "remotion" / "src" / "timeline.json"
OUT_WAV = BASE / "mixed_audio.wav"


def lowpass_zero_phase(x: np.ndarray, sr: int, cutoff: float) -> np.ndarray:
    b, a = butter(3, min(0.95, cutoff / (sr * 0.5)), btype="low")
    return filtfilt(b, a, x).astype(np.float32)


def highpass_zero_phase(x: np.ndarray, sr: int, cutoff: float) -> np.ndarray:
    b, a = butter(2, max(0.001, cutoff / (sr * 0.5)), btype="high")
    return filtfilt(b, a, x).astype(np.float32)


def add_smooth_sweep(buf: np.ndarray, sr: int, t0: float, dur: float = 0.55, amp: float = 0.085) -> None:
    """纯正弦平滑变频扫频（无任何随机白噪声，彻底消除电流沙沙声）。"""
    s = int(t0 * sr)
    n = int(dur * sr)
    if s < 0 or s >= len(buf):
        return
    n = min(n, len(buf) - s)
    t = np.linspace(0.0, 1.0, n, endpoint=False)
    # 汉宁窗包络：头尾严格为 0 且导数连续
    env = 0.5 * (1.0 - np.cos(2.0 * np.pi * t))
    freq = 90.0 + 180.0 * np.sin(np.pi * t)
    phase = 2.0 * np.pi * np.cumsum(freq) / sr
    wave = 0.72 * np.sin(phase) + 0.28 * np.sin(2.0 * phase)
    buf[s : s + n] += (amp * env * wave).astype(np.float32)


def add_drop(buf: np.ndarray, sr: int, t0: float, dur: float = 0.75, amp: float = 0.14) -> None:
    s = int(t0 * sr)
    n = int(dur * sr)
    if s < 0 or s >= len(buf):
        return
    n = min(n, len(buf) - s)
    t = np.arange(n) / sr
    freq = 86.0 * np.exp(-t / 0.28) + 34.0
    phase = 2.0 * np.pi * np.cumsum(freq) / sr
    attack = np.minimum(1.0, t / 0.025)
    attack = 0.5 * (1.0 - np.cos(np.pi * attack))
    tail = np.minimum(1.0, (dur - t) / 0.06)
    env = attack * np.exp(-t / 0.32) * tail
    buf[s : s + n] += (amp * env * np.sin(phase)).astype(np.float32)


def add_sonar_ping(buf: np.ndarray, sr: int, t0: float, freq: float, amp: float = 0.075) -> None:
    s = int(t0 * sr)
    dur = 0.40
    n = min(int(dur * sr), len(buf) - s)
    if s < 0 or n <= 0:
        return
    t = np.arange(n) / sr
    attack = np.minimum(1.0, t / 0.015)
    attack = 0.5 * (1.0 - np.cos(np.pi * attack))
    tail = np.minimum(1.0, (dur - t) / 0.05)
    env = attack * np.exp(-t / 0.12) * tail
    tone = 0.76 * np.sin(2.0 * np.pi * freq * t) + 0.24 * np.sin(2.0 * np.pi * (freq * 1.5) * t)
    buf[s : s + n] += (amp * env * tone).astype(np.float32)


def shift_zeros(x: np.ndarray, samples: int) -> np.ndarray:
    """零填充位移（禁止 np.roll 首尾回卷截断）。"""
    out = np.zeros_like(x)
    if samples > 0 and samples < len(x):
        out[samples:] = x[:-samples]
    else:
        out[:] = x
    return out


def main() -> None:
    tl = json.loads(TIMELINE_PATH.read_text(encoding="utf-8"))
    sents = tl["sentences"]
    total_sec = float(tl["duration"]) + 1.5

    with tempfile.NamedTemporaryFile(suffix=".wav", delete=False) as tf:
        tmp_vo = Path(tf.name)
    try:
        subprocess.run(
            ["ffmpeg", "-y", "-i", str(VO_MP3), "-ar", "48000", "-ac", "1", str(tmp_vo)],
            check=True,
            capture_output=True,
        )
        vo, sr = sf.read(str(tmp_vo), dtype="float32")
    finally:
        tmp_vo.unlink(missing_ok=True)

    # 对人声做 75Hz 零相位高通，去掉低频直流/闷响底噪
    vo = highpass_zero_phase(vo, sr, 75.0)

    total_n = int(np.ceil(total_sec * sr))
    vo_padded = np.zeros(total_n, dtype=np.float32)
    copy_n = min(len(vo), total_n)
    vo_padded[:copy_n] = vo[:copy_n]

    t = np.arange(total_n, dtype=np.float32) / sr

    # 1. 干净柔和的 C minor 氛围 Pad（零白噪，零相位低通至 360Hz）
    pad = (
        0.44 * np.sin(2 * np.pi * 65.41 * t)
        + 0.28 * np.sin(2 * np.pi * 98.00 * t)
        + 0.18 * np.sin(2 * np.pi * 155.56 * t) * (0.55 + 0.45 * np.sin(2 * np.pi * 0.14 * t))
        + 0.10 * np.sin(2 * np.pi * 233.08 * t) * (0.55 + 0.45 * np.cos(2 * np.pi * 0.09 * t))
    )
    pad = lowpass_zero_phase(pad.astype(np.float32), sr, 360.0)
    fade_in = 0.5 * (1.0 - np.cos(np.pi * np.minimum(1.0, t / 1.2)))
    fade_out = 0.5 * (1.0 - np.cos(np.pi * np.minimum(1.0, np.maximum(0.0, (total_sec - t) / 1.4))))
    pad *= fade_in * fade_out

    # 2. 108 BPM 柔和 Sub-bass 律动（使用严格连续的 sin^2 包络，0 和 1 边界全零，绝对无咔嗒音）
    beat_period = 60.0 / 108.0
    phase_beat = (t % beat_period) / beat_period
    pulse_env = (np.sin(np.pi * phase_beat) ** 2.4) * np.exp(-phase_beat / 0.45)
    pulse_gate = np.clip((t - 2.2) / 1.6, 0.0, 1.0) * np.clip((31.2 - t) / 1.6, 0.0, 1.0)
    sub_pulse = 0.16 * np.sin(2 * np.pi * 55.0 * t) * pulse_env * pulse_gate

    music = (0.11 * pad + sub_pulse).astype(np.float32)

    # 3. 平滑人声避让包络（零相位平滑，无喘息感杂音）
    win = int(0.24 * sr)
    vo_env = np.convolve(np.abs(vo_padded), np.ones(win, dtype=np.float32) / win, mode="same")
    speech_active = np.clip((vo_env - 0.010) / 0.035, 0.0, 1.0)
    duck = 1.0 - 0.58 * speech_active
    music *= duck

    # 4. 纯音色电影转场与声呐节点
    sfx = np.zeros(total_n, dtype=np.float32)
    add_smooth_sweep(sfx, sr, 0.15, dur=0.55, amp=0.085)
    add_smooth_sweep(sfx, sr, float(sents[1]["a"]) - 0.10, dur=0.50, amp=0.080)
    add_sonar_ping(sfx, sr, float(sents[1]["a"]) + 0.35, 587.3, amp=0.065)
    add_drop(sfx, sr, float(sents[2]["a"]), dur=0.65, amp=0.11)
    add_drop(sfx, sr, float(sents[3]["a"]), dur=0.75, amp=0.13)

    s4_a, s4_b = float(sents[4]["a"]), float(sents[4]["b"])
    st_start = s4_a + 1.95
    st_step = max(0.45, (s4_b - st_start - 0.15) / 6.0)
    penta = [523.25, 587.33, 659.25, 783.99, 880.00, 1046.50]
    for i, f in enumerate(penta):
        add_sonar_ping(sfx, sr, st_start + i * st_step, f, amp=0.075)

    s5_a = float(sents[5]["a"])
    add_sonar_ping(sfx, sr, s5_a, 523.25, amp=0.060)
    add_sonar_ping(sfx, sr, s5_a + 0.12, 783.99, amp=0.070)

    # 5. 安全立体声混音（零回卷，全段最后 60ms 平滑归零）
    left = vo_padded * 0.98 + music + shift_zeros(sfx, 10) * 0.90
    right = vo_padded * 0.98 + shift_zeros(music, 96) + sfx * 0.90
    stereo = np.stack([left, right], axis=1)

    tail_n = int(0.06 * sr)
    stereo[-tail_n:] *= np.linspace(1.0, 0.0, tail_n, dtype=np.float32)[:, None]

    peak = float(np.max(np.abs(stereo)))
    if peak > 0.92:
        stereo = stereo * (0.92 / peak)

    max_diff = float(np.max(np.abs(np.diff(stereo, axis=0))))
    rms = float(np.sqrt(np.mean(stereo ** 2)))

    OUT_WAV.parent.mkdir(parents=True, exist_ok=True)
    sf.write(str(OUT_WAV), stereo, sr, subtype="PCM_16")
    print(f"[OK] {OUT_WAV} | dur={total_n/sr:.2f}s | sr={sr} Hz | peak={peak:.3f} | rms={rms:.4f} | max_diff={max_diff:.4f}")


if __name__ == "__main__":
    main()
