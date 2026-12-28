import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  defaultArchitecture,
  fetchLatestRelease,
  formatPackageSize,
  formatReleaseDate,
  isMirrorReady,
  latestReleasePage,
  parseRelease,
  repositoryUrl,
} from '../src/releases.js';
import { PAGES, loadLocale, renderPage } from './i18n-pages.mjs';

const websiteRoot = fileURLToPath(new URL('../', import.meta.url));

const architectures = ['arm64-v8a', 'armeabi-v7a', 'universal', 'x86', 'x86_64'];
function releaseFixture(version = 'v3.1') {
  return {
    tag_name: version,
    published_at: '2026-09-08T08:00:00Z',
    draft: false,
    prerelease: false,
    assets: architectures.map((architecture, index) => {
      const name = `BiliTools-${version}-${architecture}.apk`;
      return {
        name,
        size: 70_000_000 + index,
        state: 'uploaded',
        browser_download_url: `${repositoryUrl}/releases/download/${version}/${name}`,
      };
    }),
  };
}

test('a new release updates all five GitHub and mirror download links', () => {
  const release = parseRelease(releaseFixture());
  assert.equal(release.version, 'v3.1');
  assert.equal(release.url, `${repositoryUrl}/releases/tag/v3.1`);
  assert.deepEqual(Object.keys(release.packages), architectures);
  for (const [index, architecture] of architectures.entries()) {
    const asset = release.packages[architecture];
    assert.equal(asset.name, `BiliTools-v3.1-${architecture}.apk`);
    assert.equal(asset.size, 70_000_000 + index);
    assert.equal(asset.downloadUrl, `${repositoryUrl}/releases/download/v3.1/${asset.name}`);
    assert.equal(asset.mirrorUrl, `https://files.happycola.top/bilitools/${asset.name}`);
  }
});

test('excludes older filenames and assets linked to another release', () => {
  const data = releaseFixture();
  data.assets[0].name = 'BiliTools-v3.0-arm64-v8a.apk';
  data.assets[0].browser_download_url = `${repositoryUrl}/releases/download/v3.1/${data.assets[0].name}`;
  data.assets[1].browser_download_url = `${repositoryUrl}/releases/download/v3.0/${data.assets[1].name}`;
  assert.deepEqual(Object.keys(parseRelease(data).packages), architectures.slice(2));
});

test('missing architectures never inherit old release downloads', () => {
  const data = releaseFixture();
  data.assets = [data.assets[2]];
  assert.deepEqual(Object.keys(parseRelease(data).packages), ['universal']);
  data.assets = [];
  assert.deepEqual(parseRelease(data).packages, {});
});

test('ignores unfinished assets, other files, invalid sizes and external download URLs', () => {
  const data = releaseFixture();
  data.assets[0].state = 'starter';
  data.assets[1].size = -1;
  data.assets[2].browser_download_url = 'https://example.com/BiliTools-v3.1-universal.apk';
  data.assets[3].size = '74000000';
  data.assets.push(
    null,
    { name: 'checksums.txt' },
    {
      ...data.assets[4],
      name: 'AnotherApp-v3.1-arm64-v8a.apk',
    },
  );
  assert.deepEqual(Object.keys(parseRelease(data).packages), ['x86_64']);
});

test('rejects mismatched APK filenames and deceptive repository prefixes', () => {
  for (const url of [
    `${repositoryUrl}.example.com/releases/download/v3.1/BiliTools-v3.1-arm64-v8a.apk`,
    `${repositoryUrl}/releases/download/v3.1/BiliTools-v3.1-universal.apk`,
    'javascript:alert(1)',
  ]) {
    const data = releaseFixture();
    data.assets[0].browser_download_url = url;
    assert.equal(parseRelease(data).packages['arm64-v8a'], undefined);
  }
});

