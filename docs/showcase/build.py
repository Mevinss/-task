"""Собирает картинки README из снимков capture.py: рамки телефона, анимации и обложку."""
import base64, io, json, os
from PIL import Image, ImageDraw, ImageFont
from playwright.sync_api import sync_playwright

RAW, OUT = '.showcase/raw', 'docs/assets'
INK, FRAME, LINE, ACCENT = (18, 48, 71), (16, 27, 41), (208, 217, 226), (164, 148, 235)
os.makedirs(OUT, exist_ok=True)


def rounded(size, r):
    big = Image.new('L', (size[0] * 4, size[1] * 4), 0)
    ImageDraw.Draw(big).rounded_rectangle((0, 0, size[0] * 4 - 1, size[1] * 4 - 1), r * 4, fill=255)
    return big.resize(size, Image.LANCZOS)


def phone(path, w):
    img, b = Image.open(path).convert('RGB'), round(w * 0.022)
    h, r = round(w * img.height / img.width), round(w * 0.11)
    out = Image.new('RGBA', (w + 2 * b, h + 2 * b), (0, 0, 0, 0))
    out.paste(Image.new('RGB', out.size, FRAME), (0, 0), rounded(out.size, r + b))
    out.paste(img.resize((w, h), Image.LANCZOS), (b, b), rounded((w, h), r))
    return out


def stills():
    for n in ['today', 'finance', 'mood', 'moodweather', 'habits', 'stats']:
        phone(f'{RAW}/s_{n}.png', 560).save(f'{OUT}/{n}.webp', quality=86, method=6)
    for n in ['d_today', 'd_finance_dark']:
        img = Image.open(f'{RAW}/{n}.png').convert('RGB').resize((1600, 1000), Image.LANCZOS)
        img.putalpha(rounded(img.size, 18))
        img.save(f'{OUT}/{n[2:]}_desktop.webp', quality=86, method=6)


def gifs():
    font = lambda size: ImageFont.truetype(os.environ.get('FONT', 'C:/Windows/Fonts/segoeui.ttf'), size)
    for name, flow in json.load(open(f'{RAW}/meta.json', encoding='utf-8')).items():
        frames = []
        for i, f in enumerate(flow['frames']):
            ph = phone(f"{RAW}/{f['file']}", 300)
            base = Image.new('RGB', (360, ph.height + 74), 'white')
            base.paste(ph, ((360 - ph.width) // 2, 4), ph)
            d = ImageDraw.Draw(base)
            d.text((180, ph.height + 28), f['caption'], font=font(17), fill=INK, anchor='mm')
            for k in range(len(flow['frames'])):
                x = 180 + (k - (len(flow['frames']) - 1) / 2) * 16
                d.ellipse((x - 4, ph.height + 54, x + 4, ph.height + 62), fill=ACCENT if k == i else LINE)
            frames.append(base)
        pal = []
        for f in frames:
            # Мелкие яркие значки занимают мало места, поэтому в палитре даём им больше веса.
            hsv = f.convert('HSV')
            vivid = [p for p, s in zip(f.getdata(), hsv.getchannel('S').getdata()) if s > 110][::3]
            strip = Image.new('RGB', (f.width, f.height * 2 + len(vivid) * 3 // f.width + 1), 'white')
            strip.paste(f, (0, 0))
            strip.putdata(list(f.getdata()) + vivid * 3)
            pal.append(f.quantize(palette=strip.quantize(256, method=Image.MEDIANCUT, kmeans=2), dither=Image.NONE))
        pal[0].save(f'{OUT}/{name}.gif', save_all=True, append_images=pal[1:], duration=[2200] + [1800] * (len(pal) - 2) + [3000], loop=0, optimize=False, disposal=1)


def hero():
    def src(n):
        buf = io.BytesIO()
        phone(f'{RAW}/s_{n}.png', 620).save(buf, 'PNG')
        return 'data:image/png;base64,' + base64.b64encode(buf.getvalue()).decode()
    html = f'''<!doctype html><html lang="ru"><link href="https://fonts.googleapis.com/css2?family=Onest:wght@500;600&display=swap" rel="stylesheet">
<style>body{{margin:0;width:1280px;height:640px;overflow:hidden;position:relative;background:linear-gradient(#1f4a70,#6f97b8 62%,#d9cfc6);font-family:Onest;color:#fff}}
svg{{position:absolute;inset:0}} h1{{position:absolute;left:72px;top:112px;margin:0;font-size:136px;line-height:1;font-weight:600;letter-spacing:-.045em}}
p{{position:absolute;left:78px;top:272px;margin:0;width:470px;font-size:36px;line-height:1.25;font-weight:500;text-wrap:balance}}
img{{position:absolute;filter:drop-shadow(0 18px 30px rgba(10,25,40,.35))}}</style>
<svg viewBox="0 0 1280 640"><path fill="#55809f" d="M0 470 130 425 240 452 360 392 470 440 610 405 760 452 900 400 1060 448 1280 396V640H0z"/><path fill="#2f5d82" d="M0 540 150 492 290 528 430 470 560 520 720 486 880 535 1040 490 1280 528V640H0z"/><path fill="#16324b" d="M0 604 200 566 380 596 560 560 760 600 980 566 1280 598V640H0z"/></svg>
<h1>Noema</h1><p>Дела, деньги и настроение в одном дневнике</p>
<img src="{src('today')}" style="left:572px;top:136px;width:248px"><img src="{src('mood')}" style="left:988px;top:136px;width:248px"><img src="{src('finance')}" style="left:764px;top:58px;width:280px"></html>'''
    with sync_playwright() as p:
        b = p.chromium.launch()
        pg = b.new_page(viewport={'width': 1280, 'height': 640}, device_scale_factor=2)
        pg.set_content(html, wait_until='networkidle')
        pg.evaluate('document.fonts.ready')
        pg.screenshot(path='.showcase/hero.png')
        b.close()
    img = Image.open('.showcase/hero.png').convert('RGB').resize((1920, 960), Image.LANCZOS)
    img.save(f'{OUT}/hero.webp', quality=88, method=6)
    img.resize((1280, 640), Image.LANCZOS).save(f'{OUT}/social.png', optimize=True)


stills(); gifs(); hero()
for n in sorted(os.listdir(OUT)):
    print(n, os.path.getsize(f'{OUT}/{n}') // 1024, 'КБ')
