"""《小刺猬与暖围巾》逐帧合成渲染：PIL 合成 + ffmpeg 编码 H.264/AAC。

时间线完全来自 audio/fairy-tale/timeline.json（逐句实测时长），不硬编码总时长。
"""
from __future__ import annotations

import json
import math
import subprocess
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageEnhance, ImageFilter, ImageFont

ROOT = Path(__file__).resolve().parents[2]
ASSETS = ROOT / "assets" / "fairy-tale"
AUDIO = ROOT / "audio" / "fairy-tale"
OUT = ROOT / "renders" / "fairy-tale.mp4"
FFMPEG = ROOT / "node_modules" / "ffmpeg-static" / "ffmpeg.exe"
FFPROBE = ROOT / "node_modules" / "ffprobe-static" / "bin" / "win32" / "x64" / "ffprobe.exe"

W, H, FPS = 1280, 720, 30
FONT_PATH = r"C:\Windows\Fonts\msyhbd.ttc"

TIMELINE = json.loads((AUDIO / "timeline.json").read_text(encoding="utf-8"))
SHOTS = TIMELINE["shots"]
TOTAL = float(TIMELINE["totalDuration"])


# ---------------- 基础工具 ----------------
def clamp(x, lo=0.0, hi=1.0):
    return max(lo, min(hi, x))


def ease(x):
    x = clamp(x)
    return x * x * (3 - 2 * x)


def lerp(a, b, t):
    return a + (b - a) * t


def load_img(sub, name, mode="RGBA"):
    return Image.open(ASSETS / sub / name).convert(mode)


BG = {n: load_img("backgrounds", n, "RGB") for n in [
    "bg_orchard_day.png", "bg_forest_edge.png", "bg_forest_floor.png",
    "bg_forest_golden.png", "bg_dusk_wide.png",
]}
GG_HAPPY = load_img("characters", "guoguo_happy.png")
GG_GENTLE = load_img("characters", "guoguo_gentle.png")
LILI_SHY = load_img("characters", "lili_shy.png")
LILI_SOFT = load_img("characters", "lili_soft.png")
ACORN = load_img("props", "prop_acorn.png")
LEAF_PATH = load_img("props", "prop_leaf_path.png")

# 缓存缩放后的精灵
_SPRITE_CACHE = {}


def sprite(img, scale, flip=False, tint=None, alpha=1.0):
    key = (id(img), round(scale, 4), flip, tint, round(alpha, 3))
    hit = _SPRITE_CACHE.get(key)
    if hit is not None:
        return hit
    w = max(1, int(round(img.width * scale)))
    h = max(1, int(round(img.height * scale)))
    im = img.resize((w, h), Image.LANCZOS)
    if flip:
        im = im.transpose(Image.FLIP_LEFT_RIGHT)
    if tint:
        r, g, b, a = im.split()
        r = r.point(lambda v: min(255, int(v * tint[0])))
        g = g.point(lambda v: min(255, int(v * tint[1])))
        b = b.point(lambda v: min(255, int(v * tint[2])))
        im = Image.merge("RGBA", (r, g, b, a))
    if alpha < 1.0:
        a = im.getchannel("A").point(lambda v: int(v * alpha))
        im.putalpha(a)
    _SPRITE_CACHE[key] = im
    return im


def paste_center(frame, im, cx, cy):
    x = int(round(cx - im.width / 2))
    y = int(round(cy - im.height / 2))
    if x >= W or y >= H or x + im.width <= 0 or y + im.height <= 0:
        return
    frame.alpha_composite(im, (x, y))


def paste_feet(frame, im, cx, bottom):
    x = int(round(cx - im.width / 2))
    y = int(round(bottom - im.height))
    frame.alpha_composite(im, (x, y))


# 软阴影与光斑精灵
def make_radial(size, color, power=2.0):
    yy, xx = np.mgrid[0:size, 0:size].astype(np.float32)
    c = (size - 1) / 2
    d = np.sqrt((xx - c) ** 2 + (yy - c) ** 2) / c
    a = np.clip(1 - d, 0, 1) ** power
    arr = np.zeros((size, size, 4), dtype=np.uint8)
    arr[..., 0], arr[..., 1], arr[..., 2] = color
    arr[..., 3] = (a * 255).astype(np.uint8)
    return Image.fromarray(arr, "RGBA")


