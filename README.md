# The Dawn-Breakers

A study reader for Nabíl’s narrative, translated and edited by Shoghi Effendi. Built with Next.js 16 App Router, strict TypeScript, React 19 and Tailwind CSS 4. The home page opens at Chapter I. Select Introduction in Contents for the title material and preface.

## Run locally

Use Node.js 24 LTS and npm. From the repository root run

```sh
npm ci
npm run dev
```

Open http://localhost:3000. Guest reading requires no credentials or database. Fonts and the sunrise banner are served locally.

For a production check, stop the development server and run

```sh
npm test
npm run build
npm start
```

The test command checks the book structure, 661 numbered footnotes, study entry types, paragraph references and TypeScript. The build prerenders Chapter I and generates a static JSON response for each section under `/sections/[id]`. The reader uses the URL fragment for navigation and caches sections in memory as they are requested. Footnotes, map code and glossary drafts load on demand. Opening Search starts a Web Worker that loads and indexes the full text locally. Searches reuse the worker until the page unloads. Browsers that block workers run the same search on the main thread. See [performance measurements and reproduction steps](PERFORMANCE.md). It renders up to 32 paragraphs at once. Use Continue reading at the end of a group. Guests keep their place, bookmarks and preferences in local storage on the current browser and origin.

## Parts and episodes

The main Contents menu groups 26 chapters into five parts. Select a chapter title to read from its start, or use the chevron to browse its episodes. Each episode opens at the first paragraph in its range. If Breakdown is open, it follows the jump to that paragraph and stays open. Selecting the same episode again returns to its start. A continued heading identifies the current episode when a 32-paragraph group starts midway through it. The epilogue is a single reading. The introduction and reference sections remain individually accessible.

To test episode jumps with the production server running, use the Python Playwright and Chromium setup in [PERFORMANCE.md](PERFORMANCE.md) and run `python scripts/episode-navigation.py http://localhost:3000`.

Edit [content/episodes.json](content/episodes.json) to adjust the guide. Each `start` is a one-based paragraph number in the local chapter. The range ends just before the next start or at the end of the chapter. The supplied Anís index numbers were matched by passage text, since they differ from local paragraph numbers. Keep the first start at 1 and the remaining starts strictly increasing. Episode headings are separate from the book text, so search, bookmarks and annotations retain their paragraph IDs.

## Write your study material

Edit [content/study.json](content/study.json). Leave the source text in [content/book.json](content/book.json) separate. Term definitions use the glossary drafts below unless you supply your own writing. Other missing entries display WIP. For example, the following fields can replace the four empty objects in the study file.

```json
{
  "profiles": { "Shaykh Ahmad-i-Ahsá’í": "WIP" },
  "definitions": { "Islám": "WIP" },
  "locations": { "Tihrán": "WIP" },
  "breakdowns": { "1-1": "WIP" }
}
```

- Replace WIP with your own plain text. Use `\n` for a new line. HTML is displayed as text.
- Use the canonical person, location or term shown in the drawer, including accents and capitalization. Every alias reads from the same entry.
- The first number in a breakdown key is the section index. Introduction is 0, chapters are 1–26, Epilogue is 27, appendix is 28, works consulted is 29, administrative divisions is 30, glossary is 31 and footnotes is 32. The second number is the paragraph number starting at 1. Visit /#3-41 to check chapter III, paragraph 41. Inserting paragraphs changes later keys and saved links.
- Edit [content/catalog.json](content/catalog.json) to manage the searchable grids at /people, /terms and /locations. Put named places in `locations` with an `aliases` array. Generic terms such as Masjid stay in `terms`. Locations have a purple dashed underline and a separate study entry. Keys are canonical display names. Add other names and spellings to the aliases array. The reader matches the longest listed phrase, ignoring case, diacritics, apostrophes and possessive endings. Unlisted words are plain text. Search lists up to 100 paragraphs, prioritizing direct matches over spacing variants and typos. Book and directory searches accept plain keyboard spellings. Drag the divider or focus it and use arrow keys to resize Search and Breakdown. On phones the stacked Breakdown pane adjusts vertically. Sizes are saved locally.
- Each person has one profile key. Keep the familiar title as the key when appropriate and use `fullName` for the full personal name shown underneath. Keep writing keyed by the first line. Put unambiguous alternative spellings and titles in `aliases`. The directory searches both names and all aliases.
- Each person has a tags array. Adding a tag automatically adds a filter. Tags and identities are editorial drafts based on the narrative, titles and numbered lists. Check the Needs review group, shared names, and historical roles before relying on the index. Numbers in parentheses distinguish namesakes by place and printed list number.
- [content/mentions.json](content/mentions.json) handles specific people in individual paragraphs. Map a paragraph ID to an exact source label and a profile key. This overrides the first occurrence of the label. Set local to true on profiles that should only match through these overrides. Run npm test after edits to check name matching.
- Use [content/contexts.json](content/contexts.json) to disambiguate existing highlights. A section number applies to that section. A paragraph ID overrides it for one paragraph. Map the exact matched label without a possessive ending to the profile key, or supply an ordered list of keys for multiple people in the same paragraph. For example, in 1-14 the name ‘Alí refers to two people. Contextual labels are searchable without becoming global aliases.
- Breakdown is available for narrative paragraphs through the epilogue. The pane sits alongside the reader or below it on phones. Adjust the frontMatter set and hasBreakdown in app/study.ts to change exclusions.
- The text was extracted from the supplied 2024 eBook version 2 PDF using its outline and layout. PDF line wraps, tables, paragraph boundaries, spellings and automatic name classifications need editorial review. The generated Contents replaces the printed contents. Original source notes appear via superscript numbers and are distinct from study material. The chapter banner adapts the supplied green-and-gold sunrise design.

