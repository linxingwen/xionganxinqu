"""juya-video 通用全自动卡点混音脚本。

功能：
  1. 读取配音 vo.wav、timeline.json 与本地免版权 BGM（自动解码并循环/裁剪到 vo_dur + tail）；
  2. 基于人声 RMS 包络实现平滑自动闪避（ducking）：说话时 BGM 压低，停顿间隙柔和回升；
  3. 在换幕/重拍毫秒时间点自动叠加 juya-video/assets/sfx/ 本地真实音效（支持 --cues JSON 自定义）；
  4. 做柔和软限幅（-1.0 dBFS），输出 48kHz 16-bit 立体声 WAV 供 FFmpeg 直接压制可发成片。
"""

from __future__ import annotations

import argparse
import json
import subprocess
import wave
from pathlib import Path
from typing import Any

import numpy as np

SR = 48000
DEFAULT_SFX_DIR = Path(__file__).resolve().parent / "assets" / "sfx"


def decode_audio_f32(path: Path, duration_sec: float | None = None, loop: bool = False) -> np.ndarray:
    """使用 ffmpeg 将任意音频解码为 48kHz 立体声 float32 数组。"""
    cmd = ["ffmpeg", "-v", "error"]
    if loop:
        cmd += ["-stream_loop", "-1"]
    cmd += ["-i", str(path)]
    if duration_sec is not None:
        cmd += ["-t", f"{duration_sec:.6f}"]
    cmd += ["-ar", str(SR), "-ac", "2", "-f", "f32le", "pipe:1"]

    raw = subprocess.check_output(cmd)
    arr = np.frombuffer(raw, dtype="<f4")
    n = len(arr) // 2
    return arr[: n * 2].reshape(n, 2).astype(np.float64)


def load_sfx(sfx_dir: Path, name: str) -> np.ndarray | None:
    stem = name[:-4] if name.endswith(".wav") else name
    p = sfx_dir / f"{stem}.wav"
    if not p.exists():
        return None
    return decode_audio_f32(p)


def moving_average(x: np.ndarray, win: int) -> np.ndarray:
    """O(N) 滑动平均（基于 cumsum，避免长窗 np.convolve 耗时）。"""
    if win <= 1:
        return x
    half = win // 2
    padded = np.pad(x, (half, win - 1 - half), mode="edge")
    csum = np.empty(len(padded) + 1, dtype=np.float64)
    csum[0] = 0.0
    np.cumsum(padded, out=csum[1:])
    return (csum[win:] - csum[:-win]) / float(win)


def compute_duck_envelope(vo: np.ndarray, bgm_db: float, duck_db: float = -6.5) -> np.ndarray:
    """根据人声 RMS 包络生成平滑 BGM 增益曲线（线性倍率）。"""
    mono = np.mean(np.abs(vo), axis=1)
    rms = moving_average(mono, int(SR * 0.08))

    # 归一化活动度：人声存在 > 0.015 触发闪避
    activity = np.clip((rms - 0.008) / 0.035, 0.0, 1.0)
    # 二次平滑避免呼吸泵浦感
    activity = np.clip(moving_average(activity, int(SR * 0.22)), 0.0, 1.0)

    gain_db = bgm_db + duck_db * activity
    return 10.0 ** (gain_db / 20.0)


def build_default_cues(timeline_path: Path, total_sec: float) -> list[dict[str, Any]]:
    cues: list[dict[str, Any]] = []
    if not timeline_path.exists():
        cues.append({"time_sec": 0.0, "sfx": "boom_sub", "gain_db": 0.0})
        return cues

    tl = json.loads(timeline_path.read_text(encoding="utf-8"))
    sentences = tl.get("sentences") or []
    for idx, s in enumerate(sentences):
        start_s = float(s.get("a", 0.0))
        if idx == 0:
            cues.append({"time_sec": max(0.0, start_s), "sfx": "boom_sub", "gain_db": -1.0})
        else:
            t_whoosh = max(0.0, start_s - 0.12)
            if t_whoosh < total_sec - 0.15:
                cues.append({"time_sec": t_whoosh, "sfx": "whoosh_soft", "gain_db": -2.0})
            if start_s < total_sec - 0.15:
                cues.append({"time_sec": start_s, "sfx": "pop_card", "gain_db": -4.0})
    return cues


def load_cues(cues_path: Path | None, timeline_path: Path, total_sec: float) -> list[dict[str, Any]]:
    if cues_path is None:
        return build_default_cues(timeline_path, total_sec)
    raw = json.loads(cues_path.read_text(encoding="utf-8"))
    items = raw.get("cues", raw) if isinstance(raw, dict) else raw
    parsed: list[dict[str, Any]] = []
    for it in items:
        if not isinstance(it, dict):
            continue
        if "time_ms" in it:
            t = float(it["time_ms"]) / 1000.0
        else:
            t = float(it.get("time_sec", 0.0))
        parsed.append(
            {
                "time_sec": max(0.0, t),
                "sfx": str(it.get("sfx", "pop_card")),
                "gain_db": float(it.get("gain_db", 0.0)),
            }
        )
    return parsed


