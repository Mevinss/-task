"""Снимает экраны на придуманных данных. Из сети берётся только шрифт, настоящие записи не используются.

npx tsx docs/showcase/seed.ts > .showcase/seed.json
npm run dev
python docs/showcase/capture.py
"""
import json, os, sys
from playwright.sync_api import sync_playwright

BASE = os.environ.get('BASE', 'http://localhost:3000/')
RAW = '.showcase/raw'
DATA = json.load(open('.showcase/seed.json', encoding='utf-8'))
KEY = 'zenith_planner_app_state_v1_'
os.makedirs(RAW, exist_ok=True)


def weather(route):
    url, w = route.request.url, DATA['weather']
    past = 'past_days' in url
    body = (w['airPast'] if past else w['air']) if 'air-quality' in url else (w['past'] if past else w['now'])
    route.fulfill(json=body, headers={'Access-Control-Allow-Origin': '*'})


def page(browser, width, height, dark=False, scale=2):
    ctx = browser.new_context(viewport={'width': width, 'height': height}, device_scale_factor=scale, locale='ru-RU', timezone_id='Asia/Almaty', color_scheme='dark' if dark else 'light')
    ctx.route(lambda u: not u.startswith(BASE) and u.startswith('http') and 'fonts.g' not in u, lambda r: r.abort())
    ctx.route('**/*open-meteo.com/**', weather)
    app = json.loads(json.dumps(DATA['app']))
    app['settings']['theme'] = 'dark' if dark else 'light'
    values = {KEY + k: json.dumps(v, ensure_ascii=False) for k, v in app.items()}
    ctx.add_init_script('if(!sessionStorage.seeded){const v=%s;for(const k in v)localStorage.setItem(k,v[k]);sessionStorage.seeded=1}' % json.dumps(values, ensure_ascii=False))
    pg = ctx.new_page()
    pg.clock.set_fixed_time(DATA['now'] + '+05:00')
    pg.on('pageerror', lambda e: print('ОШИБКА СТРАНИЦЫ', e))
    pg.goto(BASE)
    pg.wait_for_timeout(1500)
    return pg


def go(pg, name):
    pg.evaluate("n=>[...document.querySelectorAll('button')].find(b=>b.textContent.trim()===n).click()", name)
    pg.wait_for_timeout(900)


def shot(pg, name):
    pg.screenshot(path=f'{RAW}/{name}.png')
    print('ok', name)


with sync_playwright() as p:
    b = p.chromium.launch()
    for dark in (False, True):
        pg, end = page(b, 393, 852, dark), '_dark' if dark else ''
        shot(pg, 's_today' + end)
        for name, button in [('calendar', 'Календарь'), ('finance', 'Финансы'), ('mood', 'Эмоции'), ('habits', 'Цели и привычки'), ('stats', 'Статистика')]:
            go(pg, button)
            shot(pg, f's_{name}{end}')
        go(pg, 'Эмоции')
        pg.evaluate("document.querySelector('[aria-labelledby=mood-weather]').scrollIntoView();document.querySelector('[aria-labelledby=mood-weather]').closest('.overflow-y-auto').scrollBy(0,-20)")
        pg.wait_for_timeout(600)
        shot(pg, 's_moodweather' + end)
        pg.context.close()
        pg = page(b, 1440, 900, dark, 1.5)
        for name, button in [('today', 'Сегодня'), ('finance', 'Финансы'), ('calendar', 'Календарь')]:
            go(pg, button)
            shot(pg, f'd_{name}{end}')
        pg.context.close()

    meta = {}

    def flow(fid, title, frames):
        pg, files = page(b, 393, 852), []
        for i, (caption, step) in enumerate(frames):
            step(pg)
            pg.wait_for_timeout(700)
            files.append({'file': f'flow_{fid}_{i}.png', 'caption': caption})
            pg.screenshot(path=f"{RAW}/{files[-1]['file']}")
        meta[fid] = {'title': title, 'frames': files}
        pg.context.close()
        print('ok', fid)

    def press(pg, *keys):
        for k in keys:
            pg.get_by_role('button', name=k, exact=True).click()

    flow('expense', 'Записать трату', [
        ('Сколько осталось до конца месяца', lambda pg: go(pg, 'Финансы')),
        ('Плюс внизу открывает запись', lambda pg: pg.locator('nav button:visible').nth(2).click()),
        ('Сумма', lambda pg: press(pg, '1', '9', '0', '0')),
        ('Категория', lambda pg: press(pg, 'Кафе')),
        ('Остаток сразу пересчитан', lambda pg: press(pg, 'Сохранить')),
    ])
    flow('mood', 'Отметить настроение', [
        ('Погода, воздух и вопрос дня', lambda pg: None),
        ('Десять видов погоды внутри', lambda pg: press(pg, 'Отметить')),
        ('Одно касание, и день отмечен', lambda pg: press(pg, 'Радость')),
        ('Месяц целиком', lambda pg: go(pg, 'Эмоции')),
        ('Совпадает ли с погодой', lambda pg: pg.evaluate("document.querySelector('[aria-labelledby=mood-weather]').scrollIntoView();document.querySelector('[aria-labelledby=mood-weather]').closest('.overflow-y-auto').scrollBy(0,-20)")),
    ])
    json.dump(meta, open(f'{RAW}/meta.json', 'w', encoding='utf-8'), ensure_ascii=False)
    b.close()