SHADOW = make_radial(240, (30, 18, 10), 1.8)
BOKEH = make_radial(96, (255, 214, 150), 1.5)
WARM = make_radial(760, (255, 186, 106), 2.2)

# 镜头：以 (cx, cy) 为中心缩放裁切背景
def camera(bg, zoom, cx, cy):
    zoom = max(1.0, zoom)
    cw, ch = W / zoom, H / zoom
    cx = clamp(cx, cw / 2, W - cw / 2)
    cy = clamp(cy, ch / 2, H - ch / 2)
    box = (cx - cw / 2, cy - ch / 2, cx + cw / 2, cy + ch / 2)
    return bg.resize((W, H), Image.BILINEAR, box=box)


def new_frame(bg):
    return bg.convert("RGBA")


def glow_overlay(frame, strength, color=(255, 196, 120)):
    if strength <= 0:
        return
    ov = WARM.copy()
    ov.putalpha(ov.getchannel("A").point(lambda v: int(v * strength)))
    frame.alpha_composite(ov, (0, -60))


def ambient(frame, t, seed=0, n=14, zone=(0, 0, W, 420), drift=26.0, size=0.30):
    """漂浮暖光尘，避免画面静止感。"""
    rng = np.random.default_rng(seed)
    for i in range(n):
        x0 = rng.uniform(zone[0], zone[2])
        y0 = rng.uniform(zone[1], zone[3])
        ph = rng.uniform(0, math.tau)
        sp = rng.uniform(0.25, 0.7)
        s = rng.uniform(0.5, 1.0) * size
        x = x0 + math.sin(t * sp + ph) * drift
        y = (y0 + t * (14 + 12 * sp)) % (zone[3] - zone[1]) + zone[1]
        pulse = 0.30 + 0.22 * math.sin(t * 1.6 + ph)
        im = sprite(BOKEH, s, alpha=clamp(pulse, 0.08, 0.55))
        paste_center(frame, im, x, y)


# ---------------- 字幕 ----------------
def split_subtitle(text):
    return [p.strip() for p in text.replace("\\N", "\n").split("\n") if p.strip()]


def render_subtitle_layer(text):
    lines = split_subtitle(text)
    font = ImageFont.truetype(FONT_PATH, 34)
    pad_x, pad_y, line_gap = 34, 16, 12
    widths, heights = [], []
    tmp = ImageDraw.Draw(Image.new("RGBA", (10, 10)))
    for ln in lines:
        b = tmp.textbbox((0, 0), ln, font=font, stroke_width=3)
        widths.append(b[2] - b[0])
        heights.append(b[3] - b[1])
    bw = max(widths) + pad_x * 2
    bh = sum(heights) + line_gap * (len(lines) - 1) + pad_y * 2
    layer = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    x0 = (W - bw) // 2
    y0 = H - 42 - bh
    bar = Image.new("RGBA", (int(bw) + 8, int(bh) + 8), (0, 0, 0, 0))
    bd = ImageDraw.Draw(bar)
    bd.rounded_rectangle([4, 4, bw + 4, bh + 4], radius=18, fill=(88, 54, 28, 158))
    layer.alpha_composite(bar.filter(ImageFilter.GaussianBlur(0.6)), (int(x0) - 4, int(y0) - 4))
    d = ImageDraw.Draw(layer)
    y = y0 + pad_y
    for ln, lw, lh in zip(lines, widths, heights):
        lx = x0 + (bw - lw) / 2
        d.text((lx, y), ln, font=font, fill=(255, 252, 246, 255), stroke_width=3,
               stroke_fill=(46, 29, 16, 255))
        y += lh + line_gap
    return layer


SUB_LAYERS = {s["shot"]: render_subtitle_layer(s["subtitle"]) for s in SHOTS}


def add_shadow(frame, cx, feet, width, alpha=0.38):
    im = sprite(SHADOW, width / SHADOW.width, alpha=alpha)
    paste_center(frame, im, cx, feet - 6)


