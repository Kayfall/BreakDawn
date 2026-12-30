# Reader performance

## Reproduce the comparison

Use two separate checkouts with the same Node.js version and lockfile. The baseline is `a4c6cdc`. Run `npm ci` and `npm run build` in each. Start one production server per checkout with `npm start -- -p 3510` for the baseline and `npm start -- -p 3512` for the optimized version.

In the optimized checkout, run the optional benchmark in a Python virtual environment. Set `CHROMIUM` to a local Chromium executable if it differs from the path below.

```sh
python3 -m venv /tmp/breakdawn-bench
/tmp/breakdawn-bench/bin/pip install playwright
CHROMIUM=/usr/bin/chromium RUNS=3 /tmp/breakdawn-bench/bin/python scripts/benchmark.py http://localhost:3510 http://localhost:3512
```

The script creates a fresh browser context for each sample, with reduced motion and a viewport of 1440 × 850 or 390 × 850. It alternates server order between trials and checks that the displayed results and ordering agree for seven queries. The first query is `tabriz`, followed by `nabil`, `bahau llah`, `mulla husayn`, `tabirz`, `shiraz` and `tehran`.

- Initial bytes sum same-origin encoded response bodies at network idle, before opening Search. JavaScript is a subset of that total. A reader who opens Search also downloads the full book for the worker.
- First contentful paint comes from the browser's Paint Timing API. Panel times measure a simulated click until the heading appears in the DOM.
- Typing delay measures input dispatch to the next animation frame across the seven queries. Result latency measures input dispatch to a changed first result. The first query is sent as soon as the search field appears. Later searches reuse the index. Each trial reports the median across later queries and the median across typing samples.
- Times are local lab measurements. Phone width uses the same desktop Chromium engine and CPU. Actual devices, server caching, connectivity and load will affect these numbers.

## Results

Medians of three trials per build and width, using Node.js 24.22.3, Playwright 1.62.0 and Chromium 156 on Linux. Each cell shows baseline → optimized.

| Metric | Desktop | Phone width |
| --- | ---: | ---: |
| Initial response bodies, bytes | 1,208,389 → 630,629 | 1,208,389 → 630,629 |
| Initial JavaScript, bytes | 755,088 → 166,933 | 755,088 → 166,933 |
| First contentful paint, ms | 2,440 → 1,204 | 1,568 → 1,024 |
| Search input to next frame, ms | 93.6 → 17.6 | 107.8 → 14.8 |
| First search result, ms | 463.4 → 634.7 | 320.6 → 661.2 |
| Subsequent search results, ms | 93.5 → 91.0 | 101.5 → 94.9 |
| People profile opening, ms | 266.4 → 189.8 | 150.3 → 78.8 |
| Breakdown opening, ms | 65.4 → 61.9 | 51.0 → 77.3 |

Initial transfer fell 47.8% and initial JavaScript fell 77.9%. Input could update 81–86% sooner while the worker handled search. The first search incurred an additional 171–341 ms when entered immediately, since opening Search now loads the text and prepares the index. Subsequent queries reused it. All seven result sets and their order matched across the 12 runs.

Treat timing differences as indicative. In particular, phone-width Breakdown opening ranged from 31–163 ms before and 27–200 ms after. Its median rose by 26 ms. More samples on physical devices would be needed to establish a reliable change for that interaction.
