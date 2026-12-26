# Security policy

## Supported versions

Only the latest release gets security fixes. Upgrade to it before reporting, and see whether the problem is still there.

## Reporting a vulnerability

Report it privately with [Report a vulnerability](https://github.com/newses-app/pressroom/security/advisories/new) on this repository's Security tab, never in a public issue, discussion, or pull request. Include:

- the Pressroom, Vite, and Node versions;
- steps to reproduce, and what an attacker gains.

Pages are compiled as Vue templates, so a site's Markdown is trusted code: that it can run scripts is not a vulnerability.

Reports are acknowledged within 7 days. The fix ships in a new release, and the advisory is published with it, crediting you unless you'd rather not be named.