test('rejects malformed responses, draft releases and prereleases', () => {
  for (const data of [
    null,
    {},
    ...[
      { tag_name: '' },
      { published_at: 'invalid' },
      { assets: null },
      { draft: true },
      { prerelease: true },
    ].map((patch) => ({ ...releaseFixture(), ...patch })),
  ]) {
    assert.throws(() => parseRelease(data), /Invalid release metadata/);
  }
});

test('displays binary file sizes with matching MiB units', () => {
  assert.equal(formatPackageSize(70765340), '67.5 MiB');
  assert.equal(formatPackageSize(154047534), '146.9 MiB');
});

test('release dates keep a space between digits and Chinese characters', () => {
  // 取当天正午，避免运行环境的时区把日期推到前后一天。
  const date = '2026-11-05T12:00:00';
  assert.equal(formatReleaseDate(date, 'zh-CN'), '2026 年 11 月 5 日');
  assert.equal(formatReleaseDate(date, 'en'), 'November 5, 2026');
});

test('without JavaScript the only primary action opens GitHub latest, never a pinned APK', async () => {
  const template = await readFile(new URL('../index.html', import.meta.url), 'utf8');
  for (const { locale } of PAGES) {
    const html = renderPage(template, locale, loadLocale(websiteRoot, locale));
    assert.doesNotMatch(html, /\.apk\b|\/releases\/download\//i);
    const primary = html.match(/<a\b[^>]*data-download-link[^>]*>/)[0];
    assert.doesNotMatch(primary, /\bhref=/);
    assert.match(primary, /aria-disabled="true"/);
    const latest = html.match(/<a\b[^>]*data-release-page[^>]*>/)[0];
    assert.ok(latest.includes(`href="${latestReleasePage}"`));
    assert.doesNotMatch(latest, /\bhidden\b/);
    assert.match(
      html,
      new RegExp(`data-architecture="${defaultArchitecture}"\\s+aria-checked="true"`),
    );
  }
});

test('requests GitHub latest metadata without credentials and passes its abort signal', async (t) => {
  const controller = new AbortController();
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(url, 'https://api.github.com/repos/happycola233/BiliTools/releases/latest');
    assert.equal(options.headers.Accept, 'application/vnd.github+json');
    assert.equal(options.headers.Authorization, undefined);
    assert.equal(options.cache, 'no-store');
    assert.equal(options.signal, controller.signal);
    return Response.json(releaseFixture());
  });
  assert.equal((await fetchLatestRelease(controller.signal)).version, 'v3.1');
});

test('the mirror must serve the selected file with the exact GitHub size', async (t) => {
  const asset = parseRelease(releaseFixture()).packages[defaultArchitecture];
  const { signal } = new AbortController();
  for (const [status, length, expected] of [
    [200, asset.size, true],
    [404, asset.size, false],
    [200, asset.size - 1, false],
    [200, undefined, false],
  ]) {
    t.mock.method(globalThis, 'fetch', async (url, options) => {
      assert.equal(url, asset.mirrorUrl);
      assert.deepEqual(options, { method: 'HEAD', cache: 'no-store', redirect: 'error', signal });
      const headers = length ? { 'content-length': String(length) } : {};
      return new Response(null, { status, headers });
    });
    assert.equal(await isMirrorReady(asset, signal), expected);
    t.mock.restoreAll();
  }
});

test('HTTP errors, malformed JSON and unavailable networks reject for the UI to handle', async (t) => {
  for (const status of [403, 404, 429, 500]) {
    t.mock.method(globalThis, 'fetch', async () => new Response('{}', { status }));
    await assert.rejects(fetchLatestRelease(), new RegExp(String(status)));
    t.mock.restoreAll();
  }
  t.mock.method(globalThis, 'fetch', async () => new Response('<html>error</html>'));
  await assert.rejects(fetchLatestRelease(), SyntaxError);
  t.mock.restoreAll();
  t.mock.method(globalThis, 'fetch', async () => {
    throw new TypeError('Failed to fetch');
  });
  await assert.rejects(fetchLatestRelease(), /Failed to fetch/);
});
