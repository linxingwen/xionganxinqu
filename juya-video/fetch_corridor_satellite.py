"""从 EOX s2cloudless-2025 (Sentinel-2 无云镶嵌) 下载京雄快线全走廊 z=11 瓦片并拼接。

覆盖瓦片：z=11, x=1680..1689 (10 列), y=773..783 (11 行)，总计 110 张瓦片 (2560x2816)。
等价 z=12 单位坐标：x0=3360, y0=1546, tw=20, th=22（与 newarea_wide.jpg 完全同一 Web Mercator 投影）。
"""

import concurrent.futures
import json
import urllib.request
from pathlib import Path

from PIL import Image

BASE = Path(__file__).resolve().parent
SAT_DIR = BASE / "assets" / "satellite"
TILES_DIR = SAT_DIR / "tiles"
OUT_JPG = SAT_DIR / "jingxiong_corridor.jpg"
OUT_META = SAT_DIR / "jingxiong_corridor_meta.json"

Z = 11
X0, X1 = 1680, 1689
Y0, Y1 = 773, 783
TW = X1 - X0 + 1
TH = Y1 - Y0 + 1
TILE_URL = "https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless-2025_3857/default/GoogleMapsCompatible/{z}/{y}/{x}.jpg"


def fetch_tile(coord: tuple[int, int]) -> tuple[int, int, str]:
    x, y = coord
    out = TILES_DIR / f"{Z}_{x}_{y}.jpg"
    if out.exists() and out.stat().st_size > 1000:
        return x, y, "cached"
    url = TILE_URL.format(z=Z, x=x, y=y)
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
    with urllib.request.urlopen(req, timeout=30) as resp:
        data = resp.read()
    if len(data) < 500:
        raise RuntimeError(f"Tile {Z}/{x}/{y} too small ({len(data)} bytes)")
    out.write_bytes(data)
    return x, y, "downloaded"


def main() -> None:
    TILES_DIR.mkdir(parents=True, exist_ok=True)
    coords = [(x, y) for x in range(X0, X1 + 1) for y in range(Y0, Y1 + 1)]
    cached = 0
    downloaded = 0
    failed = []

    with concurrent.futures.ThreadPoolExecutor(max_workers=10) as pool:
        futs = {pool.submit(fetch_tile, c): c for c in coords}
        for fut in concurrent.futures.as_completed(futs):
            c = futs[fut]
            try:
                _, _, status = fut.result()
                if status == "cached":
                    cached += 1
                else:
                    downloaded += 1
            except Exception as exc:
                failed.append((c, str(exc)))

    if len(failed) > len(coords) * 0.1:
        raise RuntimeError(f"Too many failed tiles ({len(failed)}/{len(coords)}): {failed[:5]}")
    if failed:
        print(f"Warning: {len(failed)} failed tiles: {failed}")

    canvas = Image.new("RGB", (TW * 256, TH * 256), (8, 14, 24))
    for x in range(X0, X1 + 1):
        for y in range(Y0, Y1 + 1):
            fp = TILES_DIR / f"{Z}_{x}_{y}.jpg"
            if fp.exists():
                with Image.open(fp) as im:
                    canvas.paste(im.convert("RGB"), ((x - X0) * 256, (y - Y0) * 256))

    canvas.save(OUT_JPG, "JPEG", quality=92, optimize=True)
    meta = {
        "layer": "s2cloudless-2025_3857",
        "z": Z,
        "x0": X0,
        "x1": X1,
        "y0": Y0,
        "y1": Y1,
        "tw": TW,
        "th": TH,
        "width": TW * 256,
        "height": TH * 256,
        "z12_equiv": {
            "x0": X0 * 2,
            "y0": Y0 * 2,
            "tw": TW * 2,
            "th": TH * 2,
        },
        "cached": cached,
        "downloaded": downloaded,
        "failed": len(failed),
    }
    OUT_META.write_text(json.dumps(meta, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"Saved {OUT_JPG} ({meta['width']}x{meta['height']}, cached={cached}, downloaded={downloaded}, failed={len(failed)})")


if __name__ == "__main__":
    main()
