# Deploying

`pressroom build` writes files that any static host can serve, at the root of a domain.

## What the host does

| For | The host |
|---|---|
| A folder's URL, `/guide/` | Serves its `index.html` |
| A URL that no file has | Answers with `404.html`, and the status 404 |
| A site with `cleanUrls` | Serves `/guide/install.html` at `/guide/install` |
| Files in `/assets/` | Can have browsers keep them forever: their names change with their content |
| Everything else | Has browsers ask whether the file has changed |

Keep the last build's `/assets/` for a while after a new one. A reader with a page open still loads the site's other pages from there.

## In CI

- A page's `lastUpdated`, and its date in the sitemap, is the time of its last commit, so a build needs the repository's whole history. `actions/checkout` fetches it with `fetch-depth: 0`.
- Dead links fail the build. List what the host serves from elsewhere in `ignoreDeadLinks`.

## Content security policy

Pages load their scripts and styles from the site itself. The docs theme adds one inline script, the same on every page, whose hash goes in `script-src`.
