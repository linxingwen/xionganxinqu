"""pilot_013_cinema 多轨剪映草稿生成器（100% 本地离线，适配 pyJianYingDraft 0.3.1）。

轨道结构：
  1. 视频轨 (video): 无声 60fps CFR 成片视频轨 (out/pilot_013_silent.mp4)
  2. 人声轨 (audio): 本地配音 vo.wav (volume=1.0)
  3. BGM轨  (audio): 本地免版权 BGM (bgm-tech-house.mp3，裁剪至全片时长，低音量铺底)
  4. 字幕轨 (text):  基于 word_timestamps.json（或回退 timeline.json）生成的本地卡点字幕

绝不调用云端素材/字幕或 JianyingController UI 自动点击。
"""

from __future__ import annotations

import argparse
import json
import os
import re
import shutil
import subprocess
from pathlib import Path
from typing import Any

import pyJianYingDraft as pyjy

BASE = Path(__file__).resolve().parent
REPO_ROOT = BASE.parent.parent
DEFAULT_VIDEO = BASE / "out" / "pilot_013_silent.mp4"
DEFAULT_VO = BASE / "vo.wav"
DEFAULT_BGM = BASE.parent / "vendor" / "video-shotcraft" / "assets" / "audio" / "bgm" / "bgm-tech-house.mp3"
DEFAULT_WORD_TS = BASE / "word_timestamps.json"
DEFAULT_TIMELINE = BASE / "timeline.json"
DEFAULT_DRAFT_NAME = "pilot_013_cinema"
DEFAULT_DRAFT_ROOT = Path(
    os.path.expandvars(r"%LOCALAPPDATA%\JianyingPro\User Data\Projects\com.lveditor.draft")
)


def probe_duration_sec(media_path: Path) -> float:
    out = subprocess.check_output(
        [
            "ffprobe",
            "-v",
            "error",
            "-show_entries",
            "format=duration",
            "-of",
            "csv=p=0",
            str(media_path),
        ],
        text=True,
    ).strip()
    return float(out)


def sec_to_us(sec: float) -> int:
    return max(0, int(round(sec * 1_000_000)))


def clean_caption_text(text: str) -> str:
    text = re.sub(r"\s+", " ", text).strip()
    return text.strip("，。！？、；：,.!?;:")


def split_sentence_clauses(text: str) -> list[str]:
    parts = [p.strip() for p in re.split(r"[，。！？；：、]+", text) if p.strip()]
    merged: list[str] = []
    for p in parts:
        if merged and len(merged[-1]) + len(p) <= 13:
            merged[-1] = f"{merged[-1]}，{p}"
        else:
            merged.append(p)
    return merged or [clean_caption_text(text)]


def extract_subtitles(
    word_ts_path: Path, timeline_path: Path, total_sec: float
) -> list[tuple[float, float, str]]:
    """优先从 word_timestamps.json 生成细粒度卡点字幕；缺失或结构不兼容时按 timeline.json 按句/分句切分。"""
    subs: list[tuple[float, float, str]] = []

    if word_ts_path.exists():
        raw = json.loads(word_ts_path.read_text(encoding="utf-8"))
        words: list[dict[str, Any]] = []
        if isinstance(raw, dict):
            if isinstance(raw.get("words"), list):
                words = raw["words"]
            elif isinstance(raw.get("segments"), list):
                for seg in raw["segments"]:
                    if isinstance(seg.get("words"), list):
                        words.extend(seg["words"])
        elif isinstance(raw, list):
            words = raw

        # 将词级时间戳聚合成 8~14 字的自然短语块（严守 sentence_index 边界），兼顾卡点精度与抖音竖屏阅读体验
        buf_text = ""
        buf_start: float | None = None
        buf_end: float = 0.0
        buf_sent: int | None = None
        for item in words:
            if not isinstance(item, dict):
                continue
            w = str(item.get("word", item.get("text", ""))).strip()
            if not w:
                continue
            st = float(item.get("start", item.get("a", 0.0)))
            ed = float(item.get("end", item.get("b", st + 0.15)))
            si = item.get("sentence_index")
            if buf_start is None:
                buf_start = st
                buf_sent = si
            gap = st - buf_end if buf_text else 0.0
            sent_changed = buf_sent is not None and si is not None and si != buf_sent
            should_flush = (
                bool(buf_text)
                and (
                    sent_changed
                    or gap >= 0.25
                    or len(buf_text) + len(w) > 14
                    or buf_text[-1] in "，。！？；：,.!?;"
                )
            )
            if should_flush:
                txt = clean_caption_text(buf_text)
                if txt and buf_end > buf_start:
                    subs.append((buf_start, buf_end, txt))
                buf_text = w
                buf_start = st
                buf_end = max(ed, st + 0.12)
                buf_sent = si
            else:
                buf_text += w
                buf_end = max(ed, st + 0.12)

        if buf_text and buf_start is not None:
            txt = clean_caption_text(buf_text)
            if txt and buf_end > buf_start:
                subs.append((buf_start, buf_end, txt))

    if not subs and timeline_path.exists():
        tl = json.loads(timeline_path.read_text(encoding="utf-8"))
        for s in tl.get("sentences", []):
            a = float(s["a"])
            b = float(s["b"])
            text = str(s.get("text", "")).strip()
            if not text or b <= a:
                continue
            clauses = split_sentence_clauses(text)
            total_chars = max(1, sum(len(c) for c in clauses))
            cur = a
            for idx, clause in enumerate(clauses):
                frac = len(clause) / total_chars
                nxt = b if idx == len(clauses) - 1 else cur + (b - a) * frac
                subs.append((cur, nxt, clause))
                cur = nxt

    # 严格去重叠与裁剪到 [0, total_sec]
    cleaned: list[tuple[float, float, str]] = []
    last_end = 0.0
    for a, b, txt in sorted(subs, key=lambda x: x[0]):
        a = max(last_end, min(a, total_sec - 0.08))
        b = min(total_sec, max(b, a + 0.12))
        if b - a < 0.08 or not txt:
            continue
        cleaned.append((a, b, txt))
        last_end = b
    return cleaned


