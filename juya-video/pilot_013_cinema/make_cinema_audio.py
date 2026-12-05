"""pilot_013_cinema 温暖纪录片极简声景 + auto_mix_audio.py 克制轻卡点混音脚本。

停用抢人声的科技舞曲 BGM；生成低存在感的纯正弦温暖纪录片氛围铺底，
再调用 juya-video/auto_mix_audio.py 叠加本地真实音效（仅开屏 boom_sub、
换幕 whoosh_soft、档案卡弹出 pop_card），确保人声绝对清晰优先、峰值 <= -1.0 dBFS。
"""

import json
import subprocess
import sys
from pathlib import Path

import numpy as np
import soundfile as sf
from scipy.signal import butter, filtfilt

BASE = Path(__file__).resolve().parent
JUYA_VIDEO = BASE.parent
VO_WAV = BASE / "vo.wav"
TIMELINE_PATH = BASE / "timeline.json"
AMBIENT_WAV = BASE / "ambient_bed.wav"
CUES_JSON = BASE / "sfx_cues.json"
OUT_WAV = BASE / "mixed_audio.wav"
AUTO_MIX = JUYA_VIDEO / "auto_mix_audio.py"


def lowpass_zero_phase(x: np.ndarray, sr: int, cutoff: float) -> np.ndarray:
    b, a = butter(3, min(0.95, cutoff / (sr * 0.5)), btype="low")
    return filtfilt(b, a, x).astype(np.float32)


def generate_warm_ambient_bed(total_sec: float, sr: int = 48000) -> None:
    """生成零底噪、低存在感的温暖纪录片纯正弦氛围底（C小调/五度温暖和声 + 极轻心跳脉动）。"""
    n = int(np.ceil((total_sec + 1.0) * sr))
    t = np.arange(n, dtype=np.float32) / sr

    # 温暖低频五度与九度纯正弦铺底（彻底避开人声基频和唇齿频段）
    pad_l = (
        0.46 * np.sin(2.0 * np.pi * 65.41 * t)
        + 0.30 * np.sin(2.0 * np.pi * 98.00 * t)
        + 0.16 * np.sin(2.0 * np.pi * 146.83 * t) * (0.60 + 0.40 * np.sin(2.0 * np.pi * 0.09 * t))
        + 0.08 * np.sin(2.0 * np.pi * 196.00 * t) * (0.55 + 0.45 * np.cos(2.0 * np.pi * 0.07 * t))
    )
    pad_r = (
        0.46 * np.sin(2.0 * np.pi * 65.41 * t + 0.12)
        + 0.30 * np.sin(2.0 * np.pi * 98.00 * t - 0.08)
        + 0.16 * np.sin(2.0 * np.pi * 146.83 * t + 0.25) * (0.60 + 0.40 * np.cos(2.0 * np.pi * 0.09 * t))
        + 0.08 * np.sin(2.0 * np.pi * 196.00 * t - 0.18) * (0.55 + 0.45 * np.sin(2.0 * np.pi * 0.07 * t))
    )

    pad_l = lowpass_zero_phase(pad_l.astype(np.float32), sr, 280.0)
    pad_r = lowpass_zero_phase(pad_r.astype(np.float32), sr, 280.0)

    # 极轻的 84 BPM 纪录片深潜脉动（不抢节奏、无鼓点噪音）
    beat_p = 60.0 / 84.0
    phase = (t % beat_p) / beat_p
    pulse_env = (np.sin(np.pi * phase) ** 2.6) * np.exp(-phase / 0.42)
    pulse = 0.09 * np.sin(2.0 * np.pi * 55.0 * t) * pulse_env

    stereo = np.stack([pad_l * 0.38 + pulse, pad_r * 0.38 + pulse], axis=1)
    peak = float(np.max(np.abs(stereo)))
    if peak > 0.55:
        stereo *= 0.55 / peak
    sf.write(str(AMBIENT_WAV), stereo.astype(np.float32), sr, subtype="PCM_16")


def build_cues(tl: dict) -> list[dict]:
    sents = tl.get("sentences") or []
    cues: list[dict] = [{"time_sec": 0.0, "sfx": "boom_sub", "gain_db": -2.0}]

    # 换幕轻滑音 whoosh_soft（避开人声重音）
    for idx in range(1, len(sents)):
        a = float(sents[idx]["a"])
        cues.append({"time_sec": round(max(0.0, a - 0.12), 3), "sfx": "whoosh_soft", "gain_db": -5.0})

    # 关键数据档案卡弹出轻卡点 pop_card（西槐补偿卡、8村明细卡、29.65公顷汇总卡）
    for idx in (3, 4, 5):
        if idx < len(sents):
            cues.append({"time_sec": round(float(sents[idx]["a"]), 3), "sfx": "pop_card", "gain_db": -6.0})
    return cues


def main() -> None:
    tl = json.loads(TIMELINE_PATH.read_text(encoding="utf-8"))
    dur = float(tl["duration"])
    generate_warm_ambient_bed(dur + 0.35, sr=48000)

    cues = build_cues(tl)
    CUES_JSON.write_text(json.dumps({"cues": cues}, ensure_ascii=False, indent=2), encoding="utf-8")

    cmd = [
        sys.executable,
        str(AUTO_MIX),
        "--vo", str(VO_WAV),
        "--timeline", str(TIMELINE_PATH),
        "--bgm", str(AMBIENT_WAV),
        "--cues", str(CUES_JSON),
        "--bgm-db", "-18.0",
        "--sfx-db", "-12.0",
        "--tail", "0.35",
        "--out", str(OUT_WAV),
    ]
    subprocess.run(cmd, check=True)


if __name__ == "__main__":
    main()
