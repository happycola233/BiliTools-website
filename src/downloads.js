import {
  defaultArchitecture,
  fetchLatestRelease,
  formatPackageSize,
  formatReleaseDate,
  isMirrorReady,
  latestReleasePage,
} from './releases.js';
import { pageLocale, t } from './i18n.js';
import { createSplitButton } from './split-button.js';
import { finishSelectionColors } from './expressive-buttons.js';

const RECHECK_AFTER = 5 * 60 * 1000;

export function createDownloads() {
  const section = document.querySelector('#download');
  const menu = document.querySelector('#package-menu');
  const downloadGroup = section.querySelector('.split-button');
  const menuToggle = section.querySelector('.split-button-toggle');
  const choices = [...menu.querySelectorAll('[data-architecture]')];
  const splitButton = createSplitButton(menuToggle, menu);
  const info = section.querySelector('.release-info');
  const version = section.querySelector('[data-release-version]');
  const publishedDate = section.querySelector('[data-release-date]');
  const status = section.querySelector('[data-release-status]');
  const retry = section.querySelector('[data-release-retry]');
  const details = section.querySelector('.package-details');
  const packageSummary = section.querySelector('[data-package-summary]');
  const downloadLink = section.querySelector('[data-download-link]');
  const mirror = section.querySelector('[data-mirror-download]');
  const releaseActions = section.querySelector('.release-actions');
  const releasePage = section.querySelector('[data-release-page]');
  const releaseNotes = section.querySelector('[data-release-notes]');
  const lifecycle = new AbortController();
  const options = { signal: lifecycle.signal };
  let release;
  let checkedAt;
  let selectedArchitecture = defaultArchitecture;
  let mirrorCheck;

  function cancelMirrorCheck() {
    mirrorCheck?.abort();
    mirrorCheck = undefined;
    mirror.disabled = false;
    status.textContent = '';
  }

  function selectPackage(architecture) {
    cancelMirrorCheck();
    selectedArchitecture = architecture;
    const asset = release.packages[architecture];
    for (const choice of choices)
      choice.setAttribute('aria-checked', String(choice.dataset.architecture === architecture));
    finishSelectionColors(choices);
    packageSummary.textContent = `${architecture} · ${formatPackageSize(asset.size)}`;
    downloadLink.href = asset.downloadUrl;
    downloadLink.setAttribute('aria-label', t('downloadLabel', { name: asset.name }));
    downloadLink.removeAttribute('aria-disabled');
    mirror.setAttribute('aria-label', t('mirrorLabel', { name: asset.name }));
    details.hidden = false;
    menuToggle.disabled = false;
  }

  function renderRelease() {
    version.textContent = release.version;
    publishedDate.dateTime = release.publishedAt;
    publishedDate.textContent = formatReleaseDate(release.publishedAt, pageLocale);
    releaseNotes.href = release.url;
    info.hidden = false;
    for (const choice of choices) {
      const asset = release.packages[choice.dataset.architecture];
      const sizeLabel = choice.querySelector('[data-package-size]');
      choice.disabled = !asset;
      sizeLabel.textContent = asset ? formatPackageSize(asset.size) : t('packageNotProvided');
      sizeLabel.title = asset
        ? t('packageBytes', { size: asset.size.toLocaleString(pageLocale) })
        : '';
    }
    const available = choices.find((choice) => !choice.disabled);
    if (!available) return false;
    selectPackage(
      release.packages[selectedArchitecture]
        ? selectedArchitecture
        : available.dataset.architecture,
    );
    return true;
  }

  async function refreshRelease() {
    if (retry.disabled) return false;
    cancelMirrorCheck();
    release = undefined;
    // 重试或重新检查时立即撤掉旧地址，慢网、失败、无脚本都不提供固定版本的 APK。
    if (menu.matches(':popover-open')) menu.hidePopover();
    menuToggle.disabled = true;
    downloadLink.removeAttribute('href');
    downloadLink.removeAttribute('aria-label');
    downloadLink.setAttribute('aria-disabled', 'true');
    downloadGroup.hidden = false;
    releaseNotes.href = latestReleasePage;
    info.hidden = true;
    details.hidden = true;
    releaseActions.hidden = true;
    retry.disabled = true;
    status.textContent = t('releaseChecking');
    try {
      release = await fetchLatestRelease(
        AbortSignal.any([lifecycle.signal, AbortSignal.timeout(15000)]),
      );
      if (lifecycle.signal.aborted) return false;
      checkedAt = Date.now();
      if (renderRelease()) return true;
      status.textContent = t('releaseNoAssets');
    } catch {
      if (lifecycle.signal.aborted) return false;
      status.textContent = t('releaseFailed');
    } finally {
      retry.disabled = false;
    }
    downloadGroup.hidden = true;
    releaseActions.hidden = false;
    return false;
  }

  async function startDownload(event) {
    const useMirror = event.currentTarget === mirror;
    cancelMirrorCheck();
    // 刚查过版本时保持 GitHub 原生直链。久置页面先重新确认，不能擅自换架构下载。
    const needsRefresh = Date.now() - checkedAt >= RECHECK_AFTER;
    if (!useMirror && !needsRefresh) return;
    event.preventDefault();
    if (needsRefresh) {
      const requested = selectedArchitecture;
      if (!(await refreshRelease())) return;
      if (requested !== selectedArchitecture) {
        status.textContent = t('packageChanged');
        return;
      }
    }
    const asset = release.packages[selectedArchitecture];
    if (!useMirror) {
      location.assign(asset.downloadUrl);
      return;
    }

    const check = new AbortController();
    mirrorCheck = check;
    mirror.disabled = true;
    status.textContent = t('mirrorChecking');
    try {
      const ready = await isMirrorReady(
        asset,
        AbortSignal.any([check.signal, AbortSignal.timeout(8000)]),
      );
      if (check.signal.aborted) return;
      status.textContent = ready ? '' : t('mirrorUnavailable');
      if (ready) location.assign(asset.mirrorUrl);
    } catch {
      if (!check.signal.aborted) status.textContent = t('mirrorFailed');
    } finally {
      if (mirrorCheck === check) {
        mirrorCheck = undefined;
        mirror.disabled = false;
      }
    }
  }

  menu.addEventListener(
    'click',
    (event) => {
      const choice = event.target.closest('[data-architecture]');
      if (!choice || choice.disabled) return;
      selectPackage(choice.dataset.architecture);
      splitButton.close();
    },
    options,
  );
  // 脚本可用时优先让用户重新检查，静态页面则只显示 GitHub 最新版入口。
  releasePage.classList.replace('button-filled', 'button-text');
  releasePage.querySelector('span').textContent = t('openGitHub');
  retry.hidden = false;
  downloadLink.addEventListener('click', startDownload, options);
  mirror.addEventListener('click', startDownload, options);
  retry.addEventListener('click', refreshRelease, options);
  window.addEventListener(
    'pageshow',
    (event) => {
      if (event.persisted) void refreshRelease();
    },
    options,
  );
  void refreshRelease();

  return {
    destroy() {
      lifecycle.abort();
      mirrorCheck?.abort();
      splitButton.destroy();
    },
  };
}
