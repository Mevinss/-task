/** Догадка о категории по названию. Общая для выписки и оплат с iPhone. */
export const SHOPS = [
  ['food', /magnum|магнум|\bsmall\b|galmart|ramstore|супермаркет|продукт|minimarket|минимаркет/i],
  ['cafe', /coffee|кофе|cafe|кафе|ресторан|restaurant|starbucks|burger|kfc|pizza|пицц|donerk|донер|wolt|glovo/i],
  ['bus', /yandex.?go|яндекс.?go|taxi|такси|indrive|onay|онай|avtobys|metro\b|метро\b/i],
  ['health', /аптека|apteka|pharma|фарм|clinic|клиник|стоматолог|invivo|olymp/i],
  ['subs', /netflix|spotify|apple\.com|itunes|google \*?|youtube|яндекс.?плюс|yandex.?plus|icloud/i],
  ['home', /коммунал|алсеко|alseco|энергосбыт|казахтелеком|beeline|билайн|kcell|activ\b|tele2|altel/i],
  ['clothes', /zara|h&m|lc waikiki|bershka|adidas|nike|uniqlo/i],
  ['fun', /kinopark|chaplin|кинотеатр|ticketon|steam/i],
  ['study', /университет|university|книг|book|meloman|coursera/i],
];

/** @param {string} title @returns {string | undefined} */
export const shopCategory = (title) => /** @type {[string, RegExp][]} */ (SHOPS).find(([, re]) => re.test(title))?.[0];
