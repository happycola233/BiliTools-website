export const repositoryUrl = 'https://github.com/happycola233/BiliTools';
export const latestReleasePage = `${repositoryUrl}/releases/latest`;
const latestReleaseApi = 'https://api.github.com/repos/happycola233/BiliTools/releases/latest';
const mirrorBase = 'https://files.happycola.top/bilitools/';
const apkPattern = /^BiliTools-([\w.+-]+)-(arm64-v8a|armeabi-v7a|universal|x86|x86_64)\.apk$/;

export const defaultArchitecture = 'arm64-v8a';

export function formatPackageSize(bytes) {
  return `${(bytes / 1024 ** 2).toFixed(1)} MiB`;
}

/**
 * 发布日期按页面语言显示，例如「2026 年 10 月 15 日」或「October 15, 2026」。
 * Intl 的中文结果是「2026年10月15日」，按中文排版习惯在数字与汉字之间补上空格。
 */
export function formatReleaseDate(isoDate, locale) {
  return new Intl.DateTimeFormat(locale, { year: 'numeric', month: 'long', day: 'numeric' })
    .format(new Date(isoDate))
    .replace(/(?<=\d)(?=\p{Script=Han})|(?<=\p{Script=Han})(?=\d)/gu, ' ');
}

export function parseRelease(data) {
  // GitHub 响应是外部边界；仅将正式发行版和本仓库的已上传 APK 转为可点击链接。
  if (
    !data ||
    typeof data.tag_name !== 'string' ||
    !data.tag_name.trim() ||
    !Number.isFinite(Date.parse(data.published_at)) ||
    !Array.isArray(data.assets) ||
    data.draft !== false ||
    data.prerelease !== false
  )
    throw new Error('Invalid release metadata');

  // Android 发布流程要求标签、APK 版本一致。即使旧包误传到新版，也不提供下载。
  const tag = encodeURIComponent(data.tag_name);
  const packages = {};
  for (const asset of data.assets) {
    const match = typeof asset?.name === 'string' && asset.name.match(apkPattern);
    if (
      !match ||
      match[1] !== data.tag_name ||
      asset.state !== 'uploaded' ||
      !Number.isSafeInteger(asset.size) ||
      asset.size <= 0
    )
      continue;
    const downloadUrl = asset.browser_download_url;
    const filename = encodeURIComponent(asset.name);
    if (downloadUrl !== `${repositoryUrl}/releases/download/${tag}/${filename}`) continue;

    packages[match[2]] = {
      name: asset.name,
      size: asset.size,
      downloadUrl,
      mirrorUrl: `${mirrorBase}${filename}`,
    };
  }

  return {
    version: data.tag_name,
    publishedAt: data.published_at,
    url: `${repositoryUrl}/releases/tag/${tag}`,
    packages,
  };
}

export async function fetchLatestRelease(signal) {
  const response = await fetch(latestReleaseApi, {
    headers: { Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2026-03-10' },
    cache: 'no-store',
    signal,
  });
  if (!response.ok) throw new Error(`GitHub release request failed: ${response.status}`);
  return parseRelease(await response.json());
}

// OSS 可能晚于 GitHub 上架。用户选择备用线路时才检查这一个包，不下载正文。
export async function isMirrorReady(asset, signal) {
  const response = await fetch(asset.mirrorUrl, {
    method: 'HEAD',
    cache: 'no-store',
    redirect: 'error',
    signal,
  });
  return response.status === 200 && Number(response.headers.get('content-length')) === asset.size;
}
