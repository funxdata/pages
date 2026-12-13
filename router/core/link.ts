import { canonicalUrl, withCacheBust } from "./utils.ts";

/** 动态加载 CSS 的配置 */
export type LinkLoadOptions = {
  /** 是否在 URL 后追加随机参数，默认 false */
  cacheBust?: boolean;
  /** 加载超时时间（毫秒），默认 10000；设为 0 表示不超时 */
  timeout?: number;
};

/** 标记由路由引擎插入的 <link>，移除时只处理这类节点 */
export const PAGE_LINK_ATTR = "data-pages-link";

const DEFAULT_LINK_TIMEOUT = 10_000;

/** 同一 CSS 并发加载时复用同一个 Promise */
const pendingLinks = new Map<string, Promise<HTMLLinkElement>>();

const stylesheetLinks = (): HTMLLinkElement[] => {
  if (typeof document === "undefined") return [];
  if (typeof document.querySelectorAll !== "function") return [];
  return Array.from(
    document.querySelectorAll('link[rel="stylesheet"]'),
  ) as HTMLLinkElement[];
};

const markedLinks = (): HTMLLinkElement[] => {
  if (typeof document === "undefined") return [];
  if (typeof document.querySelectorAll !== "function") return [];
  return Array.from(
    document.querySelectorAll(`link[${PAGE_LINK_ATTR}]`),
  ) as HTMLLinkElement[];
};

/** 页面中是否已存在同地址、仍在文档中的样式表 */
export const hasLink = (canonical: string): boolean => {
  return stylesheetLinks().some((link) =>
    link.isConnected && canonicalUrl(link.href) === canonical
  );
};

/**
 * 动态加载 CSS（插入 <link rel="stylesheet">）。
 * 页面中已有同地址样式表时直接复用它，不重复插入。
 */
export const loadLink = (
  url: string,
  options: LinkLoadOptions = {},
): Promise<HTMLLinkElement> => {
  const canonical = canonicalUrl(url);

  const existing = stylesheetLinks().find((link) =>
    link.isConnected && canonicalUrl(link.href) === canonical
  );
  if (existing) return Promise.resolve(existing);

  const pending = pendingLinks.get(canonical);
  if (pending) return pending;

  const promise = injectLink(url, canonical, options);
  pendingLinks.set(canonical, promise);

  return promise.finally(() => {
    if (pendingLinks.get(canonical) === promise) {
      pendingLinks.delete(canonical);
    }
  });
};

/**
 * 移除动态加载的 CSS。
 * 传字符串时只移除由路由引擎插入（带 data-pages-link）的同地址样式表，
 * 不会误删宿主页面原有的 <link>。
 */
export const removeLink = (target: string | HTMLLinkElement): boolean => {
  if (typeof document === "undefined") return false;

  if (typeof target !== "string") {
    if (!target.isConnected) return false;
    target.remove();
    return true;
  }

  const canonical = canonicalUrl(target);
  let removed = false;
  for (const link of markedLinks()) {
    if (link.isConnected && canonicalUrl(link.href) === canonical) {
      link.remove();
      removed = true;
    }
  }
  return removed;
};

const injectLink = (
  url: string,
  canonical: string,
  options: LinkLoadOptions,
): Promise<HTMLLinkElement> => {
  return new Promise((resolve, reject) => {
    if (typeof document === "undefined") {
      reject(new Error(`[router] document is not available: ${canonical}`));
      return;
    }

    const parent = document.head ?? document.body;
    if (!parent) {
      reject(
        new Error(`[router] document.head is not available: ${canonical}`),
      );
      return;
    }

    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = options.cacheBust ? withCacheBust(url) : url;
    link.setAttribute(PAGE_LINK_ATTR, "");

    const timeout = options.timeout ?? DEFAULT_LINK_TIMEOUT;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const cleanup = () => {
      if (timer !== undefined) clearTimeout(timer);
      link.onload = null;
      link.onerror = null;
    };

    if (timeout > 0) {
      timer = setTimeout(() => {
        cleanup();
        link.remove();
        reject(new Error(`[router] stylesheet load timeout: ${canonical}`));
      }, timeout);
    }

    link.onload = () => {
      cleanup();
      resolve(link);
    };

    link.onerror = () => {
      cleanup();
      link.remove();
      reject(new Error(`[router] failed to load stylesheet: ${canonical}`));
    };

    parent.appendChild(link);
  });
};
