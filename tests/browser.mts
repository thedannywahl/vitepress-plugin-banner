import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { once } from "node:events";
import { createRequire } from "node:module";
import { createServer } from "node:net";
import path from "node:path";
import { setTimeout as delay } from "node:timers/promises";

import { chromium } from "playwright";
import type { Browser } from "playwright";

const require = createRequire(import.meta.url);
const cli = path.join(path.dirname(require.resolve("vitepress/package.json")), "bin/vitepress.js");
const site = new URL("fixtures/site", import.meta.url).pathname;
const build = spawnSync(process.execPath, [cli, "build", site], { stdio: "inherit" });
assert.equal(build.status, 0, "Fixture SSR build failed");
const listener = createServer();
listener.listen(0, "127.0.0.1");
await once(listener, "listening");
const address = listener.address();
assert.ok(address !== null && typeof address !== "string", "Expected a TCP listener address");
const { port } = address;
listener.close();
await once(listener, "close");
const server = spawn(process.execPath, [
  cli,
  "preview",
  site,
  "--host",
  "127.0.0.1",
  "--port",
  String(port),
]);
let output = "";
server.stdout.on("data", (chunk) => {
  output += chunk;
});
server.stderr.on("data", (chunk) => {
  output += chunk;
});
let browser: Browser | undefined;
try {
  const origin = `http://127.0.0.1:${port}/test`;
  let ready = false;
  for (let attempt = 0; attempt < 100; attempt++) {
    if (server.exitCode !== null) throw new Error(output);
    try {
      const response = await fetch(`${origin}/`);
      ready = response.ok;
    } catch (error) {
      if (
        !(error instanceof Error) ||
        !(error.cause instanceof Error) ||
        !("code" in error.cause) ||
        error.cause.code !== "ECONNREFUSED"
      ) {
        throw error;
      }
    }
    if (ready) break;
    await delay(100);
  }
  assert.ok(ready, `Preview failed to start: ${output}`);
  browser = await chromium.launch(
    process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {},
  );
  const page = await browser.newPage();
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error" || message.text().includes("Hydration")) {
      errors.push(message.text());
    }
  });
  for (const width of [390, 959, 960, 1200, 1600]) {
    await page.setViewportSize({ width, height: 900 });
    for (const [route, position] of [
      ["/", "page-top"],
      ["/guide", "nav-bottom"],
      ["/nav-top", "nav-top"],
      ["/nav-top-home", "nav-top"],
      ["/page-bottom", "page-bottom"],
      ["/page", "content-top"],
      ["/bottom", "content-bottom"],
      ["/home-bottom", "content-bottom"],
      ["/fr/", "nav-bottom"],
    ] as const) {
      await page.goto(`${origin}${route}`);
      await page.waitForFunction(() =>
        document.querySelector(".Layout")?.hasAttribute("data-vp-banner-position"),
      );
      await page.waitForFunction(() =>
        document
          .querySelector<HTMLElement>(".Layout")
          ?.style.getPropertyValue("--vp-banner-height"),
      );
      await page.evaluate(() => document.fonts.ready);
      const result = await page.evaluate(() => {
        const banner = document.querySelector(".VPBanner > .content")!;
        const nav = document.querySelector(".VPNavBar")!;
        const sidebar = document.querySelector(".VPSidebar");
        const layout = document.querySelector(".Layout")!;
        const divider = nav.querySelector(".divider")!;
        const sidebarDivider = getComputedStyle(divider, "::before");
        const bannerPosition = layout.getAttribute("data-vp-banner-position")!;
        const rect = banner.getBoundingClientRect();
        const wrapper = banner.parentElement!;
        const wrapperRect = wrapper.getBoundingClientRect();
        return {
          count: document.querySelectorAll(".VPBanner").length,
          id: banner.getAttribute("data-banner-id"),
          iconFor: banner.querySelector(".icon svg")?.getAttribute("data-icon-for"),
          position: bannerPosition,
          positionClass: banner.classList.contains(bannerPosition),
          wrapper: wrapper.classList.contains("VPBanner"),
          wrapperPosition: getComputedStyle(wrapper).position,
          wrapperHeight: wrapperRect.height,
          wrapperTop: wrapperRect.top,
          wrapperBottom: wrapperRect.bottom,
          top: rect.top,
          bottom: rect.bottom,
          height: rect.height,
          left: rect.left,
          right: rect.right,
          navHost: banner.closest(".VPBannerHost")?.parentElement?.classList.contains("VPNav"),
          sidebarRight: sidebar?.getBoundingClientRect().right,
          sidebarTop: sidebar?.getBoundingClientRect().top,
          sidebarBottom: sidebar?.getBoundingClientRect().bottom,
          sidebarPadding: sidebar ? getComputedStyle(sidebar).paddingTop : undefined,
          sidebarNavTop: document.querySelector(".VPSidebar .nav")?.getBoundingClientRect().top,
          sidebarDividerTop:
            divider.getBoundingClientRect().top +
            (sidebarDivider.transform === "none"
              ? 0
              : new DOMMatrixReadOnly(sidebarDivider.transform).m42),
          titleTop: nav.querySelector(".VPNavBarTitle .title")?.getBoundingClientRect().top,
          titleBottom: nav.querySelector(".VPNavBarTitle .title")?.getBoundingClientRect().bottom,
          hasSidebar: nav.classList.contains("has-sidebar"),
          navTop: nav.getBoundingClientRect().top,
          navBottom: nav.getBoundingClientRect().bottom,
          inContent: Boolean(banner.closest("#VPContent")),
          href: banner.querySelector("a")?.getAttribute("href"),
          afterHome: banner
            .closest(".VPBannerHost")
            ?.previousElementSibling?.classList.contains("VPHome"),
        };
      });
      assert.equal(result.count, 1, `${width} ${route}: duplicate banner`);
      assert.equal(
        result.iconFor,
        result.id,
        `${width} ${route}: scoped icon must reach the banner`,
      );
      assert.equal(result.position, position);
      assert.ok(result.positionClass, `${width} ${route}: missing position class`);
      assert.ok(result.wrapper, `${width} ${route}: missing banner wrapper`);
      if (position === "page-top" || position === "page-bottom") {
        assert.equal(result.wrapperPosition, "fixed");
        assert.ok(result.wrapperHeight > 0, "Fixed wrapper must contain the banner");
        assert.ok(Math.abs(result.wrapperTop - result.top) < 1, JSON.stringify(result));
        assert.ok(Math.abs(result.wrapperBottom - result.bottom) < 1, JSON.stringify(result));
      }
      if (route === "/page") {
        assert.equal(await page.locator('.VPBanner [role="alert"]').count(), 1);
        assert.equal(await page.locator('.VPBanner [role="alert"] a').count(), 0);
        assert.equal(await page.locator('.VPBanner [role="alert"] .dismiss').count(), 0);
        assert.equal(await page.getByRole("button", { name: "Dismiss announcement" }).count(), 1);
        assert.equal(await page.locator(".VPBanner a").count(), 1);
        assert.equal(await page.locator(".VPBanner a").getAttribute("href"), "/test/guide");
        assert.equal(await page.locator(".VPBanner a").getAttribute("target"), "_blank");
        assert.equal(await page.locator(".VPBanner a").getAttribute("rel"), "noreferrer");
      } else if (route === "/bottom") {
        assert.equal(await page.locator(".VPBanner [role], .VPBanner[role]").count(), 0);
      } else {
        assert.equal(await page.locator('.VPBanner > .content[role="status"]').count(), 1);
      }
      if (position === "page-top") {
        assert.ok(result.navTop >= result.bottom - 1, JSON.stringify(result));
      }
      if (position === "nav-top") {
        assert.ok(Math.abs(result.bottom - result.navTop) < 1, JSON.stringify(result));
      }
      if (position === "nav-bottom") {
        assert.ok(Math.abs(result.top - result.navBottom) < 1, JSON.stringify(result));
      }
      if (position.startsWith("nav-")) {
        assert.ok(result.navHost, "Navbar banners must be inside VPNav");
        if (width >= 960 && result.hasSidebar) {
          assert.ok(result.sidebarRight !== undefined, "Expected sidebar");
          assert.ok(Math.abs(result.left - result.sidebarRight) < 1, JSON.stringify(result));
          assert.ok(Math.abs(result.right - width) < 1, JSON.stringify(result));
          assert.ok(result.sidebarNavTop !== undefined && result.titleBottom !== undefined);
          assert.ok(
            Math.abs(result.sidebarNavTop - result.titleBottom) < 1,
            `${width} ${route}: sidebar navigation must start below the title: ${JSON.stringify(result)}`,
          );
          assert.ok(result.titleTop !== undefined && result.sidebarTop !== undefined);
          assert.ok(
            Math.abs(result.titleTop - result.sidebarTop) < 1,
            `${width} ${route}: sidebar title must stay at the top: ${JSON.stringify(result)}`,
          );
          assert.ok(
            Math.abs(result.sidebarDividerTop - result.titleBottom) < 1,
            `${width} ${route}: sidebar divider must stay below the title: ${JSON.stringify(result)}`,
          );
        } else {
          assert.ok(Math.abs(result.left) < 1, JSON.stringify(result));
          assert.ok(result.titleTop !== undefined);
          assert.ok(
            Math.abs(result.titleTop - result.navTop) < 1,
            `${width} ${route}: title must remain in the navbar: ${JSON.stringify(result)}`,
          );
          if (width < 960 && result.hasSidebar) {
            assert.equal(
              result.sidebarPadding,
              "32px",
              `${width} ${route}: mobile sidebar padding`,
            );
          }
        }
      }
      if (position === "page-bottom") {
        assert.ok(Math.abs(result.bottom - 900) < 1, JSON.stringify(result));
        if (width >= 960) {
          assert.ok(result.sidebarBottom !== undefined, "Expected sidebar");
          assert.ok(result.sidebarBottom <= result.top + 1, JSON.stringify(result));
        }
        await page.locator("#last-content").scrollIntoViewIfNeeded();
        const lastBottom = await page
          .locator("#last-content")
          .evaluate((el) => el.getBoundingClientRect().bottom);
        assert.ok(lastBottom <= result.top + 1, "Page-bottom must not cover the last content");
        await page.evaluate(() => {
          window.scrollTo(0, document.documentElement.scrollHeight);
        });
        const layoutBottom = await page
          .locator(".Layout")
          .evaluate((el) => el.getBoundingClientRect().bottom);
        assert.ok(layoutBottom >= result.bottom - 1, "Page-bottom must reserve scrollable space");
      }
      if (position.startsWith("content-")) assert.ok(result.inContent);
      if (route === "/guide") {
        assert.equal(result.id, "notice", "Exact paths must match without the deployment base");
        assert.equal(result.href, "/test/guide");
        assert.equal(
          await page.locator(".VPBanner .icon img").count(),
          0,
          "Icon slot must override the configured image",
        );
      }
      await page.goto(`${origin}/no-navbar`);
      await page.locator(".VPBanner > .content.page-top").waitFor();
      assert.equal(await page.locator(".VPNav").count(), 0);
      if (route === "/home-bottom") {
        assert.ok(result.afterHome, "Banner must follow home Markdown content");
      }
      if (route === "/fr/" && width === 390) {
        assert.ok(result.height > 50, "Translated banner should wrap");
      }
    }
  }
  await page.setViewportSize({ width: 1200, height: 900 });
  await page.goto(`${origin}/guide`);
  await page.locator(".VPBannerHost .content.nav-bottom").waitFor();
  const originalNavBannerHeight = await page
    .locator(".VPBannerHost > .VPBanner")
    .evaluate((element) => element.getBoundingClientRect().height);
  await page.addStyleTag({ content: ".VPBannerHost > .VPBanner { padding-block: 20px; }" });
  await page.waitForFunction((originalHeight) => {
    const { height } = document.querySelector(".VPBannerHost > .VPBanner")!.getBoundingClientRect();
    const measured = document
      .querySelector<HTMLElement>(".Layout")!
      .style.getPropertyValue("--vp-banner-height");
    return height >= originalHeight + 40 && measured === `${height}px`;
  }, originalNavBannerHeight);
  const resizedSidebar = await page.evaluate(() => ({
    navTop: document.querySelector(".VPSidebar .nav")!.getBoundingClientRect().top,
    titleBottom: document.querySelector(".VPNavBarTitle .title")!.getBoundingClientRect().bottom,
  }));
  assert.ok(
    Math.abs(resizedSidebar.navTop - resizedSidebar.titleBottom) < 1,
    "Increasing a nav-bottom banner's height must not move the sidebar navigation",
  );
  await page.goto(`${origin}/nav-top`);
  await page.locator(".VPBannerHost .content.nav-top").waitFor();
  const originalNavTopHeight = await page
    .locator(".VPBannerHost > .VPBanner")
    .evaluate((element) => element.getBoundingClientRect().height);
  await page.addStyleTag({
    content: `
      .Layout { --vp-c-divider: rgb(10, 11, 12); }
      .VPBannerHost > .VPBanner { padding-block: 20px; }
      .VPSidebar .nav { min-height: 1800px; }
    `,
  });
  await page.waitForFunction((originalHeight) => {
    const { height } = document.querySelector(".VPBannerHost > .VPBanner")!.getBoundingClientRect();
    const measured = document
      .querySelector<HTMLElement>(".Layout")!
      .style.getPropertyValue("--vp-banner-height");
    return height >= originalHeight + 40 && measured === `${height}px`;
  }, originalNavTopHeight);
  const navTopSidebar = await page.evaluate(() => {
    const sidebar = document.querySelector<HTMLElement>(".VPSidebar")!;
    const curtain = getComputedStyle(sidebar.querySelector(".curtain")!);
    const title = document.querySelector(".VPNavBarTitle .title")!.getBoundingClientRect();
    return {
      sidebarTop: sidebar.getBoundingClientRect().top,
      sidebarNavTop: sidebar.querySelector(".nav")!.getBoundingClientRect().top,
      padding: getComputedStyle(sidebar).paddingTop,
      curtainHeight: curtain.height,
      curtainTop: curtain.top,
      curtainMargin: curtain.marginTop,
      titleTop: title.top,
      titleBottom: title.bottom,
      dividerX: sidebar.getBoundingClientRect().left + 50,
    };
  });
  assert.ok(Math.abs(navTopSidebar.titleTop - navTopSidebar.sidebarTop) < 1);
  assert.ok(Math.abs(navTopSidebar.sidebarNavTop - navTopSidebar.titleBottom) < 1);
  assert.equal(navTopSidebar.curtainHeight, navTopSidebar.padding);
  assert.equal(navTopSidebar.curtainTop, `-${navTopSidebar.padding}`);
  assert.equal(navTopSidebar.curtainMargin, `-${navTopSidebar.padding}`);
  const dividerImage = await page.screenshot({
    clip: { x: navTopSidebar.dividerX, y: navTopSidebar.titleBottom, width: 1, height: 1 },
  });
  const dividerPixel = await page.evaluate(async (image) => {
    const element = document.createElement("img");
    element.src = `data:image/png;base64,${image}`;
    await element.decode();
    const canvas = document.createElement("canvas");
    canvas.width = 1;
    canvas.height = 1;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Canvas context unavailable");
    context.drawImage(element, 0, 0);
    return [...context.getImageData(0, 0, 1, 1).data];
  }, dividerImage.toString("base64"));
  assert.deepEqual(
    dividerPixel,
    [10, 11, 12, 255],
    "Sidebar divider must be visibly below the title",
  );
  await page.locator(".VPSidebar").evaluate((sidebar) => {
    sidebar.scrollTop = 100;
  });
  const scrolledSidebar = await page.evaluate(() => {
    const sidebar = document.querySelector<HTMLElement>(".VPSidebar")!;
    const sidebarRect = sidebar.getBoundingClientRect();
    const curtain = sidebar.querySelector(".curtain")!;
    const curtainRect = curtain.getBoundingClientRect();
    return {
      scrollTop: sidebar.scrollTop,
      sidebarTop: sidebarRect.top,
      curtainTop: curtainRect.top,
      covered:
        document.elementFromPoint(
          sidebarRect.left + 5,
          sidebarRect.top + curtainRect.height / 2,
        ) === curtain,
    };
  });
  assert.ok(scrolledSidebar.scrollTop > 0, "The sidebar must be scrollable");
  assert.ok(Math.abs(scrolledSidebar.curtainTop - scrolledSidebar.sidebarTop) < 1);
  assert.ok(scrolledSidebar.covered, "The curtain must cover scrolling items behind the title");
  const titleLink = page.locator(".VPNavBarTitle .title");
  await titleLink.focus();
  assert.equal(await titleLink.evaluate((element) => document.activeElement === element), true);
  await titleLink.click();
  await page.waitForURL(`${origin}/`);
  await page.goto(`${origin}/guide`);
  for (const [label, position] of [
    ["Page top", "page-top"],
    ["Page bottom", "page-bottom"],
    ["Nav top", "nav-top"],
    ["Nav bottom", "nav-bottom"],
    ["Content top", "content-top"],
    ["Content bottom", "content-bottom"],
  ] as const) {
    await page.locator(".VPSidebar").getByRole("link", { name: label, exact: true }).click();
    await page.waitForURL(`**/positions/${position}`);
    await page.locator(`.VPBanner > .content.${position}`).waitFor();
    assert.equal(await page.locator(".VPBanner").count(), 1, `${position}: expected one banner`);
    assert.equal(
      await page.locator(".Layout").getAttribute("data-vp-banner-position"),
      position,
      `${position}: expected matching position`,
    );
  }
  for (const width of [390, 960, 1279, 1280, 1600]) {
    await page.setViewportSize({ width, height: 900 });
    for (const [route, position, home] of [
      ["/fr/", "nav-bottom", true],
      ["/nav-top-home", "nav-top", true],
      ["/guide", "nav-bottom", false],
      ["/nav-top", "nav-top", false],
    ] as const) {
      await page.goto(`${origin}${route}`);
      await page.locator(`.VPBannerHost .content.${position}`).waitFor();
      if (!home) await page.locator(".VPNavBar.has-local-nav").waitFor();
      await page.addStyleTag({
        content: `
          *, *::before, *::after { transition: none !important; }
          :root {
            --vp-nav-bg-color: rgba(1, 2, 3, 0.6);
            --vp-nav-home-bg-color: rgba(4, 5, 6, 0.7);
            --vp-nav-backdrop-filter: blur(7px);
            --vp-nav-divider-color: rgb(7, 8, 9);
            --vp-c-divider: rgb(10, 11, 12);
          }
          body { min-height: 2400px; }
        `,
      });
      for (const state of home ? ["top", "scrolled"] : ["top"]) {
        await page.evaluate((scroll) => {
          window.scrollTo(0, scroll ? 300 : 0);
        }, state === "scrolled");
        await page.waitForFunction(
          (scrolled) => document.querySelector(".VPNavBar")!.classList.contains("top") !== scrolled,
          state === "scrolled",
        );
        for (const open of width === 390 && state === "top" ? [false, true] : [false]) {
          if (open) await page.locator(".VPNavBarHamburger").click();
          const result = await page.evaluate(() => {
            const nav = document.querySelector<HTMLElement>(".VPNavBar")!;
            const banner = document.querySelector<HTMLElement>(".VPBannerHost > .VPBanner")!;
            const content = banner.querySelector<HTMLElement>(".content")!;
            const clone = nav.cloneNode(true);
            if (!(clone instanceof HTMLElement)) throw new TypeError("Expected navbar clone");
            clone.style.cssText = "position: absolute; visibility: hidden; pointer-events: none";
            document.body.append(clone);
            const navSurface = getComputedStyle(nav, "::before");
            const bannerSurface = getComputedStyle(banner);
            const divider = getComputedStyle(nav.querySelector(".divider-line")!).backgroundColor;
            const nativeDivider = getComputedStyle(
              clone.querySelector(".divider-line")!,
            ).backgroundColor;
            const sidebarDivider = getComputedStyle(
              nav.querySelector(".divider")!,
              "::before",
            ).backgroundColor;
            const nativeSidebarDivider = getComputedStyle(
              clone.querySelector(".divider")!,
              "::before",
            ).backgroundColor;
            const styles = {
              navBackground: navSurface.backgroundColor,
              navBackdrop: navSurface.backdropFilter,
              bannerBackground: bannerSurface.backgroundColor,
              bannerBackdrop: bannerSurface.backdropFilter,
              bannerBorder: getComputedStyle(content).borderBottomColor,
              divider,
              nativeDivider,
              sidebarDivider,
              nativeSidebarDivider,
              hasSidebar: nav.classList.contains("has-sidebar"),
              screenOpen: nav.classList.contains("screen-open"),
            };
            clone.remove();
            return styles;
          });
          const label = `${width} ${route} ${state} menu=${open}`;
          assert.equal(result.screenOpen, open, `${label}: menu state`);
          assert.equal(result.bannerBackground, result.navBackground, `${label}: background`);
          assert.equal(result.bannerBackdrop, result.navBackdrop, `${label}: backdrop filter`);
          assert.equal(
            result.divider,
            position === "nav-bottom" ? "rgba(0, 0, 0, 0)" : result.nativeDivider,
            `${label}: navbar divider`,
          );
          if (position === "nav-bottom") {
            assert.equal(result.bannerBorder, result.nativeDivider, `${label}: banner divider`);
          }
          if (result.hasSidebar) {
            assert.equal(result.sidebarDivider, result.nativeSidebarDivider, `${label}: sidebar`);
            assert.equal(
              result.sidebarDivider,
              "rgb(10, 11, 12)",
              `${label}: sidebar divider color`,
            );
          }
          if (open) await page.locator(".VPNavBarHamburger").click();
        }
      }
    }
  }
  await page.goto(`${origin}/page`);
  const dismissButton = page.getByRole("button", { name: "Dismiss announcement" });
  await dismissButton.waitFor();
  const ltrPosition = await page.evaluate(() => {
    const banner = document.querySelector(".VPBanner > .content")!.getBoundingClientRect();
    const close = document.querySelector(".VPBanner .dismiss")!.getBoundingClientRect();
    return { center: banner.left + banner.width / 2, left: close.left, right: close.right };
  });
  assert.ok(ltrPosition.left > ltrPosition.center, "LTR close button must sit at inline-end");
  await page.evaluate(() => {
    document.documentElement.dir = "rtl";
  });
  const rtlPosition = await page.evaluate(() => {
    const banner = document.querySelector(".VPBanner > .content")!.getBoundingClientRect();
    const close = document.querySelector(".VPBanner .dismiss")!.getBoundingClientRect();
    return { center: banner.left + banner.width / 2, left: close.left };
  });
  assert.ok(rtlPosition.left < rtlPosition.center, "RTL close button must sit at inline-end");
  await dismissButton.focus();
  await page.keyboard.press("Enter");
  await page.waitForFunction(() => !document.querySelector(".VPBanner"));
  const dismissal = await page.evaluate(() => {
    const id = "fallback";
    const key = `vitepress-plugin-banner:dismissed:${encodeURIComponent(id)}`;
    return {
      session: sessionStorage.getItem(key),
      local: localStorage.getItem(key),
      layoutPosition: document.querySelector(".Layout")?.getAttribute("data-vp-banner-position"),
    };
  });
  assert.equal(dismissal.session, "1");
  assert.equal(dismissal.local, null);
  assert.equal(dismissal.layoutPosition, null);
  const response = await page.reload();
  const html = await response?.text();
  assert.ok(
    html?.includes("data-dismissal-pending"),
    "SSR should hide persisted dismissible banners before hydration",
  );
  await page.waitForFunction(() => !document.querySelector(".VPBanner"));

  for (const route of ["/", "/page-bottom"]) {
    await page.goto(`${origin}${route}`);
    await page.waitForFunction(() =>
      document.querySelector(".Layout")?.hasAttribute("data-vp-banner-position"),
    );
    const originalHeight = await page
      .locator(".VPBanner")
      .evaluate((element) => element.getBoundingClientRect().height);
    await page.addStyleTag({
      content: `
        @scope (.VPBanner) {
          :scope.VPBanner {
            background-color: rgb(20, 30, 40);
            padding-block: 12px;
            border-block: 2px solid;
          }
        }
      `,
    });
    await page.waitForFunction(() => {
      const wrapper = document.querySelector(".VPBanner")!;
      const { height } = wrapper.getBoundingClientRect();
      // Computed CSS lengths include a unit; Number() would return NaN.
      /* oxlint-disable unicorn/prefer-number-coercion */
      const measured = Number.parseFloat(
        document
          .querySelector<HTMLElement>(".Layout")!
          .style.getPropertyValue("--vp-banner-height"),
      );
      /* oxlint-enable unicorn/prefer-number-coercion */
      return Math.abs(height - measured) < 1;
    });
    const styled = await page.locator(".VPBanner").evaluate((element) => ({
      height: element.getBoundingClientRect().height,
      top: element.getBoundingClientRect().top,
      bottom: element.getBoundingClientRect().bottom,
      background: getComputedStyle(element).backgroundColor,
      navTop: document.querySelector(".VPNavBar")!.getBoundingClientRect().top,
    }));
    assert.ok(styled.height >= originalHeight + 27, "Wrapper padding and border must be measured");
    assert.equal(styled.background, "rgb(20, 30, 40)");
    if (route === "/") assert.ok(styled.navTop >= styled.bottom - 1, JSON.stringify(styled));
    else assert.ok(Math.abs(styled.bottom - 900) < 1, JSON.stringify(styled));
  }
  for (const [route, home] of [
    ["/", true],
    ["/nav-top-home", true],
    ["/home-bottom", true],
    ["/guide", false],
  ] as const) {
    await page.goto(`${origin}${route}`);
    await page.waitForFunction(() =>
      document.querySelector(".Layout")?.hasAttribute("data-vp-banner-position"),
    );
    await page.evaluate(() => {
      window.scrollTo(0, 0);
    });
    await page.waitForFunction(() => document.querySelector(".VPNavBar.top"));
    await page.addStyleTag({
      content: `
        *, *::before, *::after { transition: none !important; }
        :root { --vp-nav-bg-color: rgb(1, 2, 3); --vp-nav-home-bg-color: rgb(4, 5, 6); }
        .dark { --vp-nav-bg-color: rgb(11, 12, 13); --vp-nav-home-bg-color: rgb(14, 15, 16); }
      `,
    });
    for (const dark of [false, true]) {
      const color = await page.evaluate((isDark) => {
        document.documentElement.classList.toggle("dark", isDark);
        return getComputedStyle(document.querySelector(".VPBanner")!).backgroundColor;
      }, dark);
      assert.equal(
        color,
        home
          ? dark
            ? "rgb(14, 15, 16)"
            : "rgb(4, 5, 6)"
          : dark
            ? "rgb(11, 12, 13)"
            : "rgb(1, 2, 3)",
        `${route}: banner wrapper must use the matching navigation background`,
      );
    }
  }
  await page.goto(`${origin}/nav-top-home`);
  await page.addStyleTag({
    content: ":root { --vp-nav-bg-color: rgb(1, 2, 3); --vp-nav-home-bg-color: rgb(4, 5, 6); }",
  });
  await page.locator(".VPBanner > .content.nav-top").waitFor();
  await page.evaluate(() => {
    document.documentElement.classList.remove("dark");
  });
  await page.getByRole("link", { name: "Guide", exact: true }).click();
  await page.waitForURL("**/guide");
  await page.locator(".VPBanner > .content.nav-bottom").waitFor();
  assert.equal(
    await page
      .locator(".VPBanner")
      .evaluate((element) => getComputedStyle(element).backgroundColor),
    "rgb(1, 2, 3)",
    "The wrapper background must update when navigating away from a home layout",
  );
  await page.setViewportSize({ width: 1200, height: 900 });
  await page.goto(`${origin}/guide`);
  await page.getByRole("link", { name: "Empty", exact: true }).click();
  await page.waitForURL("**/empty");
  await page.locator(".VPBanner").waitFor({ state: "detached" });
  assert.equal(await page.locator(".VPBanner").count(), 0);
  assert.equal(await page.locator(".VPBannerHost").count(), 0);
  const restoredSidebar = await page.evaluate(() => ({
    navTop: document.querySelector(".VPSidebar .nav")!.getBoundingClientRect().top,
    titleBottom: document.querySelector(".VPNavBarTitle .title")!.getBoundingClientRect().bottom,
  }));
  assert.ok(
    Math.abs(restoredSidebar.navTop - restoredSidebar.titleBottom) < 1,
    "The sidebar must return to its normal padding after the banner is removed",
  );
  await page.addStyleTag({
    content: "* { transition: none !important; } :root { --vp-nav-divider-color: rgb(7, 8, 9); }",
  });
  assert.equal(
    await page
      .locator(".VPNavBar .divider-line")
      .evaluate((element) => getComputedStyle(element).backgroundColor),
    "rgb(7, 8, 9)",
    "The navbar divider must return after navigating to a page without a banner",
  );
  await page.getByRole("link", { name: "French", exact: true }).click();
  await page.waitForURL("**/fr/");
  await page.getByText("Un message traduit", { exact: false }).waitFor();
  assert.equal(await page.locator(".VPBanner").count(), 1);
  await page.goto(`${origin}/icon`);
  const namedIcon = page.locator(".VPBanner .icon .vpi-simple-icons-github");
  await namedIcon.waitFor();
  assert.equal(await namedIcon.getAttribute("aria-hidden"), "true");
  assert.notEqual(
    await namedIcon.evaluate((element) => getComputedStyle(element).maskImage),
    "none",
  );
  assert.ok(
    await namedIcon.evaluate((element) => element.getBoundingClientRect().width > 0),
    "Named icon must be visible",
  );
  for (const [route, graded] of [
    ["/images", false],
    ["/fr/images", true],
  ] as const) {
    await page.goto(`${origin}${route}`);
    await page
      .locator(".VPBannerHost .VPBanner .icon .VPImage")
      .first()
      .waitFor({ state: "attached" });
    assert.equal(
      await page
        .locator(".Layout")
        .evaluate((layout) => layout.classList.contains("vp-graded-containers")),
      graded,
    );
    await page.addStyleTag({ content: "* { transition: none !important; }" });
    for (const dark of [false, true]) {
      await page.evaluate(
        (isDark) => document.documentElement.classList.toggle("dark", isDark),
        dark,
      );
      const visible = page.locator(".VPBanner .icon .VPImage:visible");
      assert.equal(await visible.count(), 1, "Only the matching theme image should be visible");
      assert.equal(await visible.getAttribute("src"), `/test/icons/${dark ? "dark" : "light"}.svg`);
      assert.equal(await visible.getAttribute("alt"), "Release status");
      await page.waitForFunction(() =>
        [...document.querySelectorAll<HTMLImageElement>(".VPBanner .icon img")].every(
          (image) => image.complete && image.naturalWidth > 0,
        ),
      );
      const mismatches = await page.evaluate(() => {
        const banner = document.querySelector(".VPBanner > .content")!;
        return ["warning", "caution"].filter((color) => {
          banner.classList.remove("warning", "caution");
          banner.classList.add(color);
          const native = document.querySelector(`.custom-block.${color}`)!;
          return (
            getComputedStyle(banner).backgroundColor !== getComputedStyle(native).backgroundColor ||
            getComputedStyle(banner.querySelector(".label")!).color !==
              getComputedStyle(native.querySelector("a")!).color
          );
        });
      });
      assert.deepEqual(
        mismatches,
        [],
        `Banner colors must match native containers: graded=${graded}, dark=${dark}`,
      );
    }
  }
  await page.goto(`${origin}/guide`);
  await page.locator(".VPBannerHost .VPBanner").waitFor();
  await page.addStyleTag({ content: "* { transition: none !important; }" });
  // Playwright serializes this callback, so its contrast helpers must stay inside it.
  /* oxlint-disable eslint/max-lines-per-function */
  const contrastFailures = await page.evaluate(() => {
    const banner = document.querySelector<HTMLElement>(".VPBanner > .content")!;
    const failures: {
      graded: boolean;
      dark: boolean;
      color: string;
      variant: string;
      selector: string;
      ratio: number;
    }[] = [];
    function rgb(value: string): number[] {
      const channels = value.match(/[\d.]+/gu);
      if (!channels) throw new Error(`Invalid CSS color: ${value}`);
      return channels.map(Number);
    }
    function luminance(channels: number[]): number {
      return channels
        .slice(0, 3)
        .map((value) => {
          const n = value / 255;
          return n <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4;
        })
        .reduce((sum, value, index) => sum + value * [0.2126, 0.7152, 0.0722][index], 0);
    }
    function composite(front: number[], back: number[]): number[] {
      const alpha = front[3] ?? 1;
      return front.slice(0, 3).map((value, index) => value * alpha + back[index] * (1 - alpha));
    }
    function checkVariant(graded: boolean, dark: boolean, color: string, variant: string): void {
      banner.className = `content ${color} ${variant}`;
      const ancestors = [];
      for (let node: HTMLElement | null = banner; node; node = node.parentElement) {
        ancestors.unshift(node);
      }
      let bg = [255, 255, 255];
      for (const node of ancestors) {
        bg = composite(rgb(getComputedStyle(node).backgroundColor), bg);
      }
      for (const selector of [".message", ".label", ".link"]) {
        const element = banner.querySelector(selector);
        if (!element) continue;
        const fg = composite(rgb(getComputedStyle(element).color), bg);
        const a = luminance(fg);
        const b = luminance(bg);
        const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
        if (ratio < 4.5) failures.push({ graded, dark, color, variant, selector, ratio });
      }
    }
    for (const graded of [false, true]) {
      document.querySelector(".Layout")!.classList.toggle("vp-graded-containers", graded);
      for (const dark of [false, true]) {
        document.documentElement.classList.toggle("dark", dark);
        for (const color of [
          "default",
          "brand",
          "tip",
          "note",
          "success",
          "important",
          "warning",
          "danger",
          "caution",
        ]) {
          for (const variant of ["soft", "solid"]) {
            checkVariant(graded, dark, color, variant);
          }
        }
      }
    }
    return failures;
  });
  /* oxlint-enable eslint/max-lines-per-function */
  assert.deepEqual(contrastFailures, [], "Default-palette text/link contrast must reach 4.5:1");
  const inverseColors = await page.evaluate(() => {
    const wrapper = document.querySelector<HTMLElement>(".VPBanner")!;
    const banner = wrapper.querySelector<HTMLElement>(".content")!;
    banner.className = "content brand solid";
    return [false, true].map((dark) => {
      document.documentElement.classList.toggle("dark", dark);
      wrapper.style.setProperty(
        "--vp-c-neutral-inverse",
        dark ? "rgb(11, 12, 13)" : "rgb(241, 242, 243)",
      );
      const { color } = getComputedStyle(banner.querySelector(".message")!);
      wrapper.style.removeProperty("--vp-c-neutral-inverse");
      return color;
    });
  });
  assert.deepEqual(inverseColors, ["rgb(241, 242, 243)", "rgb(11, 12, 13)"]);
  await page.addStyleTag({
    content: `
    .VPBanner {
      --vp-banner-background: rgb(240, 245, 255);
      --vp-banner-text: rgb(20, 30, 50);
      --vp-banner-label: rgb(30, 40, 100);
    }
    html.dark .VPBanner {
      --vp-banner-background: rgb(23, 33, 58);
      --vp-banner-text: rgb(230, 237, 255);
      --vp-banner-label: rgb(183, 202, 255);
    }
  `,
  });
  for (const dark of [false, true]) {
    const colors = await page.evaluate((isDark) => {
      document.documentElement.classList.toggle("dark", isDark);
      const banner = document.querySelector(".VPBanner > .content")!;
      return [
        getComputedStyle(banner).backgroundColor,
        getComputedStyle(banner.querySelector(".message")!).color,
        getComputedStyle(banner.querySelector(".label")!).color,
      ];
    }, dark);
    assert.deepEqual(
      colors,
      dark
        ? ["rgb(23, 33, 58)", "rgb(230, 237, 255)", "rgb(183, 202, 255)"]
        : ["rgb(240, 245, 255)", "rgb(20, 30, 50)", "rgb(30, 40, 100)"],
      "Consumer stylesheet overrides must work in both color modes",
    );
  }
  const logicalSpacing = await page.evaluate(() => {
    const layout = document.createElement("div");
    layout.className = "Layout";
    layout.setAttribute("data-vp-banner-position", "page-bottom");
    layout.style.writingMode = "vertical-rl";
    layout.style.setProperty("--vp-banner-height", "37px");
    layout.innerHTML = '<div class="VPBanner"><div class="content"><input></div></div>';
    document.body.append(layout);
    const content = layout.querySelector(".content")!;
    const target = content.querySelector("input")!;
    target.focus();
    const result = {
      blockPadding: getComputedStyle(content).paddingRight,
      inlinePadding: getComputedStyle(content).paddingTop,
      layoutPadding: getComputedStyle(layout).paddingLeft,
      targetMargin: getComputedStyle(target).scrollMarginLeft,
    };
    layout.remove();
    return result;
  });
  assert.deepEqual(logicalSpacing, {
    blockPadding: "8px",
    inlinePadding: "24px",
    layoutPadding: "37px",
    targetMargin: "37px",
  });
  assert.deepEqual(errors, [], "Browser errors or hydration warnings");
  console.log(
    "Browser checks passed: positions, translations, scoped/configured icons, light/dark images, native/graded colors, contrast, navigation, and SSR hydration.",
  );
} finally {
  await browser?.close();
  const exited =
    server.exitCode === null && server.signalCode === null ? once(server, "exit") : undefined;
  server.kill();
  if (exited) await exited;
}
