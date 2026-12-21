"""
Builds public/topo/bogota.bin, the heightmap behind the home page dither banner.

Source: AWS Open Data "Terrain Tiles" (Terrarium encoding, zoom 11), which
mosaics SRTM and other public DEMs. Run from the repo root:

    python3 scripts/build_bogota_heightmap.py

Output format: little-endian uint16, row-major, WIDTH x HEIGHT, north up,
values are elevation in decimeters (meters * 10). Keep WIDTH, HEIGHT and the
bounding box in sync with src/components/dither/bogota.ts.
"""

import io
import math
import struct
import urllib.request

import numpy as np
from PIL import Image

ZOOM = 11
# Centered just west of La Candelaria so the Sabana sits left and the
# Eastern Hills (Monserrate, Guadalupe) run diagonally on the right.
CENTER_LAT = 4.62
CENTER_LON = -74.075
WIDTH_DEG = 0.34
WIDTH = 350
HEIGHT = 100
BLUR_SIGMA = 4.0  # in source pixels, removes DEM speckle before contouring


def tile_xy(lat: float, lon: float, zoom: int) -> tuple[float, float]:
    n = 2**zoom
    x = (lon + 180) / 360 * n
    lat_r = math.radians(lat)
    y = (1 - math.log(math.tan(lat_r) + 1 / math.cos(lat_r)) / math.pi) / 2 * n
    return x, y


def gaussian_blur(a: np.ndarray, sigma: float) -> np.ndarray:
    r = int(sigma * 3)
    x = np.arange(-r, r + 1)
    k = np.exp(-(x**2) / (2 * sigma * sigma))
    k /= k.sum()
    a = np.pad(a, r, mode="edge")
    a = np.apply_along_axis(lambda m: np.convolve(m, k, "valid"), 1, a)
    return np.apply_along_axis(lambda m: np.convolve(m, k, "valid"), 0, a)


def main() -> None:
    # Near the equator degrees are ~square, so height in degrees follows the aspect.
    height_deg = WIDTH_DEG * HEIGHT / WIDTH
    north, south = CENTER_LAT + height_deg / 2, CENTER_LAT - height_deg / 2
    west, east = CENTER_LON - WIDTH_DEG / 2, CENTER_LON + WIDTH_DEG / 2
    # Pad by the blur radius so edges are not smeared with replicated pixels.
    x0, y0 = tile_xy(north, west, ZOOM)
    x1, y1 = tile_xy(south, east, ZOOM)
    pad = BLUR_SIGMA * 3 / 256
    tx = range(int(x0 - pad), int(x1 + pad) + 1)
    ty = range(int(y0 - pad), int(y1 + pad) + 1)

    mosaic = np.zeros((len(ty) * 256, len(tx) * 256), dtype=np.float64)
    for i, x in enumerate(tx):
        for j, y in enumerate(ty):
            url = f"https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{ZOOM}/{x}/{y}.png"
            with urllib.request.urlopen(url, timeout=30) as res:
                rgb = np.asarray(Image.open(io.BytesIO(res.read())).convert("RGB")).astype(np.float64)
            mosaic[j * 256 : (j + 1) * 256, i * 256 : (i + 1) * 256] = (
                rgb[..., 0] * 256 + rgb[..., 1] + rgb[..., 2] / 256 - 32768
            )

    mosaic = gaussian_blur(mosaic, BLUR_SIGMA)
    left = (x0 - tx[0]) * 256
    top = (y0 - ty[0]) * 256
    right = (x1 - tx[0]) * 256
    bottom = (y1 - ty[0]) * 256
    crop = Image.fromarray(mosaic.astype(np.float32)).resize(
        (WIDTH, HEIGHT), Image.BILINEAR, box=(left, top, right, bottom)
    )
    decimeters = np.clip(np.asarray(crop) * 10, 0, 65535).astype("<u2")
    with open("public/topo/bogota.bin", "wb") as f:
        f.write(decimeters.tobytes())
    print(f"wrote {WIDTH}x{HEIGHT}, {decimeters.min() / 10:.0f}-{decimeters.max() / 10:.0f} m")


if __name__ == "__main__":
    main()
