import { expect, test } from "@playwright/test";
import { facetOptions, matchesFilters } from "../src/components/directory-filtering";
import { publicationMembers, recordAnchor } from "../src/data/records";
import { memberRole, roleHeadings } from "../src/data/member-roles";
import { exportContent, mockedServices } from "./fixtures/export-content";

test("facets use supplied values and combine category, year and role", () => {
  const records = [
    { id: "fixture-a", category: "Fixture A", year: 2025, role: "Fixture role" },
    { id: "fixture-b", category: "Fixture B", year: 2026 },
    { id: "fixture-c", category: "Fixture A", year: 2026 },
    { id: "fixture-d" },
  ];
  expect(facetOptions([], "year")).toEqual([]);
  expect(facetOptions(records, "year")).toEqual(["2026", "2025"]);
  expect(facetOptions(records, "category")).toEqual(["Fixture A", "Fixture B"]);
  expect(facetOptions(records, "role")).toEqual(["Fixture role"]);
  expect(records.filter(record => matchesFilters(record, { category: "Fixture A", year: "2026" })).map(record => record.id)).toEqual(["fixture-c"]);
  expect(records.filter(record => matchesFilters(record, { category: "Fixture B", year: "2025" }))).toEqual([]);
  expect(records.filter(record => matchesFilters(record, {}))).toHaveLength(4);
  expect(matchesFilters(records[3], { role: "Fixture role" })).toBe(false);
});

const { researchAreas, projects, publications } = exportContent;
const people = exportContent.people.map(person => ({ ...person, role: memberRole(person.role)! }));
const roles = facetOptions(people, "role");

test("People role filtering hides empty groups, resets and keeps control focus", async ({ page }) => {
  test.skip(roles.length < 2, "This export has fewer than two roles. The fixture export exercises filtering.");
  await page.goto("/people/");
  const filter = page.getByRole("combobox", { name: "Role", exact: true });
  const status = page.getByRole("group", { name: "Directory filters" }).getByRole("status");
  await expect(status).toHaveText(people.length + " members");
  await filter.focus();
  await filter.selectOption(roles[0]);
  await expect(filter).toBeFocused();
  await expect(page.getByRole("heading", { name: roleHeadings[memberRole(roles[1])!], exact: true })).toBeHidden();
  const count = people.filter(person => person.role === roles[0]).length;
  await expect(page.locator("[data-record]:visible")).toHaveCount(count);
  await expect(status).toHaveText(count + " of " + people.length + " members");
  await page.getByRole("button", { name: "Reset filters", exact: true }).click();
  await expect(page.locator("[data-record]:visible")).toHaveCount(people.length);
  await expect(filter).toBeFocused();
});

test("record anchors preserve filters unless they hide the target", async ({ page }) => {
  test.skip(roles.length < 2, "The fixture export has two roles to test both outcomes.");
  const visible = people.find(person => person.role === roles[0])!;
  const hidden = people.find(person => person.role === roles[1])!;
  const anchor = (id: string) => page.locator('[id="' + recordAnchor(id) + '"]');
  await page.goto("/people/#" + encodeURIComponent(recordAnchor(visible.id)));
  await expect(anchor(visible.id)).toBeFocused();
  const filter = page.getByRole("combobox", { name: "Role", exact: true });
  await filter.selectOption(roles[0]);
  await page.evaluate(() => {
    const link = document.createElement("a");
    link.href = location.hash;
    link.textContent = "Revisit member";
    document.body.append(link);
  });
  const revisit = page.getByRole("link", { name: "Revisit member", exact: true });
  await revisit.click();
  await expect(anchor(visible.id)).toBeFocused();
  await expect(filter).toHaveValue(roles[0]);

  await page.evaluate(hash => { location.hash = hash; }, encodeURIComponent(recordAnchor(hidden.id)));
  await expect(anchor(hidden.id)).toBeFocused();
  await expect(filter).toHaveValue("");
  await filter.selectOption(roles[0]);
  await revisit.evaluate((link, hash) => link.setAttribute("href", hash), "#" + encodeURIComponent(recordAnchor(hidden.id)));
  await revisit.click();
  await expect(anchor(hidden.id)).toBeFocused();
  await expect(filter).toHaveValue("");
});

test("academic directories reflect the exported records and available facets", async ({ page }) => {
  for (const { route, records, fields } of [
    { route: "research", records: researchAreas, fields: ["category"] },
    { route: "projects", records: projects, fields: ["category", "year"] },
    { route: "publications", records: publications, fields: ["year"] },
  ] as const) {
    await page.goto("/" + route + "/");
    await expect(page.locator("[data-record]")).toHaveCount(records.length);
    const filters = page.getByRole("group", { name: "Directory filters" });
    const options = fields.filter(field => facetOptions(records, field).length >= 2);
    const memberFilter = route === "publications" && publications.some(record => publicationMembers(people, record).length);
    await expect(filters.getByRole("combobox")).toHaveCount(options.length + Number(memberFilter));
    if (!records.length) {
      await expect(page.getByText(/^No .+ listed\.$/)).toBeVisible();
      await expect(page.getByRole("main").getByRole("link", { name: people.length ? "Meet the lab" : "Back to Home", exact: true }))
        .toHaveAttribute("href", people.length ? "/people/" : "/");
    }
  }
});

