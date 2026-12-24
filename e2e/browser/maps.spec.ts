import { expect, test } from "@playwright/test";

/**
 * Every name on a Task 1 map fits inside its feature in a real browser (Phase 20). The content
 * check estimates text widths; this measures the sample map, down to the narrowest screen.
 */
for (const width of [320, 390, 1280]) {
  test(`names fit their features on a map at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/design-system");
    const labels = page.locator("[data-slot=map-label]");
    await expect(labels).toHaveCount(11);
    const misfits = await labels.evaluateAll((elements) =>
      elements
        .filter((element) => {
          const range = document.createRange();
          range.selectNodeContents(element);
          const text = range.getBoundingClientRect();
          const box = element.getBoundingClientRect();
          // A line may be a pixel or two taller than its unit; it is never wider.
          return text.width > box.width + 0.5 || text.height > box.height + 3;
        })
        .map((element) => element.textContent),
    );
    expect(misfits).toEqual([]);
  });
}
