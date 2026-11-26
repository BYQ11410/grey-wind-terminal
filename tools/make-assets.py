#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
生成本项目自带的几何素材与占位图（不含任何人物/版权素材）。

用法：
    python tools/make-assets.py [输出目录]
默认为 theme/assets.example/
"""
import math
import os
import random
import sys

from PIL import Image, ImageDraw, ImageFilter

OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(
    os.path.dirname(os.path.dirname(os.path.abspath(__file__))),
    "theme", "assets.example")

GOLD = (224, 183, 94, 255)
GOLD_DIM = (224, 183, 94, 150)
COOL = (176, 205, 235, 235)
COOL_DIM = (150, 180, 215, 120)
DEEP = (7, 11, 20)
PANEL = (11, 16, 32)
S = 4  # 超采样倍数


def canvas(size):
    img = Image.new("RGBA", (size * S, size * S), (0, 0, 0, 0))
    return img, ImageDraw.Draw(img)


def save(img, size, name):
    out = img.resize((size, size), Image.LANCZOS)
    path = os.path.join(OUT, name)
    out.save(path, "PNG", optimize=True)
    return path


def hexagon(d, cx, cy, r, width, color):
    pts = []
    for i in range(6):
        a = math.radians(60 * i - 90)
        pts.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    d.polygon(pts, outline=color, width=width)


def star(d, cx, cy, r_out, r_in, fill):
    pts = []
    for i in range(10):
        r = r_out if i % 2 == 0 else r_in
        a = math.radians(36 * i - 90)
        pts.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    d.polygon(pts, fill=fill)


# ---------------- 建议卡图标 ----------------
def icon_fleet(size=256):
    img, d = canvas(size)
    u = size * S / 100
    d.polygon([(50*u, 18*u), (72*u, 74*u), (50*u, 84*u), (28*u, 74*u)], outline=GOLD, width=int(2.4*u))
    d.line([(50*u, 26*u), (50*u, 76*u)], fill=GOLD_DIM, width=int(1.6*u))
    d.line([(34*u, 52*u), (16*u, 68*u)], fill=COOL, width=int(2.2*u))
    d.line([(66*u, 52*u), (84*u, 68*u)], fill=COOL, width=int(2.2*u))
    for x in (42, 50, 58):
        d.ellipse([(x*u-2.4*u, 84*u), (x*u+2.4*u, 88.8*u)], fill=COOL)
    return save(img, size, "suggestion-card1.png")


def icon_planet(size=256):
    img, d = canvas(size)
    u = size * S / 100
    d.ellipse([(30*u, 30*u), (70*u, 70*u)], outline=GOLD, width=int(2.4*u))
    d.ellipse([(12*u, 44*u), (88*u, 56*u)], outline=COOL, width=int(2.0*u))
    d.arc([(38*u, 30*u), (62*u, 70*u)], 90, 270, fill=GOLD_DIM, width=int(1.4*u))
    d.line([(30*u, 50*u), (70*u, 50*u)], fill=GOLD_DIM, width=int(1.2*u))
    d.ellipse([(80*u, 20*u), (88*u, 28*u)], outline=COOL, width=int(1.6*u))
    return save(img, size, "suggestion-card2.png")


def icon_tech(size=256):
    img, d = canvas(size)
    u = size * S / 100
    hexagon(d, 50*u, 50*u, 30*u, int(2.2*u), GOLD)
    d.ellipse([(26*u, 38*u), (74*u, 62*u)], outline=COOL, width=int(1.8*u))
    d.ellipse([(38*u, 26*u), (62*u, 74*u)], outline=COOL_DIM, width=int(1.6*u))
    d.ellipse([(45*u, 45*u), (55*u, 55*u)], fill=GOLD)
    return save(img, size, "suggestion-card3.png")


def icon_diplomacy(size=256):
    img, d = canvas(size)
    u = size * S / 100
    d.polygon([(50*u, 16*u), (78*u, 28*u), (78*u, 54*u), (50*u, 84*u), (22*u, 54*u), (22*u, 28*u)],
              outline=GOLD, width=int(2.4*u))
    star(d, 50*u, 46*u, 13*u, 5.5*u, COOL)
    d.line([(22*u, 66*u), (36*u, 74*u)], fill=GOLD_DIM, width=int(2.0*u))
    d.line([(78*u, 66*u), (64*u, 74*u)], fill=GOLD_DIM, width=int(2.0*u))
    return save(img, size, "suggestion-card4.png")


def icon_project(size=128):
    img, d = canvas(size)
    u = size * S / 100
    hexagon(d, 50*u, 50*u, 32*u, int(3.4*u), GOLD)
    for i in range(3):
        a = math.radians(120 * i - 90)
        cx, cy = 50*u + 15*u * math.cos(a), 50*u + 15*u * math.sin(a)
        d.ellipse([cx-5*u, cy-5*u, cx+5*u, cy+5*u], fill=COOL)
    return save(img, size, "project-icon.png")


# ---------------- 装饰 ----------------
def deco_corner(size=512):
    img, d = canvas(size)
    u = size * S / 100
    d.line([(6*u, 30*u), (6*u, 6*u), (30*u, 6*u)], fill=GOLD, width=int(1.4*u))
    d.line([(70*u, 6*u), (94*u, 6*u), (94*u, 30*u)], fill=GOLD, width=int(1.4*u))
    d.line([(94*u, 70*u), (94*u, 94*u), (70*u, 94*u)], fill=GOLD, width=int(1.4*u))
    d.line([(30*u, 94*u), (6*u, 94*u), (6*u, 70*u)], fill=GOLD, width=int(1.4*u))
    d.line([(20*u, 50*u), (34*u, 50*u)], fill=COOL_DIM, width=int(1.0*u))
    d.line([(66*u, 50*u), (80*u, 50*u)], fill=COOL_DIM, width=int(1.0*u))
    return save(img, size, "deco-corner.png")


def deco_vertical(w=96, h=768):
    img = Image.new("RGBA", (w * S, h * S), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    u = w * S / 100
    d.line([(50*u, 4*u), (50*u, 60*u)], fill=GOLD, width=int(2.0*u))
    step = (h * S) / 9.0
    for i in range(7):
        y = step * (i + 1.2)
        long = i % 2 == 0
        half = (9 if long else 5) * u
        d.line([(50*u - half, y), (50*u + half, y)],
               fill=(GOLD if long else COOL_DIM), width=int((1.6 if long else 1.0) * u))
    d.ellipse([(50*u - 3*u, (h*S) - 6*u), (50*u + 3*u, (h*S))], fill=GOLD)
    out = img.resize((w, h), Image.LANCZOS)
    path = os.path.join(OUT, "deco-vertical.png")
    out.save(path, "PNG", optimize=True)
    return path


def deco_emblem(size=384):
    img, d = canvas(size)
    u = size * S / 100
    hexagon(d, 50*u, 54*u, 26*u, int(1.5*u), GOLD)
    d.arc([(4*u, 40*u), (40*u, 70*u)], 200, 340, fill=COOL, width=int(1.3*u))
    d.arc([(60*u, 40*u), (96*u, 70*u)], 200, 340, fill=COOL, width=int(1.3*u))
    star(d, 50*u, 54*u, 10*u, 4*u, GOLD_DIM)
    d.line([(26*u, 88*u), (74*u, 88*u)], fill=COOL_DIM, width=int(1.2*u))
    return save(img, size, "deco-emblem.png")


# ---------------- 占位图 ----------------
def placeholder_bg(w=1920, h=1080):
    im = Image.new("RGB", (w, h), DEEP)
    d = ImageDraw.Draw(im)
    for y in range(h):
        t = y / h
        d.line([(0, y), (w, y)], fill=(int(8 + 26*t*t), int(12 + 18*t*t), int(24 + 22*t*t)))
    glow = Image.new("RGB", (w, h), (0, 0, 0))
    gd = ImageDraw.Draw(glow)
    gd.ellipse([w*0.1, h*0.72, w*0.9, h*1.15], fill=(70, 48, 26))
    glow = glow.filter(ImageFilter.GaussianBlur(160))
    im = Image.blend(im, Image.blend(im, glow, 0.55), 0.75)
    d = ImageDraw.Draw(im)
    random.seed(20261126)
    for _ in range(420):
        x, y = random.randint(0, w-1), random.randint(0, int(h*0.72))
        a = random.randint(40, 150)
        d.point((x, y), fill=(a, a, int(a*0.9)))
    for i in range(28):
        bx = int(w * (i / 28) + random.randint(-14, 14))
        bw = random.randint(10, 34)
        bh = random.randint(40, 220)
        d.rectangle([bx, int(h*0.80) - bh, bx + bw, int(h*0.80)], fill=(6, 9, 16))
    im.save(os.path.join(OUT, "background.jpg"), quality=90)


def placeholder_face(size=800):
    im = Image.new("RGB", (size, size), DEEP)
    d = ImageDraw.Draw(im)
    for y in range(size):
        t = y / size
        d.line([(0, y), (size, y)], fill=(int(10+14*t), int(14+16*t), int(26+20*t)))
    cx, cy, r = size // 2, int(size * 0.42), int(size * 0.17)
    d.ellipse([cx-r, cy-r, cx+r, cy+r], fill=(38, 46, 66))
    d.polygon([(cx-int(r*1.7), size), (cx-int(r*0.75), int(cy+r*1.2)),
               (cx+int(r*0.75), int(cy+r*1.2)), (cx+int(r*1.7), size)], fill=(30, 37, 55))
    d.ellipse([cx-r, cy-r, cx+r, cy+r], outline=GOLD, width=max(2, size // 220))
    im.save(os.path.join(OUT, "banner-face.jpg"), quality=92)


def placeholder_avatar(size=256):
    im = Image.new("RGB", (size, size), PANEL)
    d = ImageDraw.Draw(im)
    c = size // 2
    d.ellipse([c-38, c-46, c+38, c+30], fill=(44, 54, 76))
    d.ellipse([c-58, c+18, c+58, c+120], fill=(34, 42, 62))
    d.ellipse([6, 6, size-7, size-7], outline=GOLD, width=2)
    im.save(os.path.join(OUT, "profile-avatar.jpg"), quality=92)


def main():
    os.makedirs(OUT, exist_ok=True)
    todo = [
        ("suggestion-card1.png", icon_fleet),
        ("suggestion-card2.png", icon_planet),
        ("suggestion-card3.png", icon_tech),
        ("suggestion-card4.png", icon_diplomacy),
        ("project-icon.png", icon_project),
        ("deco-corner.png", deco_corner),
        ("deco-vertical.png", lambda: deco_vertical()),
        ("deco-emblem.png", deco_emblem),
    ]
    for name, fn in todo:
        path = fn()
        print("  %-24s %6.1f KB" % (name, os.path.getsize(path) / 1024))
    for fn, name in ((placeholder_bg, "background.jpg"),
                     (placeholder_face, "banner-face.jpg"),
                     (placeholder_avatar, "profile-avatar.jpg")):
        fn()
        print("  %-24s %6.1f KB" % (name, os.path.getsize(os.path.join(OUT, name)) / 1024))
    print("完成 ->", OUT)


if __name__ == "__main__":
    main()
