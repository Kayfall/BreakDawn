"""Compare local production servers with Playwright and Chromium. No analytics credentials needed."""
import json
import os
import statistics
import sys
from playwright.sync_api import sync_playwright

# Time the browser's own input event, not the Python to Chromium round trip.
SEARCH = """async queries => {
  const input = document.querySelector('input[type=search]');
  const change = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
  const times = [], signatures = [];
  for (const query of queries) {
    const old = document.querySelector('.hit')?.textContent;
    await new Promise(requestAnimationFrame);
    const start = performance.now();
    change.call(input, query);
    input.dispatchEvent(new Event('input', {bubbles:true}));
    const first = await new Promise(resolve => requestAnimationFrame(()=>resolve(performance.now())));
    while (!document.querySelector('.hit') || document.querySelector('.hit').textContent === old) {
      if (performance.now() - start > 10000) throw Error('No new results for '+query);
      await new Promise(requestAnimationFrame);
    }
    times.push([first-start, performance.now()-start]);
    signatures.push(Array.from(document.querySelectorAll('.hit'),h=>h.textContent));
  }
  return [times,signatures];
}"""


def sample(browser, url, width):
    context = browser.new_context(viewport={"width": width, "height": 850}, reduced_motion="reduce")
    page = context.new_page()
    workers = []
    page.on("worker", lambda worker: workers.append(worker))
    page.goto(url, wait_until="networkidle")
    sizes = page.evaluate("""()=>{
        const entries = [...performance.getEntriesByType('navigation'), ...performance.getEntriesByType('resource')]
            .filter(e=>e.name.startsWith(location.origin));
        const sum = es => es.reduce((s,e)=>s+e.encodedBodySize,0);
        return {load_bytes: sum(entries), js_bytes:sum(entries.filter(e=>e.name.includes('.js'))),
                first_paint:performance.getEntriesByName('first-contentful-paint')[0]?.startTime};
    }""")
    sizes["breakdown_open"] = page.evaluate("""async()=>{
        await new Promise(requestAnimationFrame);
        const start=performance.now();
        document.querySelector('.breakdown').click();
        while(!document.querySelector('.commentary h3')){
          if(performance.now()-start>5000) throw Error('Reader not ready');
          await new Promise(requestAnimationFrame);
        }
        return performance.now()-start;
    }""")
    page.wait_for_selector(".commentary h3")
    page.get_by_label("Close breakdown").click()
    page.get_by_role("button", name="Search", exact=True).click()
    page.wait_for_selector("input[type=search]")
    times, hits = page.evaluate(SEARCH, ["tabriz", "nabil", "bahau llah", "mulla husayn", "tabirz", "shiraz", "tehran"])
    sizes.update(first_search=times[0][1], next_search=statistics.median(t[1] for t in times[1:]),
                 typing_frame=statistics.median(t[0] for t in times))
    sizes["workers"] = len(workers)
    page.goto(url + "/people", wait_until="networkidle")
    sizes["people_html"] = page.evaluate("performance.getEntriesByType('navigation')[0].encodedBodySize")
    sizes["profile_open"] = page.evaluate("""async()=>{
      await new Promise(requestAnimationFrame);
      const start=performance.now();
      document.querySelector('.card').click();
      while(!document.querySelector('dialog[open] h3')){
        if(performance.now()-start>5000) throw Error("Directory not ready");
        await new Promise(requestAnimationFrame);
      }
      return performance.now()-start;
    }""")
    context.close()
    return sizes, hits


def main():
    urls = sys.argv[1:] or ["http://localhost:3000"]
    results = {}
    reference = None
    with sync_playwright() as p:
        browser = p.chromium.launch(
            executable_path=os.getenv("CHROMIUM", "/usr/bin/chromium"),
        )
        for trial in range(int(os.getenv("RUNS", "3"))):
            for width in [1440, 390]:
                for url in (urls if trial % 2 == 0 else reversed(urls)):
                    row, hits = sample(browser, url, width)
                    if reference is None:
                        reference = hits
                    assert hits == reference, "Search result text/order changed"
                    results.setdefault((url, width), []).append(row)
                    print(trial, width, url, json.dumps(row), flush=True)
        browser.close()

    for key, rows in results.items():
        medians = {
            k: round(statistics.median(r[k] for r in rows), 1)
            for k in rows[0]
        }
        print("median", key, medians)


if __name__ == "__main__":
    main()
