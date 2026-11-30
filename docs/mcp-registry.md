# Official MCP Registry (draft)

This server is meant to be listed in the official MCP Registry under the name `io.github.laxiadi/tender-radar-mcp`. The listing is a **remote** Streamable HTTP server at `https://laxlabs--tender-radar-mcp.apify.actor/mcp`. Clients authenticate with their own Apify API token as a Bearer token. No token belongs in this repository or in `server.json`.

## How publishing is authenticated

Preferred path: **GitHub Actions OIDC**. The workflow `.github/workflows/publish-mcp.yml` runs `mcp-publisher login github-oidc` and then `mcp-publisher publish`. It needs `permissions: id-token: write`. There is no browser step, no device-flow code, and no GitHub personal access token. The namespace `io.github.laxiadi/…` is the personal namespace of GitHub user `laxiadi`, which OIDC from a repository under that user can prove.

The workflow is **manual** (`workflow_dispatch`) and only continues if the input `confirm` is the word `publish`. It must not be run until the Apify Actor is public and a QA review has passed.

Alternative, not preferred: `mcp-publisher login github` starts a GitHub device flow and prints a code that has to be confirmed in a browser at `https://github.com/login/device`. That would require someone with access to the `laxiadi` GitHub account to approve the code. Avoid this when Actions OIDC is available.

After the GitHub repository exists, add this block to `server.json`:

```json
"repository": {
  "url": "https://github.com/laxiadi/tender-radar-mcp",
  "source": "github"
}
```

Do not add that field while the GitHub repository is missing (a 404 URL would fail validation).
