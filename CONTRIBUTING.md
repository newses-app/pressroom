# Contributing to Pressroom

Commands and code conventions are in [AGENTS.md](AGENTS.md), and the reasons behind the design in the [decision records](docs/adr/).

Everyone taking part follows the [code of conduct](https://github.com/newses-app/newses/blob/main/CODE_OF_CONDUCT.md) the `newses-app` repositories share. Report vulnerabilities privately, as the [security policy](.github/SECURITY.md) describes, never in a public issue.

## Issues

- Search first, then open a bug report or feature request with its form.
- Open an issue before starting a feature or a large change, so the scope is agreed before the code. A feature lands when a real site needs it.

## Pull requests

- Branch from `dev` and target `dev`; `main` is the released state.
- `pnpm check` passes; CI runs it on every pull request, and it must pass before the merge.
- Pull requests are squash-merged: the title becomes the commit's first line.
- Tests for the change sit next to the code (`*.test.ts`).
- Docs change in the same pull request, in the doc that owns the fact (`AGENTS.md`'s docs map).
- A change to the architecture, the public API, the dependencies sites get, or the scope comes with an ADR in `docs/adr/`.
- Link the issue it closes (`Closes #123`).

## License

Pressroom is licensed under [MIT](LICENSE). Contributions are accepted under the same license; there is no contributor license agreement.
