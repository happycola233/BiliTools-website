import { readFileSync } from 'node:fs';
import path from 'node:path';
import { latestReleasePage, repositoryUrl } from '../src/releases.js';
import { LOCALE_SCREEN_DIRS } from '../src/screens.js';

/**
 * 构建期多语言页面：根目录 index.html 是唯一的页面模板，`{{key}}` 占位符按 src/locales/*.json 渲染。
 * 中文页即 index.html 本身；en/index.html 只是入口占位文件，内容同样由模板渲染。
 * 两种语言都是完整的静态 HTML，关闭 JavaScript 后仍可阅读并前往 GitHub 最新发行版。
 */
export const PAGES = [
  { entry: 'index.html', locale: 'zh-CN', url: 'https://bilitools.happycola.top/' },
  { entry: 'en/index.html', locale: 'en', url: 'https://bilitools.happycola.top/en/' },
];

const PLACEHOLDER = /\{\{\s*([\w.-]+)\s*\}\}/g;

export function flattenMessages(messages, prefix = '') {
  return Object.entries(messages).reduce((flat, [key, value]) => {
    const name = prefix ? `${prefix}.${key}` : key;
    if (typeof value === 'string') flat[name] = value;
    else Object.assign(flat, flattenMessages(value, name));
    return flat;
  }, {});
}

export function loadLocale(root, locale) {
  return JSON.parse(readFileSync(path.join(root, 'src/locales', `${locale}.json`), 'utf8'));
}

/** 各语言页面分别声明自己的规范网址，下载入口始终指向最新正式版。 */
function derivedValues(locale) {
  const { url } = PAGES.find((page) => page.locale === locale);
  return {
    'release.latestUrl': latestReleasePage,
    'seo.canonical': url,
    'seo.zh': PAGES[0].url,
    'seo.en': PAGES[1].url,
    'seo.image': new URL(`/assets/share-${LOCALE_SCREEN_DIRS[locale]}.png`, url).href,
    'screens.dir': LOCALE_SCREEN_DIRS[locale],
  };
}

function softwareMetadata(values) {
  // JSON-LD 单独序列化，避免引号或 HTML 标签改变脚本内容。
  const software = {
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    name: 'BiliTools',
    url: values['seo.canonical'],
    description: values['meta.description'],
    image: values['seo.image'],
    applicationCategory: 'MultimediaApplication',
    operatingSystem: 'Android 10+',
    isAccessibleForFree: true,
    offers: { '@type': 'Offer', price: 0, priceCurrency: 'CNY' },
    license: `${repositoryUrl}/blob/main/LICENSE`,
    downloadUrl: latestReleasePage,
  };
  return JSON.stringify(software).replaceAll('<', '\\u003c');
}

export function renderPage(template, locale, messages) {
  // 文案只允许不带属性的行内标签（如 <br>、<strong>），因此可统一转义双引号，安全地放进属性值。
  const values = { ...flattenMessages(messages), ...derivedValues(locale) };
  return template.replace(PLACEHOLDER, (_match, key) => {
    if (key === 'seo.software') return softwareMetadata(values);
    if (!(key in values)) throw new Error(`[i18n] ${locale} 缺少文案：${key}`);
    return values[key].replaceAll('"', '&quot;');
  });
}

export function i18nPages() {
  let root;
  return {
    name: 'bilitools-i18n-pages',
    config(config) {
      root = path.resolve(config.root ?? process.cwd());
      return {
        build: {
          rolldownOptions: {
            input: Object.fromEntries(
              PAGES.map(({ entry, locale }) => [locale, path.join(root, entry)]),
            ),
          },
        },
      };
    },
    transformIndexHtml: {
      order: 'pre',
      handler(_html, context) {
        const entry = path.relative(root, context.filename).split(path.sep).join('/');
        const page = PAGES.find((candidate) => candidate.entry === entry);
        if (!page) return;
        const template = readFileSync(path.join(root, 'index.html'), 'utf8');
        return renderPage(template, page.locale, loadLocale(root, page.locale));
      },
    },
    configureServer(server) {
      // 文案改动后整页刷新；模板 index.html 由 Vite 自身监听并刷新所有页面。
      const localeDirectory = path.join(root, 'src/locales');
      server.watcher.add(localeDirectory);
      server.watcher.on('change', (file) => {
        if (path.dirname(file) === localeDirectory) server.ws.send({ type: 'full-reload' });
      });
    },
  };
}
