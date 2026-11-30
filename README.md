# Tender Radar MCP – EU, UK, France & US Public Tenders

Unofficial MCP server by **LAX Labs**. Not affiliated with or endorsed by the Publications Office of the EU, the UK Cabinet Office or Crown Commercial Service, DILA, GSA or SAM.gov.

One MCP server that wraps the public LAX Labs Tender Radar Actors:

| Region | Official source | Wrapped Actor |
|---|---|---|
| `EU` | TED (Tenders Electronic Daily) | [laxlabs/ted-tender-radar](https://apify.com/laxlabs/ted-tender-radar) |
| `UK` | Find a Tender & Contracts Finder | [laxlabs/uk-tender-radar](https://apify.com/laxlabs/uk-tender-radar) |
| `FR` | BOAMP | [laxlabs/france-tender-radar](https://apify.com/laxlabs/france-tender-radar) |
| `US` | SAM.gov Contract Opportunities | [laxlabs/sam-gov-tender-radar](https://apify.com/laxlabs/sam-gov-tender-radar) |

You get two tools — `search_tenders` and `get_tender_details` — instead of calling each Actor separately. Results use the shared Tender Radar schema, so an EU notice and a US opportunity look the same to your agent.

Germany and the Netherlands are not included in this version.

🔒 **Privacy by design:** contact-person names, e-mails and phone numbers are not requested from the official sources and are not output as fields. Free text is screened (best effort; see Limitations).

## Why a dedicated server (and not only mcp.apify.com)?

Apify already exposes each Actor as a tool at `https://mcp.apify.com?tools=laxlabs/<name>`. Finding a tool and reading Actor details work without authentication; **running a tool needs your Apify account**.

This server adds:

- One `search_tenders(region, keywords, cpv/naics, date range, limit)` tool that maps to the right Actor.
- One `get_tender_details(id)` tool that looks up a notice by its Tender Radar id (`ted:…`, `uk:…`, `fr:…`, `sam:…`).
- A normalized record for every region, so your agent does not have to learn four input shapes.

## How it works and what you pay

This Actor runs in **Standby** (server) mode and speaks MCP over **Streamable HTTP** at `/mcp`.

It is intended to run as a **single-tenant** Server Actor: the server starts in *your* Apify account. When a tool is called, the server starts the matching Tender Radar Actor with your token. You pay:

- Platform usage for this MCP server while it is running (including idle time until the Standby timeout). There is no charge when the server is not running.
- The usual pay-per-event price of the wrapped Actor run (TED, UK and France). SAM.gov currently has no Actor event price; you still need your own SAM.gov API key, and you pay platform usage for this MCP server.

This MCP Actor itself does **not** add a separate event price.

Never paste an API token or a SAM.gov key into chat. Put `APIFY_TOKEN` in the MCP client `Authorization` header (hosted server) or in the environment (stdio). Put the SAM.gov key in the `SAM_API_KEY` environment variable of the MCP client or shell. Do not pass the SAM.gov key as a tool argument — it can appear in the conversation.

### Example prices (USD)

Figures below were read from the public Apify Actor API on 29 November 2026, for the **FREE / BRONZE** Store tier, with AI analysis off (this server always sets `enableAi: false`). You are charged the wrapped Actor **start event** plus one **tender-found** event for each notice written to the dataset. Notices your filters drop are not charged. Silver and higher Store tiers discount the per-tender event (TED $0.0027 / $0.0024, UK and France $0.0036 / $0.0032); start events are flat.

`get_tender_details` starts a short lookup (`maxResults` 10). You are charged for every notice that lookup writes, even though the tool returns only the record whose id matches exactly.

| Wrapped Actor | Start event | Per written tender | Search, limit 20 (if 20 written) | Search, limit 100 (if 100 written) | `get_tender_details` (1 written / up to 10) |
|---|---:|---:|---:|---:|---:|
| [TED](https://apify.com/laxlabs/ted-tender-radar) | $0.0006 | $0.003 | $0.0606 | $0.3006 | $0.0036 / $0.0306 |
| [UK](https://apify.com/laxlabs/uk-tender-radar) | $0.0007 | $0.004 | $0.0807 | $0.4007 | $0.0047 / $0.0407 |
| [France](https://apify.com/laxlabs/france-tender-radar) | $0.0006 | $0.004 | $0.0806 | $0.4006 | $0.0046 / $0.0406 |
| [SAM.gov](https://apify.com/laxlabs/sam-gov-tender-radar) | no Actor event price | — | platform usage only | platform usage only | platform usage only |

**Standby (this MCP server, 256 MB):** about **$0.05 per hour** on the Apify Free and Starter plans ($0.20 per compute unit × 0.25 CU/hour; see [Apify pricing](https://apify.com/pricing)). Scale and Business plans are cheaper per CU. The idle timeout is 300 seconds, so a session that goes quiet stops after five minutes (about $0.004 on Free/Starter). There is no fixed cost when nobody is connected.

A tool call that runs out of time (default wait 240 seconds, configurable via `TENDER_MCP_RUN_TIMEOUT_SECS`, 10–300) also **stops the wrapped Actor run**. You are not left paying for a run that continues after the tool has already returned an error.

## Tools

### `search_tenders`

| Argument | Required | Notes |
|---|---|---|
| `region` | yes | `EU`, `UK`, `FR` or `US`. Aliases such as `TED`, `BOAMP`, `SAM` are accepted. |
| `keywords` | one filter required | A string or a list of strings. At least one of `keywords`, classification codes, or a date range is required. |
| `cpvCodes` | one filter required | CPV codes. Used for EU, UK and France. Ignored for US. Counts as a filter for those regions. |
| `naicsCodes` | one filter required | NAICS codes. Used for US only. Counts as a filter for US. |
| `publishedFrom` / `publishedTo` | one filter required | Inclusive dates, `YYYY-MM-DD`. Either date counts as a filter. |
| `limit` | no | 1–100, default 20. |
| `onlyOpen` | no | Default `true`. |
| `samApiKey` | do not use | Discouraged. For `US`, set `SAM_API_KEY` in the environment instead. A tool argument can appear in the conversation. |

### `get_tender_details`

| Argument | Required | Notes |
|---|---|---|
| `id` | yes | A Tender Radar id, for example `ted:810844-2026`, `uk:ocds-h6vhtk-065411`, `fr:26-113019`, `sam:<noticeId>`. |
| `samApiKey` | do not use | Discouraged. For `sam:` ids, set `SAM_API_KEY` in the environment instead. |

The lookup starts a short run of the matching Actor (keyword = the notice id, `onlyOpen` off) and returns the record only when the id matches exactly.

## Sample output

```json
{
  "region": "EU",
  "actor": "laxlabs/ted-tender-radar",
  "runId": "8xEXAMPLE",
  "count": 1,
  "tenders": [
    {
      "schemaVersion": "1.3",
      "id": "ted:810844-2026",
      "source": "TED",
      "title": "Supply of laboratory equipment",
      "buyerName": "Example University Hospital",
      "buyerCountry": "DEU",
      "cpvCodes": ["38000000"],
      "publicationDate": "2026-11-01",
      "submissionDeadline": "2026-12-15",
      "isOpen": true,
      "noticeUrl": "https://ted.europa.eu/en/notice/-/detail/810844-2026",
      "relevanceScore": 80,
      "ai_generated": false,
      "source_attribution": "Source: TED – Tenders Electronic Daily, © European Union, 1998–2026, https://ted.europa.eu. Editorial content licensed under CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/). Data was filtered and reformatted by LAX Labs; match scores are computed by LAX Labs using rule-based logic; no AI processing was applied. Not endorsed by the Publications Office of the EU."
    }
  ],
  "privacy": "Privacy: https://apify.com/laxlabs/tender-radar-mcp#privacy-note"
}
```

The fields follow the Tender Radar unified schema (title, buyer organisation, classification codes, dates, value, notice URL, rule-based relevance score, optional AI fields only when you later enable them on the wrapped Actor, and the legal `source_attribution` line). Award supplier names appear only when they are clearly a legal entity.

## Setup

Replace `<YOUR_APIFY_API_TOKEN>` with an Apify API token from [API & Integrations](https://console.apify.com/settings/integrations). Prefer a scoped token. Do not commit the token to git or paste it into a chat.

The hosted URL is:

```text
https://laxlabs--tender-radar-mcp.apify.actor/mcp
```

A URL built from the Actor id also works and stays stable if the name changes.

### Claude Desktop

If your Claude Desktop build supports remote MCP servers, add this to `claude_desktop_config.json` (Claude → Settings → Developer):

```json
{
  "mcpServers": {
    "tender-radar": {
      "url": "https://laxlabs--tender-radar-mcp.apify.actor/mcp",
      "headers": {
        "Authorization": "Bearer <YOUR_APIFY_API_TOKEN>"
      }
    }
  }
}
```

If your build only supports stdio, use the official `mcp-remote` bridge, or the local stdio option below. Restart Claude Desktop after saving the file.

### Cursor

Add the server in Cursor Settings → MCP, or in `.cursor/mcp.json` / `~/.cursor/mcp.json`:

```json
{
  "mcpServers": {
    "tender-radar": {
      "url": "https://laxlabs--tender-radar-mcp.apify.actor/mcp",
      "headers": {
        "Authorization": "Bearer <YOUR_APIFY_API_TOKEN>"
      }
    }
  }
}
```

### Perplexity

In Perplexity (Computer / Connectors, or the desktop app MCP settings), add a custom MCP connector:

- Transport: Streamable HTTP
- URL: `https://laxlabs--tender-radar-mcp.apify.actor/mcp`
- Header: `Authorization` = `Bearer <YOUR_APIFY_API_TOKEN>`

The exact labels in the Perplexity UI can change; the URL, the transport and the header stay the same.

### Gemini

With the Gemini CLI:

```bash
gemini mcp add --transport http tender-radar \
  https://laxlabs--tender-radar-mcp.apify.actor/mcp \
  --header "Authorization: Bearer ${APIFY_TOKEN}"
```

In Gemini / Google AI products that accept a custom MCP connector, use the same Streamable HTTP URL and Authorization header. Do not put the token in the URL query string if the product lets you set a header.

### Local stdio option (Claude Desktop, Cursor, and other stdio-only clients)

This repository also includes a light stdio server that calls the Apify API with `APIFY_TOKEN` from the environment. It is not published to npm. From a checkout:

```json
{
  "mcpServers": {
    "tender-radar": {
      "command": "npx",
      "args": ["tsx", "/absolute/path/to/tender-radar-mcp/src/stdio.ts"],
      "env": {
        "APIFY_TOKEN": "<YOUR_APIFY_API_TOKEN>",
        "SAM_API_KEY": "<YOUR_SAM_GOV_API_KEY>"
      }
    }
  }
}
```

After a local `npm run build`, you can point `command` at `node` and `args` at `dist/stdio.js`. The Apify token and the SAM.gov API key must come from the environment, never from a tool argument or from chat.

## Example prompts

- "Search EU TED tenders published this month for laboratory equipment, CPV 38000000, and list the open ones with deadlines."
- "Find UK Find a Tender notices about cybersecurity in the last 14 days."
- "Search French BOAMP marchés publics for 'travaux routiers' and summarise the first five."
- "Look up tender ted:810844-2026 and give me the buyer, the deadline and the notice URL."
- "Search SAM.gov for NAICS 334516." (Set `SAM_API_KEY` in the environment first; do not paste the key into the chat.)

## Limitations

- Public data only. The wrapped Actors follow the official terms of each source and do not log in or collect personal contact fields.
- Automatic redaction of names, e-mails and phone numbers in free text can miss rare cases.
- `get_tender_details` uses a keyword lookup on the notice id. If the official source does not return that notice in the keyword search, the tool reports `found: false`. Use `search_tenders` with a date range as a fallback.
- A tool call starts a real Actor run. It can take from a few seconds to a couple of minutes. The default wait is 240 seconds (`TENDER_MCP_RUN_TIMEOUT_SECS`, 10–300). The wrapped run is given the same timeout, so it stops when the tool gives up.
- You need an Apify account and token to run tools. Searching or fetching Actor details on `mcp.apify.com` still works without auth.
- SAM.gov requires *your* API key, set as the `SAM_API_KEY` environment variable. LAX Labs does not issue or store that key. Do not paste it into chat or into a tool argument.
- AI summaries on the wrapped Actors are off in this MCP server (`enableAi: false`). Scores are rule-based.

<a id="privacy-note"></a>

## Privacy note

- **What we read:** public procurement notices from the official TED, UK Find a Tender / Contracts Finder, France BOAMP and SAM.gov sources, through the wrapped LAX Labs Tender Radar Actors. No login, no scraping behind a login.
- **What we leave out:** contact-person names, e-mail addresses, phone numbers and street addresses. Free text is screened by the wrapped Actors (best effort; automatic redaction can miss rare cases). We do not build contact or lead lists.
- **Your copies:** results of a tool call are stored in *your* Apify account (the wrapped Actor run). You decide what you do with the results and you are the controller of your copies. LAX Labs does not receive your results, your Apify token, or your SAM.gov key. This server never logs tokens, Authorization headers, `SAM_API_KEY`, or a `samApiKey` argument.
- **Contact and removal:** LAX Labs maintains this Actor. For privacy questions, objections or removal requests, e-mail whitesqualll+privacy@gmail.com. We reply within one month at the latest. Please do not post personal data in the Issues tab; it is public and is for non-personal topics only.

A shorter version of this notice is written on every tool result and as the first line the Actor writes to the run log: `Privacy: https://apify.com/laxlabs/tender-radar-mcp#privacy-note`.

## Support

Questions, bugs or feature requests: open an issue on the Actor's **Issues** tab. Built by LAX Labs.

## Attribution

Each record includes a `source_attribution` line set by the wrapped Actor for that official source (TED, UK, BOAMP, or SAM.gov). Changes made: notices are filtered by your criteria, normalized into the Tender Radar schema, and enriched with a rule-based relevance score. Contact details are omitted. This server leaves AI off, so TED records use the mandatory non-AI wording (rule-based match scores, no AI processing), as in the sample output above.

## Legal

Unofficial tools by LAX Labs. Not a substitute for the official journals. Check the official notice before you act on a result.