def build_draft(
    video_path: Path,
    vo_path: Path,
    bgm_path: Path,
    word_ts_path: Path,
    timeline_path: Path,
    draft_root: Path,
    draft_name: str,
    bgm_volume: float = 0.12,
    vo_volume: float = 1.0,
    bundle_media: bool = False,
) -> Path:
    for label, p in [("视频轨", video_path), ("人声轨", vo_path), ("本地BGM", bgm_path)]:
        if not p.exists():
            raise FileNotFoundError(f"缺少{label}文件：{p}")

    draft_root.mkdir(parents=True, exist_ok=True)
    target_dir = draft_root / draft_name

    # 若目标目录存在旧草稿，pyJianYingDraft allow_replace=True 会覆盖
    folder = pyjy.DraftFolder(str(draft_root))
    script = folder.create_draft(
        draft_name,
        1080,
        1920,
        fps=60,
        allow_replace=True,
    )

    # 若开启 bundle_media，将本地素材复制到草稿 Resources/ 目录，确保 100% 自包含
    if bundle_media:
        res_dir = target_dir / "Resources"
        res_dir.mkdir(parents=True, exist_ok=True)
        local_video = res_dir / video_path.name
        local_vo = res_dir / vo_path.name
        local_bgm = res_dir / bgm_path.name
        shutil.copy2(video_path, local_video)
        shutil.copy2(vo_path, local_vo)
        shutil.copy2(bgm_path, local_bgm)
        video_use, vo_use, bgm_use = local_video, local_vo, local_bgm
    else:
        video_use = video_path.resolve()
        vo_use = vo_path.resolve()
        bgm_use = bgm_path.resolve()

    vid_dur = probe_duration_sec(video_use)
    vo_dur = probe_duration_sec(vo_use)
    bgm_dur = probe_duration_sec(bgm_use)

    vid_us = sec_to_us(vid_dur)
    vo_us = min(sec_to_us(vo_dur), vid_us)
    bgm_us = min(sec_to_us(bgm_dur), vid_us)

    # pyJianYingDraft 0.3.1 建轨 API：script.append_track(pyjy.TrackSpec(...))
    script.append_track(pyjy.TrackSpec(pyjy.TrackType.video, "主画面"))
    script.append_track(pyjy.TrackSpec(pyjy.TrackType.audio, "人声轨"))
    script.append_track(pyjy.TrackSpec(pyjy.TrackType.audio, "本地BGM"))
    script.append_track(pyjy.TrackSpec(pyjy.TrackType.text, "卡点字幕"))

    # 1. 视频轨
    vid_mat = pyjy.VideoMaterial(str(video_use))
    vid_dur_use = min(vid_us, vid_mat.duration)
    vid_seg = pyjy.VideoSegment(
        vid_mat,
        pyjy.Timerange(0, vid_dur_use),
        source_timerange=pyjy.Timerange(0, vid_dur_use),
        volume=0.0,
    )
    script.add_segment(vid_seg, "主画面")

    # 2. 人声轨
    vo_mat = pyjy.AudioMaterial(str(vo_use))
    vo_dur_use = min(vo_us, vo_mat.duration)
    vo_seg = pyjy.AudioSegment(
        vo_mat,
        pyjy.Timerange(0, vo_dur_use),
        source_timerange=pyjy.Timerange(0, vo_dur_use),
        volume=vo_volume,
    )
    script.add_segment(vo_seg, "人声轨")

    # 3. 本地 BGM 轨
    bgm_mat = pyjy.AudioMaterial(str(bgm_use))
    bgm_dur_use = min(bgm_us, bgm_mat.duration)
    bgm_seg = pyjy.AudioSegment(
        bgm_mat,
        pyjy.Timerange(0, bgm_dur_use),
        source_timerange=pyjy.Timerange(0, bgm_dur_use),
        volume=bgm_volume,
    )
    bgm_seg.add_fade("0.4s", "0.4s")
    script.add_segment(bgm_seg, "本地BGM")

    # 4. 本地卡点字幕轨（位于抖音安全区上方，距底 >= 400px，约 transform_y=-0.56）
    subs = extract_subtitles(word_ts_path, timeline_path, vid_dur)
    for a, b, txt in subs:
        st_us = sec_to_us(a)
        du_us = max(80_000, sec_to_us(b - a))
        if st_us + du_us > vid_dur_use:
            du_us = max(80_000, vid_dur_use - st_us)
        if st_us >= vid_dur_use:
            break
        tseg = pyjy.TextSegment(
            txt,
            pyjy.Timerange(st_us, du_us),
            style=pyjy.TextStyle(
                size=7.5,
                bold=True,
                color=(1.0, 0.98, 0.92),
                align=1,
                auto_wrapping=True,
                max_line_width=0.76,
            ),
            border=pyjy.TextBorder(alpha=1.0, color=(0.03, 0.06, 0.12), width=36.0),
            background=pyjy.TextBackground(
                color="#060D1A",
                style=1,
                alpha=0.78,
                round_radius=0.18,
                height=0.18,
                width=0.16,
            ),
            clip_settings=pyjy.ClipSettings(transform_y=-0.56),
        )
        script.add_segment(tseg, "卡点字幕")

    script.save()

    # 校验 draft_content.json 与 draft_meta_info.json 均为合法 JSON
    content_json = target_dir / "draft_content.json"
    meta_json = target_dir / "draft_meta_info.json"
    for jp in (content_json, meta_json):
        if not jp.exists():
            raise FileNotFoundError(f"剪映草稿缺少核心文件：{jp}")
        json.loads(jp.read_text(encoding="utf-8"))

    print(
        f"[ok] 剪映草稿生成完成：{target_dir}\n"
        f"     视频轨={video_use} ({vid_dur:.2f}s)\n"
        f"     人声轨={vo_use} ({vo_dur:.2f}s)\n"
        f"     BGM轨={bgm_use} (vol={bgm_volume})\n"
        f"     字幕段={len(subs)} 条"
    )
    return target_dir


