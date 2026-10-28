"use strict";

const assert = require("node:assert/strict");
const path = require("node:path");
const test = require("node:test");
const { build } = require("esbuild");
const { chromium } = require("playwright");

const root = path.resolve(__dirname, "..");

const harness = `
import React from "react";
import { createRoot } from "react-dom/client";
import { ThemeProvider } from "@mui/material/styles";
import { VisionUIControllerProvider } from "context";
import { visionTheme } from "./preview/ui/theme.js";
import CalendarWorkspace from "./preview/ui/features/planning/CalendarWorkspace.jsx";

const agenda = {
  days: [
    ...Array.from({ length: 7 }, (_, index) => {
      const weekday = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"][index];
      const day = index + 11;
      return {
        date: "2026-10-" + String(day).padStart(2, "0"),
        label: weekday + ", October " + day + ", 2026",
        weekday,
        dayOfMonth: day,
        count: index === 0 ? 8 : 0,
        today: index === 0
      };
    }),
  ],
  events: [
    { id: "job-1", title: "Review", date: "11 Oct", dateKey: "2026-10-11", route: "zakazka", routeId: "job-1" },
    ...Array.from({ length: 6 }, (_, index) => ({
      id: "event-" + index,
      title: "Decision " + (index + 1),
      date: "11 Oct",
      dateKey: "2026-10-11",
      route: "terminy",
      routeId: "event-" + index
    })),
    { id: "long-event", title: "LongCalendarTitle".repeat(16), date: "11 Oct", dateKey: "2026-10-11", route: "zakazka", routeId: "job-long" }
  ],
  empty: false
};
const rootNode = createRoot(document.getElementById("root"));
window.__navigated = [];
window.__agenda = agenda;
window.__renderWorkspaces = data => rootNode.render(
  <ThemeProvider theme={visionTheme}>
    <VisionUIControllerProvider>
      <CalendarWorkspace agenda={data.agenda} onNavigate={(route, id) => window.__navigated.push([route, id])} />
    </VisionUIControllerProvider>
  </ThemeProvider>
);
window.__renderWorkspaces({ agenda });
`;

async function renderHarness(t) {
  const bundle = await build({
    absWorkingDir: root,
    stdin: { contents: harness, resolveDir: root, sourcefile: "workspaces-harness.jsx", loader: "jsx" },
    bundle: true,
    write: false,
    format: "iife",
    platform: "browser",
    target: ["es2020"],
    define: { "process.env.NODE_ENV": JSON.stringify("production") },
    alias: {
      assets: path.join(root, "preview/ui/vendor/vision-ui/src/assets"),
      components: path.join(root, "preview/ui/vendor/vision-ui/src/components"),
      context: path.join(root, "preview/ui/vendor/vision-ui/src/context"),
      examples: path.join(root, "preview/ui/vendor/vision-ui/src/examples")
    },
    jsx: "automatic",
    loader: { ".js": "jsx", ".png": "dataurl", ".woff2": "dataurl", ".css": "empty" },
    legalComments: "none"
  });
  const browser = await chromium.launch({ headless: true });
  t.after(async () => browser.close());
  const page = await browser.newPage();
  const pageErrors = [];
  page.on("pageerror", error => pageErrors.push(error.message));
  await page.setContent('<!doctype html><html><body style="margin:0;background:#060b26"><div id="root"></div></body></html>');
  await page.addScriptTag({ content: bundle.outputFiles[0].text });
  return { page, pageErrors };
}


test("CalendarWorkspace renders a mobile agenda without hiding events or losing navigation targets", async t => {
  const { page, pageErrors } = await renderHarness(t);
  const calendar = page.getByRole("region", { name: "Calendar schedule" });
  await calendar.waitFor({ timeout: 5000 });
  const weekCard = calendar.locator("section.MuiCard-root[aria-label=\"This week\"]");
  assert.equal(await weekCard.count(), 1, "the week picker uses the pinned Card surface");
  const cardStyle = await weekCard.evaluate(element => {
    const style = getComputedStyle(element);
    return { radius: style.borderRadius, shadow: style.boxShadow, padding: style.padding,
      gap: style.gap, gradient: style.backgroundImage, backdrop: style.backdropFilter };
  });
  assert.equal(cardStyle.radius, "20px");
  assert.notEqual(cardStyle.shadow, "none");
  assert.equal(cardStyle.padding, "24px");
  assert.equal(cardStyle.gap, "16px");
  assert.match(cardStyle.gradient, /^linear-gradient\(/);
  assert.equal(cardStyle.backdrop, "blur(120px)");
  const dayPicker = calendar.getByRole("group", { name: "Days this week" });
  assert.equal(await dayPicker.count(), 1, "Calendar must expose the current week as date controls");
  const dayButtons = dayPicker.getByRole("button");
  assert.equal(await dayButtons.count(), 7, "all seven days must be selectable");
  assert.equal(await dayPicker.getByRole("button", { name: /Sunday/ }).getAttribute("aria-pressed"), "true",
    "today must be selected when the week opens");
  const selectedSchedule = calendar.getByRole("region", { name: "Selected day schedule" });
  assert.equal(await selectedSchedule.count(), 1, "the selected day's agenda must be a distinct workspace surface");
  assert.equal(await selectedSchedule.evaluate(element => element.classList.contains("MuiCard-root")), true,
    "the selected day surface uses the pinned Card component");
  const agendaList = selectedSchedule.getByRole("list", { name: "Week agenda" });
  assert.equal(await agendaList.locator("[data-calendar-event]").count(), 8,
    "the selected day must show every event");
  assert.equal(await selectedSchedule.getByText("8 events", { exact: true }).count(), 1);
  await dayPicker.getByRole("button", { name: /Monday/ }).click();
  await page.evaluate(() => window.__renderWorkspaces({
    agenda: { ...window.__agenda, events: window.__agenda.events.slice() }
  }));
  assert.equal(await dayPicker.getByRole("button", { name: /Monday/ }).getAttribute("aria-pressed"), "true",
    "refreshing event data for the same week must preserve the selected date");
  assert.equal(await agendaList.locator("[data-calendar-event]").count(), 0,
    "changing dates must filter the agenda to the selected date");
  assert.equal(await selectedSchedule.getByText("0 events", { exact: true }).count(), 1);
  await calendar.getByText("No events scheduled for this day.", { exact: true }).waitFor();
  await dayPicker.getByRole("button", { name: /Sunday/ }).click();
  assert.equal(await agendaList.locator("[data-calendar-event]").count(), 8);
  assert.equal(await calendar.getByText("Sunday, October 11, 2026 (Today)", { exact: true }).count(), 1);
  assert.equal(await calendar.getByText("LongCalendarTitle".repeat(16), { exact: true }).count(), 1,
    "long event names must remain readable instead of being clipped or truncated");
  await calendar.getByRole("button", { name: "Review", exact: true }).click();
  assert.deepEqual(await page.evaluate(() => window.__navigated), [["zakazka", "job-1"]]);
  await page.setViewportSize({ width: 320, height: 800 });
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), true,
    "the agenda must not force horizontal page scrolling on a narrow phone");
  assert.deepEqual(pageErrors, []);

  await page.evaluate(() => window.__renderWorkspaces({ agenda: null }));
  await page.getByText("Calendar data is unavailable.", { exact: true }).waitFor({ timeout: 5000 });
  await page.evaluate(() => window.__renderWorkspaces({
    agenda: { days: [], events: [], empty: true }
  }));
  await page.getByText("Nothing scheduled in this range.", { exact: true }).waitFor({ timeout: 5000 });
});
