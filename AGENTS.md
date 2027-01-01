# Conventions for this repository

> **Edits to this file need manual review.** Don't change AGENTS.md on your own:
> propose the change and ask Lukas M. Süss (mechadense) to review it first.

Small interactive demos by Lukas M. Süss (aka mechadense), published with GitHub Pages
(branch `main`, folder `/` root).
Live: https://mechadense.github.io/interactive_demos/

## Repo layout

```
index.html        generic landing page, lists all demos
README.md         one line per demo, plus the license section
LICENSE           Mozilla Public License 2.0 (code)
LICENSE-CONTENT   CC BY-SA 4.0 (text and figures)
AGENTS.md         this file
.nojekyll         keep it (serve files as they are)
<demo-folder>/    one folder per demo, all its files inside
  index.html      entry page of that demo
```

## Working on an existing demo

Bug fixes and new features are welcome, from people and from their AI agents.

**What fits**
- Bug fixes, better sources for numbers, and ideas listed in the demo's `IDEAS.md`.
- For a larger feature, or an idea that is not listed, open an
  [issue](https://github.com/mechadense/interactive_demos/issues) first and wait
  for an answer before building it.

**Pull requests**
- One topic per pull request, in one demo's folder.
- Say what changes for someone using the page. Add a screenshot if it looks different.
- Say which AI model helped, if any, and what you checked yourself.
- Lukas reviews and merges. Contributions come under the licenses of this repo.

**Keep as it is**
- Plain HTML, CSS and JavaScript: no build step, no libraries from other servers.
- Credit line, license footer and third-party notes.
- Plain, direct sentences. Graphics first, long explanations in folded sections.
- Every number has a source, or is marked as an estimate.

**Strained shell generator**
- Read `IDEAS.md` for the vision and `tests/README.md` for the tests. Run the tests
  that cover your change and name them in the pull request.
- Files saved with earlier versions must still open and give the same part.
- Renew the stored results of the examples (`--write`) only if the change is meant
  to alter them, and say why.

## Adding a demo

1. Create a new folder with a short lowercase name using hyphens, e.g.
   `proglang-parser-playground`, `cad-gear-generator` or
   `strained-shell-nanostructure-generator`.
   Put everything for that demo inside it. Don't change other demos' folders.
2. The entry file is `<demo-folder>/index.html`. Use only relative paths to its own
   files. Prefer self-contained pages (no build step). If a build step is needed,
   commit the built output into the folder.
3. Near the top of the demo page:
   - a back link: `<a href="../">← all demos</a>`
   - a credit line: "Vibe coded by Lukas M. Süss (aka mechadense) using
     <AI model name> – <YYYY-MM-DD>", with "mechadense" linking to
     https://github.com/mechadense
   - if it's not fully checked: a short work-in-progress note linking to
     https://github.com/mechadense/interactive_demos/issues
4. At the bottom of the demo page, a license footer:
   - "Code: MPL 2.0 · Text and figures: CC BY-SA 4.0", linking to `LICENSE` and
     `LICENSE-CONTENT` on GitHub
   - a "Not covered" line naming any third-party material on the page
     (excerpts, scans, quotations, images), with its source. Leave the line out
     if there is none.
5. Optional link-preview tags in the demo's `<head>`: meta description, og:title,
   og:description, og:image with an ABSOLUTE URL
   (`https://mechadense.github.io/interactive_demos/<demo-folder>/preview.png`,
   1200×630), and `twitter:card` = `summary_large_image`.
6. Add the demo to the landing page `index.html`: one `<li>` in the existing list,
   same markup as the existing entries: a link to `<demo-folder>/` plus a one-line
   `<p>` description. Keep the landing page minimal and generic.
7. Add one line to `README.md`, in the list above the license section:
   `- [<demo-folder>](<demo-folder>/) – <one-line description>`
8. Keep images reasonably small (PNG/WebP, a few hundred KB).
9. Commit with a clear message and push to `main` (or open a pull request if you
   can't push). Pages updates within a minute or two.
