"""为 pilot_005 程序化生成克制、零版权风险的转场与站点提示微音效（sfx.wav）。"""

import json
from pathlib import Path
import numpy as np
import soundfile as sf

BASE = Path(__file__).resolve().parent
TIMELINE_PATH = BASE / "remotion" / "src" / "timeline.json"
OUT_SFX = BASE / "remotion" / "public" / "sfx.wav"


def add_whoosh(buf: np.ndarray, sr: int, t_sec: float, dur_sec: float = 0.14, amp: float = 0.055) -> None:
    start = int(t_sec * sr)
    n = int(dur_sec * sr)
    if start < 0 or start >= len(buf):
        return
    n = min(n, len(buf) - start)
    t = np.linspace(0.0, 1.0, n, endpoint=False)
    # 低频柔和扫频 + 钟形包络
    freq = 160.0 + 260.0 * t
    phase = 2.0 * np.pi * np.cumsum(freq) / sr
    env = np.sin(np.pi * t) ** 1.6
    buf[start : start + n] += amp * env * np.sin(phase)


def add_chime(buf: np.ndarray, sr: int, t_sec: float, f0: float = 880.0, dur_sec: float = 0.075, amp: float = 0.065) -> None:
    start = int(t_sec * sr)
    n = int(dur_sec * sr)
    if start < 0 or start >= len(buf):
        return
    n = min(n, len(buf) - start)
    t = np.arange(n) / sr
    env = np.minimum(1.0, t / 0.004) * np.exp(-t / 0.022)
    wave = 0.72 * np.sin(2.0 * np.pi * f0 * t) + 0.28 * np.sin(2.0 * np.pi * (f0 * 1.5) * t)
    buf[start : start + n] += amp * env * wave


def main() -> None:
    tl = json.loads(TIMELINE_PATH.read_text(encoding="utf-8"))
    sr = int(tl.get("sampling_rate", 24000))
    total_sec = float(tl["duration"]) + 1.5
    sents = tl["sentences"]

    buf = np.zeros(int(np.ceil(total_sec * sr)), dtype=np.float32)

    # 5 幕切换轻柔过渡音（s0..s4）
    for idx in [0, 1, 2, 3, 4]:
        add_whoosh(buf, sr, float(sents[idx]["a"]), dur_sec=0.14, amp=0.055)

    # Scene 2：88 天主数字弹出提示
    add_chime(buf, sr, float(sents[2]["a"]) + 0.18, f0=784.0, dur_sec=0.085, amp=0.065)

    # Scene 4：6 座车站依次点亮（均匀落在句 4 后半段）
    s4_a = float(sents[4]["a"])
    s4_b = float(sents[4]["b"])
    st_start = s4_a + 1.95
    st_step = max(0.45, (s4_b - st_start - 0.15) / 6.0)
    notes = [784.0, 830.6, 880.0, 932.3, 987.8, 1046.5]
    for i, freq in enumerate(notes):
        add_chime(buf, sr, st_start + i * st_step, f0=freq, dur_sec=0.065, amp=0.06)

    # CTA 互动条上扬双音提示
    s5_a = float(sents[5]["a"])
    add_chime(buf, sr, s5_a, f0=659.25, dur_sec=0.07, amp=0.055)
    add_chime(buf, sr, s5_a + 0.09, f0=880.0, dur_sec=0.09, amp=0.06)

    buf = np.clip(buf, -0.8, 0.8)
    OUT_SFX.parent.mkdir(parents=True, exist_ok=True)
    sf.write(str(OUT_SFX), buf, sr)
    print(f"[OK] {OUT_SFX} | dur={len(buf)/sr:.2f}s | sr={sr} Hz")


if __name__ == "__main__":
    main()
