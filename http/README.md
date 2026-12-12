# .http files

Ready-to-run requests for the ten most common flows of each audience, for the
[VS Code REST Client](https://marketplace.visualstudio.com/items?itemName=humao.rest-client) and the JetBrains HTTP
Client (IntelliJ IDEA, WebStorm, PyCharm, ...). They are generated: change `scripts/flows.mjs`, not these files.

Each file uses three kinds of variable:

| Variable | Where it comes from |
| --- | --- |
| `{{baseUrl}}` | Your environment (below). `https://clickambassador.com` |
| `{{businessApiKey}}` / `{{creatorApiKey}}` | Your environment. An organization token (`ca_org_...`) for `business/`, a personal creator token (`ca_cre_...`) for `creator/` |
| `{{campaignId}}` and other ids | The `@name = REPLACE_ME` lines at the top of the file: paste the id there |

Never commit a token.

## VS Code REST Client

Add to your **user** settings (not the workspace's, so the tokens stay out of the repository), then pick the
`clickambassador` environment from the status bar:

```json
"rest-client.environmentVariables": {
  "clickambassador": {
    "baseUrl": "https://clickambassador.com",
    "businessApiKey": "ca_org_...",
    "creatorApiKey": "ca_cre_..."
  }
}
```

## JetBrains HTTP Client

`http-client.env.json` in this folder already defines the `clickambassador` environment with `baseUrl`. Put the tokens in
`http-client.private.env.json` next to it (ignored by git), then choose "Run with: clickambassador":

```json
{
  "clickambassador": {
    "businessApiKey": "ca_org_...",
    "creatorApiKey": "ca_cre_..."
  }
}
```

## Good to know

- Every request that changes something sends an `Idempotency-Key` built from the file, the step and the current second,
  so sending the same request twice in one second acts once.
- Steps marked "(dry run)" send `dry_run=true`: the API validates and answers as the real call would, changing nothing.
- A step whose note says "Moves money" needs a token with `money:write` and counts against its daily cap. Run the dry
  run first.
