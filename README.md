# Pagepair

[Try the migration check](https://cobysmckinney.github.io/pagepair/)

Compare two saved HTML pages in a browser before moving to a new site or changing a template. The built-in example has three deliberate changes. Expand each finding for a suggested follow-up, or export the findings as a CSV file.

## Run locally

Download the repository and open `index.html` in a modern browser. No package install, account, API or server is needed. Choose **Clear**, enter the actual page addresses, open or paste both HTML snapshots, then choose **Compare pages**.

The address fields resolve relative links. They do not fetch pages. Page content stays in the current tab. The CSV can include paths, titles and text from your files, so review it before sharing it.

## What to verify

- Changes to the title, primary heading, meta description, robots directives or canonical links.
- Removed internal links, repeated path separators and changed page paths.
- Lost quote links, click-to-call links or forms. Quote detection uses English keywords. The comparison ignores fragments and query strings.

The tool compares static source. Verify actual redirects, rendered navigation, form delivery, HTTP response headers and analytics separately. Use a staging copy for tests that submit data. A review finding can describe an intentional change.

## Reproduce the example

1. Load the example. The results show a new indexing restriction, a missing quote link and a path with an extra slash.
2. Copy all the current HTML to the new panel, compare again and check for zero findings.
3. Restore the example and export the CSV. The file should include three rows plus a header.

Built and tested with OpenAI Codex. The demonstration uses fictional content. Inter and Roboto Mono are bundled under the SIL Open Font License. Their license files are in `fonts/`.