def reveal_leaf_path(frame, frac, cx, cy, w=980, h=214, alpha=1.0, soft=120):
    """落叶小路按进度从左向右延展，右缘做柔和过渡。"""
    frac = clamp(frac)
    if frac <= 0:
        return
    strip = sprite(LEAF_PATH, 1.0)
    strip = strip.resize((w, h), Image.LANCZOS)
    rw = max(1, int(w * frac))
    part = strip.crop((0, 0, rw, h))
    if frac < 1.0:
        ramp = np.linspace(1.0, 0.0, min(soft, rw), dtype=np.float32)
        a = np.asarray(part.getchannel("A"), dtype=np.float32).copy()
        a[:, -len(ramp):] *= ramp[None, :]
        part.putalpha(Image.fromarray(a.astype(np.uint8), "L"))
    if alpha < 1.0:
        a = part.getchannel("A").point(lambda v: int(v * alpha))
        part.putalpha(a)
    x = int(cx - w / 2)
    y = int(cy - h / 2)
    frame.alpha_composite(part, (x, y))


# ---------------- 7 个镜头 ----------------
def scene1(t, p):
    frame = new_frame(camera(BG["bg_orchard_day.png"], 1.03 + 0.07 * ease(p), 640, 392))
    glow_overlay(frame, 0.10)
    ambient(frame, t, seed=11, n=16)
    run = ease(p / 0.62)
    x = lerp(-40, 500, run)
    bounce = abs(math.sin(t * 8.6)) * 16 * (1 - 0.55 * ease((p - 0.55) / 0.3))
    feet = 676 - bounce
    s = 0.93
    guoguo = sprite(GG_HAPPY, s, flip=True)
    add_shadow(frame, x, 676, 260, alpha=0.34)
    paste_feet(frame, guoguo, x, feet)
    # 怀里抱着的橡果，随着奔跑轻微上下晃动
    acorn = sprite(ACORN, 0.27, alpha=1.0)
    ar = math.sin(t * 1.5) * 5.0
    acorn = acorn.rotate(ar, resample=Image.BILINEAR)
    paste_center(frame, acorn, x + 32, feet - 146 + math.sin(t * 8.6) * 5)
    return frame


def scene2(t, p):
    frame = new_frame(camera(BG["bg_forest_edge.png"], 1.07 - 0.05 * ease(p), 630, 392))
    glow_overlay(frame, 0.06)
    ambient(frame, t, seed=22, n=12)
    # 果果在左，抱着橡果停下
    gx = 300
    add_shadow(frame, gx, 680, 250, alpha=0.34)
    paste_feet(frame, sprite(GG_GENTLE, 0.90, flip=True), gx, 680 + math.sin(t * 1.5) * 2)
    paste_center(frame, sprite(ACORN, 0.25), gx + 58, 680 - 128 + math.sin(t * 1.5) * 2)
    # 栗栗在右，后退并轻轻发抖
    step = ease(clamp(p / 0.75))
    lx = lerp(850, 950, step) + math.sin(t * 20.0) * 1.6 * (1 - 0.5 * p)
    add_shadow(frame, lx, 684, 210, alpha=0.34)
    paste_feet(frame, sprite(LILI_SHY, 0.90), lx, 684)
    return frame


def scene3(t, p):
    frame = new_frame(camera(BG["bg_forest_floor.png"], 1.0 + 0.08 * ease(p), 655, 396))
    glow_overlay(frame, 0.08)
    ambient(frame, t, seed=33, n=14)
    # 果果留在左侧，栗栗远远躲在右侧
    gx, lx = 240, 1090
    add_shadow(frame, gx, 676, 220, alpha=0.32)
    paste_feet(frame, sprite(GG_GENTLE, 0.84, flip=True), gx, 676 + math.sin(t * 1.2) * 1.5)
    add_shadow(frame, lx, 652, 180, alpha=0.30)
    paste_feet(frame, sprite(LILI_SOFT, 0.68), lx, 652 + math.sin(t * 1.1 + 1.3) * 1.5)
    # 落叶小路从果果脚边慢慢朝栗栗方向铺开
    reveal_leaf_path(frame, ease(clamp((p - 0.10) / 0.72)), 655, 612, 1000, 218, alpha=0.96)
    return frame