test("profile previews open the archive filtered to that member", async ({ page }) => {
  const professor = people.find(person => person.id === "yu-chieh-ho")!;
  const related = publications.filter(record => publicationMembers([professor], record).length).toSorted((a, b) => b.year - a.year);
  test.skip(related.length <= 3, "This export has no long professor publication list.");
  await page.setViewportSize({ width: 320, height: 780 });
  await page.goto("/people/");
  const profile = page.locator("#record-yu-chieh-ho");
  const preview = profile.locator('ol[aria-label="Related publications"] a');
  await expect(preview).toHaveText(related.slice(0, 3).map(record => record.title));
  const more = profile.getByRole("link", { name: `View all ${related.length} publications` });
  await expect(more).toHaveAttribute("href", "/publications/?member=yu-chieh-ho");
  if (mockedServices) {
    const member = page.locator("#record-fixture-member");
    await expect(member.locator("[data-related-records] a[href*='publications/#']")).toHaveCount(3);
    await expect(member.getByRole("link", { name: /View all .* publications/ })).toHaveCount(0);
    await expect(page.locator("#record-fixture-graduate").getByText("Related publications")).toHaveCount(0);
  }
  await more.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("combobox", { name: "Lab member" })).toHaveValue(professor.id);
  await expect(page.locator("[data-record]:visible")).toHaveCount(related.length);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
});

test("member and year filters preserve citation access and member history", async ({ page }) => {
  test.skip(!mockedServices, "Uses multi-member publication fixtures.");
  await page.goto("/publications/?member=unknown");
  const member = page.getByRole("combobox", { name: "Lab member" });
  const year = page.getByRole("combobox", { name: "Year" });
  const reset = page.getByRole("button", { name: "Reset filters" });
  const rows = page.locator("[data-record]:visible");
  await expect(member).toHaveValue("");
  await expect(rows).toHaveCount(5);
  await member.selectOption("yu-chieh-ho");
  await expect(rows).toHaveCount(4);
  await expect(page.locator("#record-fixture-paper")).toBeVisible();
  await member.selectOption("fixture-member");
  await expect(page).toHaveURL(/\?member=fixture-member$/);
  await expect(rows).toHaveCount(3);
  await expect(page.locator("#record-fixture-paper")).toBeVisible();
  await expect(page.locator("#record-fixture-paper-member")).toBeVisible();
  await page.reload();
  await expect(member).toHaveValue("fixture-member");
  await page.goBack();
  await expect(member).toHaveValue("yu-chieh-ho");
  await page.goForward();
  await expect(member).toHaveValue("fixture-member");
  await year.selectOption("2025");
  await expect(rows).toHaveCount(2);
  await year.selectOption("2024");
  await expect(page.getByText("No matching records.")).toBeVisible();
  await reset.click();
  await expect(page).toHaveURL(/\/publications\/$/);
  await expect(member).toHaveValue("");
  await expect(year).toHaveValue("");
  await expect(year).toBeFocused();
  await page.goto("/publications/?member=fixture-member#record-fixture-paper");
  await expect(page.locator("#record-fixture-paper")).toBeFocused();
  await expect(member).toHaveValue("fixture-member");
  await page.goto("/publications/?member=fixture-member#record-fixture-paper-old");
  await expect(page.locator("#record-fixture-paper-old")).toBeFocused();
  await expect(member).toHaveValue("");
  await expect(page).toHaveURL(/\/publications\/#record-fixture-paper-old$/);
});

test("profile archive links retain all citations without JavaScript", async ({ browser, baseURL }) => {
  const context = await browser.newContext({ javaScriptEnabled: false, baseURL });
  try {
    const page = await context.newPage();
    await page.goto("/people/");
    const more = page.locator("#record-yu-chieh-ho").getByRole("link", { name: /View all .* publications/ });
    test.skip(await more.count() === 0, "This export has no long professor publication list.");
    await more.click();
    await expect(page).toHaveURL(/\/publications\/\?member=yu-chieh-ho$/);
    await expect(page.locator("[data-record]:visible")).toHaveCount(publications.length);
    await expect(page.getByRole("combobox", { name: "Lab member" })).toHaveCount(0);
  } finally { await context.close(); }
});

test("without JavaScript People retains every record and working anchors", async ({ browser, baseURL }) => {
  const context = await browser.newContext({ javaScriptEnabled: false, baseURL });
  try {
    const page = await context.newPage();
    const member = people.find(person => person.email) ?? people[0];
    await page.goto("/people/" + (member ? "#" + encodeURIComponent(recordAnchor(member.id)) : ""));
    await expect(page.locator("[data-record]:visible")).toHaveCount(people.length);
    await expect(page.getByRole("group", { name: "Directory filters" })).toHaveCount(0);
    if (member?.email) await expect(page.getByRole("link", { name: member.email, exact: true })).toHaveAttribute("href", "mailto:" + member.email);
  } finally { await context.close(); }
});
