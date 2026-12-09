import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Locator } from "@playwright/test";
import { mockedServices } from "./fixtures/export-content";

const lift = "matrix(1, 0, 0, 1, -2, -4)";

function paper(card: Locator) {
  return card.evaluate(node => {
    const style = getComputedStyle(node, "::before");
    return { color: style.backgroundColor, border: style.borderTopColor, transform: style.transform, duration: style.transitionDuration };
  });
}

for (const night of [false, true]) {
  const theme = night ? "Night" : "Day";
  const sage = night ? "rgb(53, 70, 55)" : "rgb(221, 235, 221)";
  const border = night ? "rgb(169, 201, 221)" : "rgb(40, 78, 109)";

  test(`People card proportions and professor accents in ${theme}`, async ({ page }, testInfo) => {
    test.skip(!mockedServices, "The fixture export includes two profiles with different amounts of content.");
    await page.goto("/people/");
    if (night) await page.getByRole("switch", { name: "Dark mode" }).click();
    const professor = page.locator("#record-yu-chieh-ho");
    const richer = page.locator("#record-611521418");
    const shorter = page.locator("#record-611521207");
    const footer = (card: Locator) => card.locator('a[href^="mailto:"]').locator("..");
    await expect(richer.getByText(/Fixture alternate name/)).toBeVisible();

    for (const width of [320, 767, 768, 1280]) {
      await page.setViewportSize({ width, height: 900 });
      const [professorBox, richerBox, shorterBox] = await Promise.all([professor.boundingBox(), richer.boundingBox(), shorter.boundingBox()]);
      expect(professorBox!.width).toEqual((await professor.locator("..").boundingBox())!.width);
      if (width >= 768) {
        expect(professorBox!.width).toBeGreaterThan(richerBox!.width);
        expect(richerBox!.y).toEqual(shorterBox!.y);
        expect(richerBox!.height).toEqual(shorterBox!.height);
        const [firstFooter, secondFooter] = await Promise.all([footer(richer).boundingBox(), footer(shorter).boundingBox()]);
        expect(firstFooter!.y + firstFooter!.height).toBeCloseTo(secondFooter!.y + secondFooter!.height);
      } else {
        expect(shorterBox!.y).toBeGreaterThan(richerBox!.y + richerBox!.height);
        expect(richerBox!.height).toBeGreaterThan(shorterBox!.height);
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      await expect(professor.locator('span[aria-hidden="true"]').first().locator("..")).toHaveCSS(
        "background-color", night ? "rgb(76, 62, 50)" : "rgb(245, 227, 212)",
      );
      await page.screenshot({ path: testInfo.outputPath(`${width}-${theme}.png`), fullPage: true });
      await professor.hover();
      await expect.poll(() => paper(professor)).toMatchObject({ color: sage, border, transform: lift });
      if (width === 320 || width === 1280) {
        expect((await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze()).violations).toEqual([]);
      }
      if (width >= 768) {
        await richer.scrollIntoViewIfNeeded();
        const [left, right] = await Promise.all([richer.boundingBox(), shorter.boundingBox()]);
        await page.mouse.move(left!.x + 24, left!.y + 24);
        await expect.poll(() => paper(richer)).toMatchObject({ transform: lift });
        await page.mouse.move(right!.x + 24, right!.y + 24);
        await page.mouse.move(left!.x + 24, left!.y + 24);
        await page.mouse.move(right!.x + 24, right!.y + 24);
        await expect.poll(() => paper(shorter)).toMatchObject({ transform: lift });
        await expect.poll(() => paper(richer)).toMatchObject({ transform: "none" });
      }
      await page.mouse.move(0, 0);
    }
  });

  test(`People card hover and focus leave links stationary in ${theme}`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto("/people/");
    const professor = page.locator("#record-yu-chieh-ho");
    test.skip(!(await professor.count()), "This export requires the professor record.");
    if (night) await page.getByRole("switch", { name: "Dark mode" }).click();
    await expect(page.locator("html")).toHaveAttribute("data-motion-paused", "false");
    const profile = professor.getByRole("link", { name: "Official profile", exact: true });
    const accent = () => professor.evaluate(node => getComputedStyle(node, "::after").transform);
    const timing = await professor.evaluate(node => getComputedStyle(node, "::before").transitionTimingFunction);
    expect(timing).toMatch(/steps\(2, (?:jump-)?start\)/);
    await profile.scrollIntoViewIfNeeded();
    const before = await profile.boundingBox();
    await professor.hover();
    await expect.poll(() => paper(professor)).toEqual({ color: sage, border, transform: lift, duration: "0.18s, 0.18s, 0.16s" });
    await expect.poll(accent).toBe(lift);
    expect(await profile.boundingBox()).toEqual(before);
    await page.screenshot({ path: testInfo.outputPath(`professor-hover-${theme}.png`) });
    await page.mouse.move(0, 0);
    await profile.focus();
    await page.keyboard.press("Shift+Tab");
    await page.keyboard.press("Tab");
    await expect(profile).toBeFocused();
    await expect.poll(() => paper(professor)).toMatchObject({ color: sage, border, transform: "none" });
    await expect(profile).toHaveCSS("outline-style", "solid");
    const focusedBounds = await profile.boundingBox();
    await page.emulateMedia({ reducedMotion: "reduce" });
    await professor.hover();
    await expect.poll(() => paper(professor)).toEqual({ color: sage, border, transform: "none", duration: "0s, 0s, 0s" });
    expect(await profile.boundingBox()).toEqual(focusedBounds);
  });
}

test("People links open on one tap at an emulated 200% desktop zoom width", async ({ browser, baseURL }) => {
  test.skip(!mockedServices, "The fixture export has an internal related project link.");
  const context = await browser.newContext({ baseURL, hasTouch: true, viewport: { width: 640, height: 500 }, deviceScaleFactor: 2 });
  try {
    const page = await context.newPage();
    for (const night of [false, true]) {
      await page.goto("/people/");
      if (night) await page.getByRole("switch", { name: "Dark mode" }).tap();
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(640);
      const card = page.locator("#record-fixture-member");
      const project = card.getByRole("link", { name: "Fixture project", exact: true });
      expect((await project.boundingBox())!.height).toBeGreaterThanOrEqual(44);
      expect((await paper(card)).transform).toBe("none");
      await project.tap();
      await expect(page).toHaveURL(/\/projects\/#record-fixture-project$/);
    }
  } finally {
    await context.close();
  }
});

test("only the professor's related academic links are numbered", async ({ page }) => {
  test.skip(!mockedServices, "The fixture links a publication to the professor.");
  await page.goto("/people/");
  const professor = page.locator("#record-yu-chieh-ho");
  await expect(professor.locator('ol[aria-label="Related publications"] a').first()).toHaveAttribute("href", "/publications/#record-fixture-paper-new");
  await expect(professor.getByRole("link", { name: "Official profile", exact: true })).toBeVisible();
  await expect(professor.locator("ol a").filter({ hasText: "Official profile" })).toHaveCount(0);
  expect(await professor.locator("[data-related-records] li a").count()).toBe(await professor.locator("ol > li > a").count());
  await expect(page.locator("#record-fixture-member ol")).toHaveCount(0);
});
