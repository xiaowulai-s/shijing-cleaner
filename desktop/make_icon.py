# -*- coding: utf-8 -*-
"""纯标准库 4x4 超采样生成品牌图标 icon.ico（256x256，PNG-in-ICO）。"""
import math, struct, zlib
from pathlib import Path

W = 256
SS = 4
N = W * SS  # 1024
S = N / 42.0
cx = cy = N / 2.0
r_rad = 13.0 * S
half = N / 2.0
ring_r = 10.5 * S
ring_w = 3.0 * S
ring_inner = ring_r - ring_w / 2.0
ring_outer = ring_r + ring_w / 2.0

star_pts = [
    (21 * S, 15.9 * S), (22.5 * S, 19.5 * S), (26.1 * S, 21 * S), (22.5 * S, 22.5 * S),
    (21 * S, 26.1 * S), (19.5 * S, 22.5 * S), (15.9 * S, 21 * S), (19.5 * S, 19.5 * S)
]

def in_round_rect(x, y):
    dx = abs(x - cx) - (half - r_rad)
    dy = abs(y - cy) - (half - r_rad)
    if dx <= 0 and dy <= 0:
        return True
    return math.hypot(max(dx, 0.0), max(dy, 0.0)) <= r_rad

def in_poly(px, py):
    inside = False
    j = 7
    for i in range(8):
        xi, yi = star_pts[i]
        xj, yj = star_pts[j]
        if ((yi > py) != (yj > py)) and (px < (xj - xi) * (py - yi) / (yj - yi) + xi):
            inside = not inside
        j = i
    return inside

raw = bytearray()
for py in range(W):
    raw.append(0)
    for px in range(W):
        ar = ag = ab = aa = 0
        for sy in range(SS):
            y = py * SS + sy + 0.5
            for sx in range(SS):
                x = px * SS + sx + 0.5
                if not in_round_rect(x, y):
                    continue
                t = (x + y) / (2.0 * N)
                r = 0x3B + (0x0C - 0x3B) * t
                g = 0xB8 + (0x5F - 0xB8) * t
                b = 0x93 + (0x4A - 0x93) * t
                dx, dy = x - cx, y - cy
                d = math.hypot(dx, dy)
                fg = False
                if ring_inner <= d <= ring_outer:
                    th = math.degrees(math.atan2(dy, dx))
                    if -90.0 <= th <= 152.0:
                        fg = True
                if not fg and in_poly(x, y):
                    fg = True
                if fg:
                    r, g, b = 244, 255, 250
                ar += r; ag += g; ab += b; aa += 255
        cnt = SS * SS
        raw.extend((int(round(ar / cnt)), int(round(ag / cnt)), int(round(ab / cnt)), int(round(aa / cnt))))

def chunk(tag, data):
    return struct.pack('>I', len(data)) + tag + data + struct.pack('>I', zlib.crc32(tag + data) & 0xffffffff)

png = b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', W, W, 8, 6, 0, 0, 0)) + chunk(b'IDAT', zlib.compress(bytes(raw), 9)) + chunk(b'IEND', b'')

ico = struct.pack('<HHH', 0, 1, 1) + struct.pack('<BBBBHHII', 0, 0, 0, 0, 1, 32, len(png), 22) + png
out_dir = Path('D:/Demo/text/shijing-cleaner/assets')
out_dir.mkdir(parents=True, exist_ok=True)
(out_dir / 'icon.ico').write_bytes(ico)
(out_dir / 'icon.png').write_bytes(png)
print('icon written:', len(ico), 'bytes')
