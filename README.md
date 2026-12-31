# Auto-sort projects

[Paseo](https://paseo.sh)'s default workspace list, with projects and workspaces that sort themselves. See [OVERVIEW.md](OVERVIEW.md) ([简体中文](OVERVIEW.zh-CN.md)) for what it shows and its limits.

## Development

```bash
npm install
npm run typecheck
npm test
paseo plugin install "$PWD"
```

After a change, run `paseo plugin reload auto-sort-projects`.

- `shared/order.ts`: sort orders and which rows a section shows.
- `client/merge.ts`: when projects on several hosts share a section.
- `client/host-data.ts`: project keys, pull requests, checks and services, read from each host because plugin snapshots leave them out.
- `client/look.ts`: the default sidebar's measurements and colors, from Paseo 0.22.4.