def scene4(t, p):
    frame = new_frame(camera(BG["bg_orchard_day.png"], 1.06 + 0.06 * ease(p), 650, 405))
    glow_overlay(frame, 0.10)
    ambient(frame, t, seed=44, n=13)
    reveal_leaf_path(frame, 1.0, 650, 616, 1000, 218, alpha=clamp(p / 0.12))
    gx = 352
    bob = math.sin(t * 1.6) * 2.5
    add_shadow(frame, gx, 680, 250, alpha=0.34)
    paste_feet(frame, sprite(GG_GENTLE, 0.90, flip=True), gx, 680 + bob)
    return frame


def scene5(t, p):
    frame = new_frame(camera(BG["bg_forest_floor.png"], 1.11 - 0.07 * ease(p), 640, 396))
    glow_overlay(frame, 0.09)
    ambient(frame, t, seed=55, n=12)
    reveal_leaf_path(frame, 1.0, 640, 618, 1000, 218, alpha=0.95)
    gx = 334
    add_shadow(frame, gx, 680, 230, alpha=0.34)
    paste_feet(frame, sprite(GG_GENTLE, 0.86, flip=True), gx + 8 * ease(p), 680 + math.sin(t * 1.5) * 2)
    # 栗栗小心地沿着落叶小路靠近
    s = ease(clamp(p / 0.82))
    lx = lerp(1010, 694, s)
    hop = abs(math.sin(t * 5.2)) * 5 * (1 - 0.6 * s)
    add_shadow(frame, lx, 682, 200, alpha=0.34)
    paste_feet(frame, sprite(LILI_SOFT, 0.86), lx, 682 - hop)
    return frame


def scene6(t, p):
    frame = new_frame(camera(BG["bg_forest_golden.png"], 1.14 - 0.07 * ease(p), 640, 388))
    glow_overlay(frame, 0.12 + 0.04 * math.sin(t * 1.4))
    ambient(frame, t, seed=66, n=15)
    reveal_leaf_path(frame, 1.0, 640, 622, 1020, 218, alpha=0.92)
    s = ease(clamp(p / 0.85))
    gx = lerp(494, 520, s)
    lx = lerp(802, 770, s)
    bob = math.sin(t * 1.5) * 2.5
    add_shadow(frame, gx, 680, 250, alpha=0.34)
    add_shadow(frame, lx, 682, 210, alpha=0.34)
    paste_feet(frame, sprite(GG_HAPPY, 0.92, flip=True), gx, 680 + bob)
    paste_feet(frame, sprite(LILI_SOFT, 0.92), lx, 682 - bob * 0.6)
    # 橡果放在两人中间，一起分享
    ax = (gx + lx) / 2
    paste_center(frame, sprite(BOKEH, 1.1, alpha=0.18 + 0.06 * math.sin(t * 2.0)), ax, 562)
    paste_center(frame, sprite(ACORN, 0.28), ax, 566 + math.sin(t * 2.1) * 4)
    return frame


def scene7(t, p):
    frame = new_frame(camera(BG["bg_dusk_wide.png"], 1.16 - 0.14 * ease(p), 632, 384))
    glow_overlay(frame, 0.10 + 0.04 * math.sin(t * 0.9))
    ambient(frame, t, seed=77, n=12, zone=(0, 60, W, 460), drift=34)
    s = ease(clamp(p / 0.9))
    gx = lerp(524, 566, s)
    lx = lerp(748, 690, s)
    feet = 498
    warm_tint = (0.82, 0.71, 0.62)
    add_shadow(frame, gx, feet, 116, alpha=0.26)
    add_shadow(frame, lx, feet, 100, alpha=0.26)
    paste_feet(frame, sprite(GG_GENTLE, 0.40, flip=True, tint=warm_tint), gx, feet + math.sin(t * 1.2) * 1.5)
    paste_feet(frame, sprite(LILI_SOFT, 0.42, tint=warm_tint), lx, feet + math.sin(t * 1.1 + 1.0) * 1.5)
    return frame


SCENES = [scene1, scene2, scene3, scene4, scene5, scene6, scene7]