def mix_audio(
    vo_path: Path,
    timeline_path: Path,
    bgm_path: Path | None,
    out_path: Path,
    tail_sec: float = 0.35,
    bgm_db: float = -16.0,
    sfx_db: float = -10.0,
    cues_path: Path | None = None,
    sfx_dir: Path = DEFAULT_SFX_DIR,
) -> dict[str, Any]:
    vo_raw = decode_audio_f32(vo_path)
    vo_dur = len(vo_raw) / SR
    total_dur = vo_dur + max(0.0, tail_sec)
    total_n = int(round(total_dur * SR))

    mix = np.zeros((total_n, 2), dtype=np.float64)
    n_vo = min(len(vo_raw), total_n)
    mix[:n_vo] += vo_raw[:n_vo]

    # BGM 铺底 + 人声自动闪避 + 首尾淡入淡出
    if bgm_path is not None and bgm_path.exists():
        bgm = decode_audio_f32(bgm_path, duration_sec=total_dur, loop=True)
        n_bgm = min(len(bgm), total_n)
        duck_gain = compute_duck_envelope(mix[:n_bgm], bgm_db=bgm_db, duck_db=-6.5)

        fade_in_n = min(int(SR * 0.40), n_bgm)
        fade_out_n = min(int(SR * 0.35), n_bgm)
        env = np.ones(n_bgm, dtype=np.float64)
        if fade_in_n > 0:
            env[:fade_in_n] *= np.linspace(0.0, 1.0, fade_in_n)
        if fade_out_n > 0:
            env[-fade_out_n:] *= np.linspace(1.0, 0.0, fade_out_n)

        mix[:n_bgm] += bgm[:n_bgm] * (duck_gain * env)[:, None]

    # 毫秒级叠加 SFX 音效
    cues = load_cues(cues_path, timeline_path, total_dur)
    sfx_cache: dict[str, np.ndarray | None] = {}
    placed_cues = 0
    for cue in cues:
        sfx_name = cue["sfx"]
        if sfx_name not in sfx_cache:
            sfx_cache[sfx_name] = load_sfx(sfx_dir, sfx_name)
        clip = sfx_cache[sfx_name]
        if clip is None:
            continue
        start_idx = int(round(cue["time_sec"] * SR))
        if start_idx >= total_n:
            continue
        end_idx = min(total_n, start_idx + len(clip))
        copy_n = end_idx - start_idx
        if copy_n <= 0:
            continue
        gain = 10.0 ** ((sfx_db + cue["gain_db"]) / 20.0)
        mix[start_idx:end_idx] += clip[:copy_n] * gain
        placed_cues += 1

    # 尾段极短防爆音淡出（最后 15ms）
    end_fade_n = min(int(SR * 0.015), total_n)
    if end_fade_n > 0:
        mix[-end_fade_n:] *= np.linspace(1.0, 0.0, end_fade_n)[:, None]

    # 柔和限幅至 -1.0 dBFS，防止削波
    ceiling = 10.0 ** (-1.0 / 20.0)
    peak_before = float(np.max(np.abs(mix)))
    if peak_before > ceiling:
        mix = np.tanh(mix / ceiling) * ceiling
    peak_after = float(np.max(np.abs(mix)))
    peak_dbfs = 20.0 * np.log10(max(peak_after, 1e-9))

    out_path.parent.mkdir(parents=True, exist_ok=True)
    pcm = np.clip(mix * 32767.0, -32768, 32767).astype("<i2")
    with wave.open(str(out_path), "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(SR)
        wf.writeframes(pcm.tobytes())

    return {
        "outPath": str(out_path),
        "sampleRate": SR,
        "channels": 2,
        "voDurationSec": round(vo_dur, 3),
        "totalDurationSec": round(total_n / SR, 3),
        "placedSfxCount": placed_cues,
        "peakDbfs": round(peak_dbfs, 2),
    }


def main() -> None:
    parser = argparse.ArgumentParser(description="juya-video 通用全自动卡点混音脚本")
    parser.add_argument("--vo", required=True, help="配音 WAV 路径")
    parser.add_argument("--timeline", required=True, help="timeline.json 路径")
    parser.add_argument("--bgm", default=None, help="本地无版权 BGM 路径（可选）")
    parser.add_argument("--out", required=True, help="输出混音 WAV 路径")
    parser.add_argument("--tail", type=float, default=0.35, help="尾句后延留白秒数（默认 0.35）")
    parser.add_argument("--bgm-db", type=float, default=-16.0, help="BGM 基础音量 dB（默认 -16）")
    parser.add_argument("--sfx-db", type=float, default=-10.0, help="SFX 基础音量 dB（默认 -10）")
    parser.add_argument("--cues", default=None, help="自定义 SFX 卡点 JSON（可选）")
    parser.add_argument("--sfx-dir", default=str(DEFAULT_SFX_DIR), help="本地 SFX 目录")
    args = parser.parse_args()

    res = mix_audio(
        vo_path=Path(args.vo),
        timeline_path=Path(args.timeline),
        bgm_path=Path(args.bgm) if args.bgm else None,
        out_path=Path(args.out),
        tail_sec=args.tail,
        bgm_db=args.bgm_db,
        sfx_db=args.sfx_db,
        cues_path=Path(args.cues) if args.cues else None,
        sfx_dir=Path(args.sfx_dir),
    )
    print(json.dumps(res, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
