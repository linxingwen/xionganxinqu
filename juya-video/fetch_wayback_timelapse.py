"""从 Esri World Imagery Wayback 下载雄安启动区与容东片区 2017–2026 历史高清无云卫星镶嵌图。"""

import concurrent.futures
import json
import ssl
import time
import urllib.request
from io import BytesIO
from pathlib import Path

from PIL import Image

BASE = Path(__file__).resolve().parent
OUT_DIR = BASE / "assets" / "satellite" / "wayback"
TILES_DIR = OUT_DIR / "tiles"

URL_TMPL = "https://wayback.maptiles.arcgis.com/arcgis/rest/services/World_Imagery/WMTS/1.0.0/default028mm/MapServer/tile/{rid}/{z}/{y}/{x}"

WIDE_SPEC = {
    "z": 14,
    "x0": 13465,
    "x1": 13474,
    "y0": 6256,
    "y1": 6265,
}

ZOOM_SPEC = {
    "z": 15,
    "x0": 26934,
    "x1": 26940,
    "y0": 12516,
    "y1": 12523,
}

WIDE_SCENES = [
    ("wide_2017", "5205",  "2017-03-29"),
    ("wide_2019", "9598",  "2019-05-15"),
    ("wide_2020", "18289", "2020-07-01"),
    ("wide_2022", "13851", "2022-07-21"),
    ("wide_2023", "64776", "2023-08-31"),
    ("wide_2025", "48925", "2025-06-26"),
    ("wide_2026", "22869", "2026-03-26"),
]

ZOOM_SCENES = [
    ("zoom_2017", "5205",  "2017-03-29"),
    ("zoom_2026", "22869", "2026-03-26"),
]

CTX = ssl.create_default_context()


def fetch_one(task: tuple[str, str, int, int, int]) -> tuple[str, int, int, str]:
    name, rid, z, x, y = task
    tile_path = TILES_DIR / f"{rid}_{z}_{x}_{y}.jpg"
    if tile_path.exists() and tile_path.stat().st_size > 1000:
        return name, x, y, "cached"

    url = URL_TMPL.format(rid=rid, z=z, y=y, x=x)
    last_err = ""
    for attempt in range(3):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
            with urllib.request.urlopen(req, timeout=20, context=CTX) as resp:
                data = resp.read()
            if len(data) < 600:
                raise RuntimeError(f"tile too small: {len(data)}B")
            tile_path.write_bytes(data)
            return name, x, y, "downloaded"
        except Exception as exc:
            last_err = str(exc)
            time.sleep(0.4 * (attempt + 1))
    raise RuntimeError(f"Failed {name} ({rid}/{z}/{x}/{y}): {last_err}")


def stitch_scene(name: str, rid: str, label: str, spec: dict) -> dict:
    z = spec["z"]
    x0, x1 = spec["x0"], spec["x1"]
    y0, y1 = spec["y0"], spec["y1"]
    tw = x1 - x0 + 1
    th = y1 - y0 + 1
    canvas = Image.new("RGB", (tw * 256, th * 256), (8, 12, 20))
    for x in range(x0, x1 + 1):
        for y in range(y0, y1 + 1):
            fp = TILES_DIR / f"{rid}_{z}_{x}_{y}.jpg"
            with Image.open(fp) as im:
                canvas.paste(im.convert("RGB"), ((x - x0) * 256, (y - y0) * 256))
    out_jpg = OUT_DIR / f"{name}.jpg"
    canvas.save(out_jpg, "JPEG", quality=92, optimize=True)
    return {
        "name": name,
        "release_id": rid,
        "date": label,
        "z": z,
        "x0": x0,
        "y0": y0,
        "tw": tw,
        "th": th,
        "width": tw * 256,
        "height": th * 256,
        "file": f"{name}.jpg",
    }


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    TILES_DIR.mkdir(parents=True, exist_ok=True)

    tasks = []
    for name, rid, _ in WIDE_SCENES:
        for x in range(WIDE_SPEC["x0"], WIDE_SPEC["x1"] + 1):
            for y in range(WIDE_SPEC["y0"], WIDE_SPEC["y1"] + 1):
                tasks.append((name, rid, WIDE_SPEC["z"], x, y))
    for name, rid, _ in ZOOM_SCENES:
        for x in range(ZOOM_SPEC["x0"], ZOOM_SPEC["x1"] + 1):
            for y in range(ZOOM_SPEC["y0"], ZOOM_SPEC["y1"] + 1):
                tasks.append((name, rid, ZOOM_SPEC["z"], x, y))

    cached = 0
    downloaded = 0
    failed = []
    with concurrent.futures.ThreadPoolExecutor(max_workers=16) as pool:
        futs = [pool.submit(fetch_one, t) for t in tasks]
        for fut in concurrent.futures.as_completed(futs):
            try:
                _, _, _, st = fut.result()
                if st == "cached":
                    cached += 1
                else:
                    downloaded += 1
            except Exception as exc:
                failed.append(str(exc))

    if failed:
        raise RuntimeError(f"Tile failures ({len(failed)}/{len(tasks)}): {failed[:5]}")

    scenes = []
    for name, rid, label in WIDE_SCENES:
        scenes.append(stitch_scene(name, rid, label, WIDE_SPEC))
    for name, rid, label in ZOOM_SCENES:
        scenes.append(stitch_scene(name, rid, label, ZOOM_SPEC))

    meta = {
        "source": "Esri World Imagery Wayback",
        "wide": WIDE_SPEC,
        "zoom": ZOOM_SPEC,
        "scenes": scenes,
        "stats": {"total_tiles": len(tasks), "cached": cached, "downloaded": downloaded, "failed": 0},
    }
    (OUT_DIR / "meta.json").write_text(json.dumps(meta, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"All {len(scenes)} mosaics saved (tiles={len(tasks)}, cached={cached}, downloaded={downloaded}, failed=0)")


if __name__ == "__main__":
    main()
