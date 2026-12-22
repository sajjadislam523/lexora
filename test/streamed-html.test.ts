import { describe, expect, it } from "vitest";

import { main, shown } from "../e2e/streamed-html";

/**
 * The e2e helper that reads a page as the browser shows it (P9.10b): streamed segments move into
 * their Suspense boundaries, whichever shape React chose.
 */
const SKELETON = '<div role="status"><span>Loading…</span></div>';
const ROW = '<ul><li><div><a href="/writing/attempts/1">One</a></div></li></ul>';

describe("shown", () => {
  it("moves a streamed segment into its pending boundary, out of the hidden div", () => {
    const html = `<html><body><main><h1>Lab</h1><!--$?--><template id="B:0"></template>${SKELETON}<!--/$--></main></body><div hidden id="S:0"><section><div><div>${ROW}</div></div></section></div><script>$RC("B:0","S:0")</script></html>`;
    const page = main(html);
    expect(page).toContain(ROW);
    expect(page).not.toContain("Loading…");
    expect(page).not.toContain("<template");
    expect(shown(html)).not.toContain("hidden id=");
    expect(shown(html)).toContain("<script>$RC");
  });

  it("leaves a boundary sent in place as it is", () => {
    const html = `<main><h1>Lab</h1><!--$--><section>${ROW}</section><!--/$--></main>`;
    expect(shown(html)).toBe(html);
    expect(main(html)).toContain(ROW);
  });

  it("reads hexadecimal ids", () => {
    const html = `<main><!--$?--><template id="B:a"></template>${SKELETON}<!--/$--></main><div hidden id="S:a">${ROW}</div>`;
    expect(main(html)).toContain(ROW);
    expect(main(html)).not.toContain("Loading…");
  });

  it("keeps a fallback whose content hasn't come", () => {
    const html = `<main><!--$?--><template id="B:1"></template>${SKELETON}<!--/$--></main>`;
    expect(shown(html)).toBe(html);
    expect(main(html)).toContain("Loading…");
  });

  it("fills a placeholder from its own segment, as a page under a loading file arrives", () => {
    const html = `<main><!--$?--><template id="B:0"></template>${SKELETON}<!--/$--></main><div hidden id="S:0"><template id="P:1"></template><!--$--><!--/$--></div><div hidden id="S:1"><div><h1>History</h1>${ROW}</div></div><script>$RS("S:1","P:1");$RC("B:0","S:0")</script>`;
    const page = main(html);
    expect(page).toContain("<h1>History</h1>");
    expect(page).toContain(ROW);
    expect(page).not.toContain("<template");
    expect(page).not.toContain("Loading…");
  });

  it("fills a boundary that arrives inside another one's segment", () => {
    const html = `<main><!--$?--><template id="B:0"></template>${SKELETON}<!--/$--></main><div hidden id="S:0"><p>Outer</p><!--$?--><template id="B:1"></template><i>inner fallback</i><!--/$--></div><div hidden id="S:1">${ROW}</div>`;
    const page = main(html);
    expect(page).toContain("<p>Outer</p>");
    expect(page).toContain(ROW);
    expect(page).not.toContain("fallback");
    expect(page).not.toContain("Loading…");
  });
});
