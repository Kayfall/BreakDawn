# The Dawn-Breakers

A study reader for Nabíl’s narrative, translated and edited by Shoghi Effendi. Built with Next.js 16 App Router, strict TypeScript, React 19 and Tailwind CSS 4. The home page opens at Chapter I. Select Introduction in Contents for the title material and preface.

## Run locally

Use Node.js 24 LTS and npm. From the repository root run

```sh
npm ci
npm run dev
```

Open http://localhost:3000. No credentials, external services or database are required. Fonts and the illustrative dawn landscape are served locally.

For a production check, stop the development server and run

```sh
npm test
npm run build
npm start
```

The test command checks the book structure, 661 numbered footnotes, study entry types, paragraph references and TypeScript. The build creates a prerendered root page. The reader uses the URL fragment for navigation and loads the book in the browser for local search. It renders up to 32 paragraphs at once. Use Continue reading at the end of a group. Bookmarks and reader preferences stay in local storage on the current browser and origin.

## Write your study material

Edit [content/study.json](content/study.json). Leave the source text in [content/book.json](content/book.json) separate. Missing entries display WIP. For example, the following fields can replace the three empty objects in the study file.

```json
{
  "profiles": { "Shaykh Ahmad-i-Ahsá’í": "WIP" },
  "definitions": { "Islám": "WIP" },
  "breakdowns": { "1-1": "WIP" }
}
```

- Replace WIP with your own plain text. Use `\n` for a new line. HTML is displayed as text.
- Use the exact name or term shown in the drawer, including accents and capitalization. Add separate entries for variant spellings. Identical display names currently share an entry.
- The first number in a breakdown key is the section index. Introduction is 0, chapters are 1–26, Epilogue is 27, appendix is 28, works consulted is 29, administrative divisions is 30, glossary is 31 and footnotes is 32. The second number is the paragraph number starting at 1. Visit /#3-41 to check chapter III, paragraph 41. Inserting paragraphs changes later keys and saved links.
- Extend the people and terms arrays for highlighted phrases. The matcher in app/study.ts also recognizes common titles, transliteration marks and glossary headwords. Use ordinary words and spaces for new phrases. Test overlapping names. People open Profile and terms open Definition. Both views are available in the same drawer. Click an unmarked word or use Search → Look up to open it. Search ignores accents and apostrophes and lists up to 100 matching paragraphs.
- The text was extracted from the supplied 2024 eBook version 2 PDF using its outline and layout. PDF line wraps, tables, paragraph boundaries, spellings and automatic name classifications need editorial review. The generated Contents replaces the printed contents. Original source notes appear via superscript numbers and are distinct from study material. The banner is an original illustrative landscape, not a historical plate.

## Project map and checks

app/layout.tsx loads fonts and metadata. app/page.tsx manages navigation, settings, search, bookmarks and dialogs. app/passage.tsx renders interactive words and paragraph controls. app/style.css contains the responsive layout and color themes. After edits, check chapter navigation, drawer switching, Escape, a footnote, a saved paragraph after reload, and a search result beyond paragraph 32 on a narrow and wide screen.

## GitHub and Vercel

1. Review the changes and publication rights before uploading. The source text is © Bahá’í International Community. The repository software license does not grant rights to redistribute the book.
2. Commit the reviewed files on a feature branch, push to GitHub and merge through a pull request. Include package-lock.json for reproducible installs.
3. In Vercel, choose Add New → Project, import the GitHub repository and select Next.js. Use the repository root, Node.js 24, npm ci and npm run build. Leave the output directory on the framework default. No environment variables are needed.
4. Check the preview deployment with the tests above. Select the intended production branch in project settings and deploy it. Future pushes to that branch trigger production builds. Roll back from Deployments if needed.

The reader requires no database, runtime API, scheduled tasks or paid add-ons. Check Vercel Hobby usage limits and non-commercial eligibility before publishing. Browser data does not transfer between preview and production domains.

Keep any future secrets in .env.local and Vercel project environment variables, scoped separately for preview and production. Never commit credentials, put them in content files or expose them through NEXT_PUBLIC_ variables. All bundled study material is public.