## Location maps

Both location drawers share [LocationMap](app/location-map.tsx). The red circle is a separate responsive overlay. The first view uses a small Next.js rendition of the supplied [Iran map](public/iran.jpg). Clicking the map requests a higher-resolution view centred on the same position. The original JPEG is unchanged. Confirm rights and attribution for the supplied map before public distribution.

Each [map record](content/map.json) uses the exact location key from the catalogue. Store latitude and longitude in decimal degrees, north and east positive. The [projection](app/map-position.ts) is calibrated to the 10,000 × 8,619 image. Where a city symbol differs slightly from the projected position, `pixel` records the measured x and y from the top left. Recalibrate before replacing the base image. Places outside the extent, and Iraq as a whole, use the equirectangular [world map](public/world.svg) derived from [Natural Earth](https://www.naturalearthdata.com/) via world-atlas 2.0.2. Modern borders are for orientation.

The locations use the supplied map, geographic context from the book, Anís and [GeoNames](https://www.geonames.org/) via cities.json 1.1.67 ([CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)). Coordinates are rounded for display at this scale. Use `area` for an approximate vicinity, `region` for a representative point, or `note` when the location cannot be plotted responsibly. Historical sites are subject to review. Sabzih-Maydán has separate Babol and Tehran readings. Chapter XXI opens the Tehran reading. Run `npm test` for coverage, map bounds and calibration checks.

## Reviewing the glossary

[content/glossary.json](content/glossary.json) contains original study drafts for all 285 Terms entries. Each uses the exact catalogue key and includes a contextual definition, two illustrative sentences, equivalents, related vocabulary and reader paragraph IDs. The examples illustrate usage. Look up a form such as *extolled* or *effusions* to find the entry for *extol* or *effusion*. The catalogue uses aliases to share one definition across multiple forms. Equivalents include alternate spellings and translations when a title has no synonym. Review these editorial glosses before treating them as authoritative.

Edit a draft directly to retain its layout, or add a non-WIP plain-text definition to [content/study.json](content/study.json) to replace the whole entry in both drawers. Removing the override restores the draft. Update passage IDs if the book is resegmented. Run `npm test` after edits.

Sources consulted include the supplied edition of *The Dawn-Breakers* (especially its glossary and footnotes), [Nabíl’s narrative on Anís](https://anis.oceanlibrary.com/doc/the-dawn-breakers-nabil-zarandi-21308), [Wendi Momen, ed., A Basic Bahá’í Dictionary on Anís](https://anis.oceanlibrary.com/doc/a-basic-bahai-dictionary-wendi-momen-general-956281) and [Webster’s English Dictionary](https://github.com/matthewreagan/WebstersEnglishDictionary) via the websters-english-dictionary 2.0.0 data. Webster’s historical spellings sometimes differ from those in the book. The lunar month sequence was cross-checked against [moment-hijri 3.0.0](https://www.npmjs.com/package/moment-hijri/v/3.0.0). References are for further reading. No external lookup or API key is needed at runtime.

## Reviewing the people index

The People directory groups profiles by the number of distinct narrative paragraphs linking to each person. Repeated names and aliases count once per paragraph. Sections 1–27 include the epilogue and exclude the rosters listed in [app/prominence.ts](app/prominence.ts). Profiles with no matching narrative paragraphs appear under **Additional figures**. Group totals cover the full directory. Search, role and book index filters narrow the results together.

The People page includes an **In the book index** filter. The supplied eight-page *The Dawn-Breakers, Index.pdf* contains 138 personal headings and cross-references mapped to 134 profiles. The PDF is selective. Keep profiles independently attested in the narrative, rosters and notes even if they lack a heading. The optional `indexEntries` array records searchable headings and the page of the uploaded PDF (1–8). Page numbers refer to the index itself. The reader's paragraph IDs refer to the ebook. Individual occurrences still require editorial review.

Examples include the two ‘Abbás-Qulí Kháns in the Nayríz and Tabarsí accounts. They have separate cards. The name Radá’r-Rúh and Mullá Muhammad-Ridá in 22-18 point to the Manshádí profile, separate from the men listed at 20-74 and 20-172. Spelling differences such as ‘Abdu’l-Qasím in the index and Abu’l-Qásim in the narrative warrant editorial review.

The index uses the supplied edition and the chapter people and biography tools in [Anís, Ocean Library, The Dawn-Breakers, work 21308](https://anis.oceanlibrary.com/doc/the-dawn-breakers-nabil-zarandi-21308). The editions have different paragraph numbering. Reader IDs below refer to the supplied edition.

| Reader passages | Identity evidence |
| --- | --- |
| 3-37, 20-58 to 20-62 | The brother and nephew of Mullá Husayn are distinguished from the other Muhammad-Báqir, the standard-bearer. |
| 6-3, 9-6, 20-124 | Mullá Shaykh ‘Alí is called Azim. The separate Tabarsí roster entry stays distinct. |
| 8-23, 21-17 | Mullá ‘Abdu’l-Karím is also named Mírzá Ahmad and Mírzá Ahmad-i-Katib. |
| 17-13, 23-9 to 23-19 | Anís and Muhammad-‘Alíy-i-Zunúzí share a profile. |
| 3-39, 26-42 | Táhirih, Qurratu’l-‘Ayn, Fátimih, Umm-i-Salmih and Zakíyyih are linked in context. |

Use **Needs review** to prioritize editorial checks. Some passages only give a first name, title or relationship. Keep those identifiers when a fuller name is uncertain. Tests check source preservation, profile reachability and known namesakes. They cannot establish historical identity or exhaustive coverage.

## Project map and checks

app/layout.tsx loads fonts and metadata. app/page.tsx supplies chapter metadata and the opening text. app/reader.tsx manages navigation, settings, bookmarks and dialogs. app/use-sections.ts loads missing text. app/search-panel.tsx coordinates requests to app/search.worker.ts. app/passage.tsx renders annotated text and paragraph controls. app/catalog.ts matches people, terms and locations. app/directory.tsx renders all three indexes. app/style.css contains the responsive layout and color themes. After edits, check chapter navigation, drawer switching, Escape, a footnote, a saved paragraph after reload, and a search result beyond paragraph 32 on a narrow and wide screen.

## GitHub and Vercel

1. Review the changes and publication rights before uploading. The source text is © Bahá’í International Community. The repository software license does not grant rights to redistribute the book.
2. Commit the reviewed files on a feature branch, push to GitHub and merge through a pull request. Include package-lock.json for reproducible installs.
3. In Vercel, choose Add New → Project, import the GitHub repository and select Next.js. Use the repository root, Node.js 24, npm ci and npm run build. Leave the output directory on the framework default. Guest reading needs no environment variables. For sign-in, see Google accounts below.
4. Check the preview deployment with the tests above. Select the intended production branch in project settings and deploy it. Future pushes to that branch trigger production builds. Roll back from Deployments if needed.

The reader requires no database, runtime API, scheduled tasks or paid add-ons. Check Vercel Hobby usage limits and non-commercial eligibility before publishing. Browser data does not transfer between preview and production domains.

Keep any future secrets in .env.local and Vercel project environment variables, scoped separately for preview and production. Never commit credentials, put them in content files or expose them through NEXT_PUBLIC_ variables. All bundled study material is public.

## Google accounts

Signing in with Google creates a Supabase Auth user on the first visit. The reader checks the session on startup. Opening the reader or reloading restores the last paragraph and the relative position within long paragraphs. A fresh link to a passage takes priority. Guests can import existing local bookmarks from **My study** after signing in. The guest originals remain on this browser.

- Select words within a paragraph to open the floating toolbar. Pick amber, mint or rose to highlight them, or choose **Note** and click the checkmark to save. The selection stays blue while you write. Tap a saved passage to edit it. Each selection can have its own private note. A new highlight replaces overlapping highlights. Earlier paragraph notes remain editable from the note icon beside their paragraph.
- **Account** shows the Google profile name and photo when available. Click the name to save a custom Break Dawn display name without changing Google. The four My study cards open progress, notes, highlights and bookmarks.
- **My study** lists notes and highlights with links back to the passages. Mark episodes complete after their last paragraph or in **Progress**. Completing all episodes completes a chapter. The chapter control marks or clears all its episodes at once.
- Signed-in readers sync bookmarks, theme, text size, saved notes, highlights, completion and reading position. Changes to separate items are independent. The latest successful write wins for the same item. Data refreshes on opening the reader, returning to the tab, reconnecting or choosing **Refresh from account**. A refresh during reading does not move the reader.
- Position updates are throttled to once per 30 seconds during scrolling, with a final save attempted on hiding or leaving the page. **Account → Sync my reading position** can be turned off to clear the cloud position and resume locally on that device. Other study data continues syncing. Unsynced edits are held in memory. Retry failed saves before leaving.
- Apply [the reader migrations](supabase/migrations) in filename order once per Supabase project with the Data API enabled. The server uses the reader’s session for study requests. Row-level security limits access to the owner. Notes are private between accounts but are readable by database administrators. Deleting an account cascades to its study items. Guest data persists until cleared on that device.
- Keep chapter and paragraph identifiers, episode starts and rendered text offsets stable. Migrate affected keys when renumbering or editing passages.

1. In Supabase Authentication, enable sign-ups and Google. Disable email, anonymous sign-ins, manual linking and other providers. Keep nonce checks enabled. Use the Google provider's exact callback URL ending in `/auth/v1/callback` as the authorized redirect URI on a Google **Web application** OAuth client. Store the Google client ID and secret in Supabase's Google provider settings.
2. Set the Supabase Site URL to `https://break-dawn.vercel.app` and allow `https://break-dawn.vercel.app/auth/callback` as the app redirect. Removed email flows do not require additional redirects. Use only basic Google sign-in scopes. Add your tester in Google Auth Platform → Audience while in Testing.
3. In Vercel Production configure `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` as Config. Set `SUPABASE_SECRET_KEY` as a server-only Secret for deletion. This key bypasses row level security. Never send it to clients or untrusted preview builds. The default Vercel origin is the production URL above. To change domains set `NEXT_PUBLIC_SITE_URL` to the exact HTTPS origin without a trailing slash and update both providers. Redeploy after configuration changes.
4. For local OAuth use a separate test project and ignored `.env.local` with corresponding keys. Allow `http://localhost:3000/auth/callback` on that project. Keep production keys out of development. The browser returns to the same tab for the PKCE exchange. The server sets HTTP-only, SameSite=Lax cookies, secure on HTTPS. The static reader uses same-origin account and study routes to read and refresh sessions.
5. Before public launch, review Google branding, privacy disclosures and terms. Test cancellation, login, account switching and sign-out with a test account. Deletion requires explicit confirmation and a Google OAuth sign-in within five minutes. Use only a disposable account for a real deletion check. This deletes the Supabase user and leaves the Google account intact. Enable row level security and test isolation before adding any synced user data.

### Local browser test

Use an unconfigured production build with no real credentials. With Python Playwright and Chromium installed as in PERFORMANCE.md, run the following after `npm run build`.

```sh
NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54329 NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=test-public SUPABASE_SECRET_KEY=test-private npm start -- -H 127.0.0.1 -p 3055
```

In another terminal run `python scripts/account-test.py`. The script starts local Auth and database API stand-ins. It checks guest resume, signed-in resume in a fresh browser context, position preferences, bookmarks, highlights, notes and completion. It exercises the OAuth redirect, browser cookies, sign-out, deletion confirmation and checks rejection of cross-origin, unauthenticated, mismatched and stale deletion attempts. It does not validate live provider configuration.
