# Данные на скриншотах

Все записи придуманы. Их создаёт [docs/showcase/seed.ts](showcase/seed.ts): дела, привычки, настроение, траты и даже погода. Дата на экранах тоже задана, 18 декабря 2026 года. Примеры сообщений боту в README написаны для описания.

Настоящие записи, выписки и аккаунты для картинок не использовались. При съёмке сеть закрыта: скрипт пропускает только шрифт.

## Переснять экраны

Нужны Python с пакетами `playwright` и `Pillow` и браузер Chromium (`playwright install chromium`).

```bash
mkdir -p .showcase
npx tsx docs/showcase/seed.ts > .showcase/seed.json
npm run dev                          # в другом терминале
python docs/showcase/capture.py      # снимки в .showcase/raw
python docs/showcase/build.py        # картинки в docs/assets
```

Подписи в анимациях рисуются шрифтом Segoe UI. Не на Windows укажи свой файл шрифта в переменной `FONT`.

## Внешние источники

| Что | Источник |
|---|---|
| Погода | [Open-Meteo](https://open-meteo.com/), бесплатно для некоммерческого использования |
| Качество воздуха | модель [CAMS](https://atmosphere.copernicus.eu/) через Open-Meteo |
| Шрифт | [Onest](https://fonts.google.com/specimen/Onest) |
| Иконки | [Lucide](https://lucide.dev/) |
