"""OmniVoice 本地 GPU 试听与口播测试脚本（环境与缓存全部隔离在本目录下）。"""

import argparse
import os
import time
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent
HF_CACHE = BASE_DIR / "hf_cache"
OUT_DIR = BASE_DIR / "out"

os.environ.setdefault("HF_HOME", str(HF_CACHE))
os.environ.setdefault("KMP_DUPLICATE_LIB_OK", "TRUE")

import soundfile as sf  # noqa: E402
import torch  # noqa: E402
from omnivoice import OmniVoice  # noqa: E402

DEFAULT_TEXT = (
    "在雄安生活的朋友注意了，北京的事，现在拨一二三四五转三号键，一个电话就能办。"
    "医保报销、孩子入学，不用再两头打电话。"
)


def synthesize_one(
    model: OmniVoice,
    text: str,
    out_path: Path,
    *,
    instruct: str | None = None,
    ref_audio: str | None = None,
    ref_text: str | None = None,
    speed: float = 1.0,
) -> None:
    """合成单条 WAV 并打印推理耗时与音频时长。"""
    out_path.parent.mkdir(parents=True, exist_ok=True)
    t0 = time.perf_counter()
    audios = model.generate(
        text=text,
        ref_audio=ref_audio,
        ref_text=ref_text,
        instruct=instruct,
        speed=speed,
    )
    if torch.cuda.is_available():
        torch.cuda.synchronize()
    infer_s = time.perf_counter() - t0
    wav = audios[0]
    sr = int(model.sampling_rate)
    dur_s = len(wav) / sr
    rtf = infer_s / dur_s if dur_s > 0 else 0.0
    sf.write(str(out_path), wav, sr)
    print(
        f"[OK] {out_path.name} | 时长 {dur_s:.2f}s | 采样率 {sr} Hz | 耗时 {infer_s:.2f}s (RTF={rtf:.3f})"
    )


def main() -> None:
    parser = argparse.ArgumentParser(description="OmniVoice 雄安口播本地试听脚本")
    parser.add_argument("--model", default="k2-fsa/OmniVoice", help="模型 ID 或本地目录")
    parser.add_argument("--text", default=DEFAULT_TEXT, help="要合成的中文文本")
    parser.add_argument("--instruct", default=None, help="声音设计标签，如：男, 青年, 中音调")
    parser.add_argument("--ref", default=None, help="参考音频路径（零样本声音克隆，建议 3~10 秒）")
    parser.add_argument("--ref-text", default=None, help="参考音频对应的准确文本")
    parser.add_argument("--speed", type=float, default=1.0, help="语速倍率，默认 1.0")
    parser.add_argument("--out", default=str(OUT_DIR / "xiongan_test.wav"), help="单条输出 WAV 路径")
    parser.add_argument("--device", default=None, help="推理设备，默认自动选 cuda:0")
    parser.add_argument(
        "--demo-all",
        action="store_true",
        help="生成男声、女声、河北石家庄口音 3 条对比样本到 omnivoice/out/",
    )
    args = parser.parse_args()

    device = args.device or ("cuda:0" if torch.cuda.is_available() else "cpu")
    dtype = torch.float16 if device.startswith("cuda") else torch.float32
    print(f"设备: {device} | 精度: {dtype} | 缓存目录: {HF_CACHE}")

    t0 = time.perf_counter()
    load_asr = bool(args.ref and not args.ref_text)
    model = OmniVoice.from_pretrained(
        args.model,
        device_map=device,
        dtype=dtype,
        load_asr=load_asr,
    )
    print(f"模型加载完成，耗时 {time.perf_counter() - t0:.2f}s")

    if args.demo_all:
        demos = [
            ("sample_male.wav", "男, 青年, 中音调"),
            ("sample_female.wav", "女, 青年, 中音调"),
            ("sample_hebei.wav", "男, 青年, 石家庄话"),
        ]
        for filename, inst in demos:
            synthesize_one(
                model,
                args.text,
                OUT_DIR / filename,
                instruct=inst,
                speed=args.speed,
            )
    else:
        synthesize_one(
            model,
            args.text,
            Path(args.out),
            instruct=args.instruct,
            ref_audio=args.ref,
            ref_text=args.ref_text,
            speed=args.speed,
        )


if __name__ == "__main__":
    main()