CUTS = [(SHOTS[i]["end"] + SHOTS[i + 1]["start"]) / 2 for i in range(len(SHOTS) - 1)]
XFADE = 0.20


def shot_progress(i, t):
    sh = SHOTS[i]
    return clamp((t - sh["start"]) / sh["duration"])


def scene_at(i, t):
    return SCENES[i](t, shot_progress(i, t))


def frame_at(t):
    idx = 0
    for c in CUTS:
        if t >= c:
            idx += 1
    img = scene_at(idx, t)
    # 在句间停顿的中点做 0.20s 交叉淡化（完全落在无字幕停顿内）
    for i, c in enumerate(CUTS):
        if c - XFADE / 2 <= t < c + XFADE / 2:
            w = ease((t - (c - XFADE / 2)) / XFADE)
            a = scene_at(i, t).convert("RGB")
            b = scene_at(i + 1, t).convert("RGB")
            img = Image.blend(a, b, w).convert("RGBA")
            break
    # 字幕：仅在该句 [start, end] 内显示，短渐入渐出
    for sh in SHOTS:
        if sh["start"] <= t <= sh["end"]:
            a = min(clamp((t - sh["start"]) / 0.10), clamp((sh["end"] - t) / 0.12), 1.0)
            layer = SUB_LAYERS[sh["shot"]]
            if a < 1.0:
                layer = layer.copy()
                layer.putalpha(layer.getchannel("A").point(lambda v: int(v * a)))
            img.alpha_composite(layer)
            break
    return img.convert("RGB")


def save_stills():
    import os
    out_dir = Path(os.environ.get("TEMP", ".")) / "fairy-stills"
    out_dir.mkdir(parents=True, exist_ok=True)
    thumbs = []
    for i, sh in enumerate(SHOTS):
        t = sh["start"] + sh["duration"] * 0.55
        im = frame_at(t)
        im.save(out_dir / f"still_{i + 1}.png")
        thumbs.append(im.resize((426, 240), Image.LANCZOS))
    sheet = Image.new("RGB", (426 * 2, 240 * 4), (24, 18, 14))
    for i, th in enumerate(thumbs):
        sheet.paste(th, ((i % 2) * 426, (i // 2) * 240))
    sheet.save(out_dir / "sheet.png")
    print(f"[stills] {out_dir}")
    for i, sh in enumerate(SHOTS):
        print(f"  shot{i + 1} @ t={sh['start'] + sh['duration'] * 0.55:.2f}s")


def render_video():
    OUT.parent.mkdir(parents=True, exist_ok=True)
    total_frames = int(round(TOTAL * FPS))
    cmd = [
        str(FFMPEG), "-y", "-hide_banner", "-loglevel", "error",
        "-f", "rawvideo", "-vcodec", "rawvideo", "-pix_fmt", "rgb24",
        "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-",
        "-i", str(AUDIO / "full_mix.wav"),
        "-c:v", "libx264", "-preset", "medium", "-crf", "18",
        "-pix_fmt", "yuv420p", "-r", str(FPS),
        "-c:a", "aac", "-b:a", "192k", "-ar", "44100", "-ac", "2",
        "-movflags", "+faststart", "-shortest", str(OUT),
    ]
    log_path = Path(__file__).resolve().parent / "ffmpeg_render.log"
    with open(log_path, "wb") as log:
        proc = subprocess.Popen(cmd, stdin=subprocess.PIPE, stdout=subprocess.DEVNULL, stderr=log)
        try:
            for n in range(total_frames):
                t = n / FPS
                proc.stdin.write(frame_at(t).tobytes())
                if n % 150 == 0:
                    print(f"[render] {n}/{total_frames} frames ({t:.2f}s)", flush=True)
            proc.stdin.close()
        except BrokenPipeError:
            pass
        code = proc.wait()
    if code != 0:
        raise RuntimeError(f"ffmpeg 退出码 {code}，日志：{log_path}")
    if log_path.exists() and log_path.stat().st_size == 0:
        log_path.unlink()
    print(f"[render] 完成 {OUT}  frames={total_frames}")


if __name__ == "__main__":
    if "--stills" in sys.argv:
        save_stills()
    else:
        render_video()