def main() -> None:
    ap = argparse.ArgumentParser(description="生成 pilot_013_cinema 多轨本地剪映草稿")
    ap.add_argument("--video", type=Path, default=DEFAULT_VIDEO)
    ap.add_argument("--vo", type=Path, default=DEFAULT_VO)
    ap.add_argument("--bgm", type=Path, default=DEFAULT_BGM)
    ap.add_argument("--word-ts", type=Path, default=DEFAULT_WORD_TS)
    ap.add_argument("--timeline", type=Path, default=DEFAULT_TIMELINE)
    ap.add_argument("--draft-root", type=Path, default=DEFAULT_DRAFT_ROOT)
    ap.add_argument("--draft-name", type=str, default=DEFAULT_DRAFT_NAME)
    ap.add_argument("--bgm-vol", type=float, default=0.12)
    ap.add_argument("--bundle", action="store_true", help="将媒体复制到草稿 Resources/ 目录")
    args = ap.parse_args()

    build_draft(
        video_path=args.video,
        vo_path=args.vo,
        bgm_path=args.bgm,
        word_ts_path=args.word_ts,
        timeline_path=args.timeline,
        draft_root=args.draft_root,
        draft_name=args.draft_name,
        bgm_volume=args.bgm_vol,
        bundle_media=args.bundle,
    )


if __name__ == "__main__":
    main()
