"""OmniVoice 跨项目通用语音合成 CLI（引擎/模型/声纹全部自包含在脚本所在目录）。"""

import argparse
import json
import os
import subprocess
import sys
import tempfile
import time
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent
HF_CACHE = BASE_DIR / "hf_cache"
VOICES_DIR = BASE_DIR / "voices"


def _preconfigure_env(online: bool) -> None:
    os.environ.setdefault("HF_HOME", str(HF_CACHE))
    os.environ.setdefault("KMP_DUPLICATE_LIB_OK", "TRUE")
    if not online and HF_CACHE.exists():
        os.environ.setdefault("HF_HUB_OFFLINE", "1")


def _list_voices() -> list[str]:
    if not VOICES_DIR.exists():
        return []
    return sorted(p.stem for p in VOICES_DIR.glob("*.pt"))


def _resolve_voice(spec: str) -> Path:
    p = Path(spec)
    if p.exists():
        return p
    cand = VOICES_DIR / (spec if spec.endswith(".pt") else f"{spec}.pt")
    if cand.exists():
        return cand
    raise FileNotFoundError(f"找不到声纹文件：{spec}（已检查 {cand}）")


def _fade_edges(wav, sr: int, fade_ms: int = 8):
    n = min(int(sr * fade_ms / 1000), len(wav) // 4)
    if n > 0:
        import numpy as np

        ramp = np.linspace(0.0, 1.0, n, dtype=wav.dtype)
        wav = wav.copy()
        wav[:n] *= ramp
        wav[-n:] *= ramp[::-1]
    return wav


def _write_audio(wav, sr: int, out_path: Path) -> None:
    import soundfile as sf

    out_path.parent.mkdir(parents=True, exist_ok=True)
    if out_path.suffix.lower() == ".mp3":
        with tempfile.NamedTemporaryFile(suffix=".wav", delete=False) as tf:
            tmp_wav = Path(tf.name)
        try:
            sf.write(str(tmp_wav), wav, sr)
            r = subprocess.run(
                ["ffmpeg", "-y", "-i", str(tmp_wav), "-codec:a", "libmp3lame", "-b:a", "192k", str(out_path)],
                capture_output=True,
                text=True,
            )
            if r.returncode != 0:
                raise RuntimeError(f"ffmpeg 转 mp3 失败：{r.stderr.strip()}")
        finally:
            tmp_wav.unlink(missing_ok=True)
    else:
        sf.write(str(out_path), wav, sr)


def main() -> None:
    parser = argparse.ArgumentParser(description="OmniVoice 跨项目本地 GPU 语音合成入口")
    parser.add_argument("--text", default=None, help="单段合成文本")
    parser.add_argument("--text-file", default=None, help="UTF-8 口播稿路径（每行一句，空行和 # 开头忽略）")
    parser.add_argument("--out", default=None, help="输出音频路径（.wav 或 .mp3）")
    parser.add_argument("--timeline", default=None, help="可选：输出句级时间轴 JSON 路径")
    parser.add_argument("--voice", default=None, help="已保存声纹名或 .pt 路径（默认使用 male_young_low）")
    parser.add_argument("--instruct", default=None, help="声音设计标签（如：男, 青年, 低音调）")
    parser.add_argument("--ref", default=None, help="零样本声音克隆参考音频路径（建议 3~10 秒）")
    parser.add_argument("--ref-text", default=None, help="参考音频准确文本")
    parser.add_argument("--save-voice", default=None, help="将 --ref 提取的声纹保存为指定名称到 voices/<name>.pt")
    parser.add_argument("--speed", type=float, default=1.0, help="语速倍率（默认 1.0）")
    parser.add_argument("--pause-ms", type=int, default=220, help="逐行合成时的句间停顿毫秒数（默认 220）")
    parser.add_argument("--device", default=None, help="推理设备，默认自动选 cuda:0")
    parser.add_argument("--online", action="store_true", help="允许联网拉取模型（默认优先离线读取 hf_cache）")
    parser.add_argument("--list-voices", action="store_true", help="列出已保存的声纹名并退出")
    args = parser.parse_args()

    if args.list_voices:
        voices = _list_voices()
        print("可用声纹:" if voices else "voices/ 目录暂无已保存声纹")
        for v in voices:
            print(f"  - {v}")
        return

    if not args.text and not args.text_file and not (args.ref and args.save_voice):
        parser.error("请提供 --text 或 --text-file（或搭配 --ref 与 --save-voice 仅保存声纹）")
    if (args.text or args.text_file) and not args.out:
        parser.error("合成音频时必须指定 --out 输出路径")

    _preconfigure_env(args.online)

    import numpy as np
    import torch
    from omnivoice import OmniVoice, VoiceClonePrompt

    device = args.device or ("cuda:0" if torch.cuda.is_available() else "cpu")
    dtype = torch.float16 if device.startswith("cuda") else torch.float32
    load_asr = bool(args.ref and not args.ref_text)

    t0 = time.perf_counter()
    model = OmniVoice.from_pretrained(
        "k2-fsa/OmniVoice",
        device_map=device,
        dtype=dtype,
        load_asr=load_asr,
    )
    sr = int(model.sampling_rate)
    print(f"[OmniVoice] 模型已加载 ({device}, {time.perf_counter() - t0:.2f}s)", flush=True)

    voice_label = "auto"
    prompt = None
    instruct = None

    if args.ref:
        prompt = model.create_voice_clone_prompt(ref_audio=args.ref, ref_text=args.ref_text)
        voice_label = f"clone:{Path(args.ref).name}"
        if args.save_voice:
            VOICES_DIR.mkdir(parents=True, exist_ok=True)
            save_path = VOICES_DIR / f"{args.save_voice}.pt"
            prompt.save(str(save_path))
            print(f"[OmniVoice] 声纹已保存 → {save_path}", flush=True)
            voice_label = args.save_voice
        if not args.text and not args.text_file:
            return
    elif args.instruct:
        instruct = args.instruct
        voice_label = f"instruct:{args.instruct}"
    elif args.voice:
        vp = _resolve_voice(args.voice)
        prompt = VoiceClonePrompt.load(str(vp), map_location="cpu")
        voice_label = vp.stem
    elif (VOICES_DIR / "male_young_low.pt").exists():
        vp = VOICES_DIR / "male_young_low.pt"
        prompt = VoiceClonePrompt.load(str(vp), map_location="cpu")
        voice_label = vp.stem

    if args.text_file:
        raw_lines = Path(args.text_file).read_text(encoding="utf-8").splitlines()
        lines = [ln.strip() for ln in raw_lines if ln.strip() and not ln.strip().startswith("#")]
    else:
        lines = [args.text.strip()]

    if not lines:
        raise SystemExit("输入文本为空，没有可合成的句子")

    # 支持可选双轨语法「显示文本 || 纠音文本」（timeline.json 存干净汉字，合成用纠音文本）
    pairs: list[tuple[str, str]] = []
    for ln in lines:
        if "||" in ln:
            disp, spk = ln.split("||", 1)
            pairs.append((disp.strip(), spk.strip()))
        else:
            pairs.append((ln, ln))

    parts = []
    sentences = []
    cur = 0.0
    pause_sec = max(0, args.pause_ms) / 1000.0
    t_gen = time.perf_counter()

    for idx, (disp_text, speak_text) in enumerate(pairs):
        wav = model.generate(
            text=speak_text,
            voice_clone_prompt=prompt,
            instruct=instruct,
            speed=args.speed,
        )[0]
        if len(pairs) > 1:
            wav = _fade_edges(wav, sr)
        dur = len(wav) / sr
        sentences.append({"i": idx, "text": disp_text, "a": round(cur, 3), "b": round(cur + dur, 3)})
        parts.append(wav)
        cur += dur
        if idx < len(pairs) - 1 and pause_sec > 0:
            parts.append(np.zeros(int(sr * pause_sec), dtype=wav.dtype))
            cur += pause_sec

    if torch.cuda.is_available():
        torch.cuda.synchronize()
    infer_s = time.perf_counter() - t_gen

    merged = parts[0] if len(parts) == 1 else np.concatenate(parts)
    out_path = Path(args.out)
    _write_audio(merged, sr, out_path)
    total_dur = len(merged) / sr

    if args.timeline:
        tl_path = Path(args.timeline)
        tl_path.parent.mkdir(parents=True, exist_ok=True)
        tl_path.write_text(
            json.dumps(
                {
                    "voice": voice_label,
                    "sampling_rate": sr,
                    "duration": round(total_dur, 3),
                    "sentences": sentences,
                },
                ensure_ascii=False,
                indent=2,
            ),
            encoding="utf-8",
        )

    print(
        f"[OK] {out_path} | 音色={voice_label} | 句数={len(lines)} | 时长={total_dur:.2f}s | 合成耗时={infer_s:.2f}s",
        flush=True,
    )


if __name__ == "__main__":
    main()
