# Click Ambassador: Postman collection, .http files and curl examples

Try the [Click Ambassador](https://clickambassador.com) API without writing code. Everything here is generated from the
API's OpenAPI document (version **1.0.0**, 279 operations; snapshot in [`openapi/openapi.json`](openapi/openapi.json)).

| What | Where | Covers |
| --- | --- | --- |
| Postman collection | [`clickambassador.postman_collection.json`](clickambassador.postman_collection.json) | Every operation, in folders by audience and area |
| Postman environment | [`clickambassador.postman_environment.json`](clickambassador.postman_environment.json) | `baseUrl`, `businessApiKey`, `creatorApiKey` |
| `.http` files | [`http/`](http) | The ten most common flows of each audience, for the VS Code REST Client and JetBrains HTTP Client |
| curl scripts | [`curl/`](curl) | The same twenty flows as shell scripts |

Click Ambassador has two audiences, and a token belongs to one of them:

- **Businesses** run campaigns and pay creators. Organization token, `ca_org_...`.
- **Creators** join campaigns, publish, earn and get paid. Personal creator token, `ca_cre_...`.

Create a token at https://clickambassador.com/developers.

## Install

In Postman: **Import**, then paste these two links (from GitHub; the collection is not in the Postman API Network yet):

```
https://raw.githubusercontent.com/clickambassador/postman/v0.1.1/clickambassador.postman_collection.json
https://raw.githubusercontent.com/clickambassador/postman/v0.1.1/clickambassador.postman_environment.json
```

Use `main` in place of `v0.1.1` for the newest. Once published: fork it from the Click Ambassador public workspace in
Postman.

For the `.http` files and curl scripts:

```sh
git clone https://github.com/clickambassador/postman clickambassador-postman
```

## 60-second quickstart: a business

Postman: choose the **Click Ambassador** environment, paste your organization token into `businessApiKey`, then send
**Both audiences → Me → Who this token is and what it may do**. Then open **Business → Campaigns**.

Shell:

```sh
export CLICKAMBASSADOR_API_KEY=ca_org_...
curl -sS https://clickambassador.com/api/v1/me -H "Authorization: Bearer $CLICKAMBASSADOR_API_KEY"

# create a clipping campaign and publish it (dry run first)
./curl/business/02-create-and-publish-a-clipping-campaign.sh
```

## 60-second quickstart: a creator

Postman: paste your creator token into `creatorApiKey`, then send **Creator → Marketplace → Search campaigns this
creator can join or apply to**.

Shell:

```sh
export CLICKAMBASSADOR_API_KEY=ca_cre_...
./curl/creator/07-track-earnings.sh
CAMPAIGN_ID=... SOCIAL_ACCOUNT_ID=... ./curl/creator/04-join-a-campaign.sh   # dry run first, then joins
```

No token at all? The public marketplace reads work without one:

```sh
curl -sS "https://clickambassador.com/api/v1/public/campaigns?type=clipping"
```

## The flows

| # | Business ([http](http/business), [curl](curl/business)) | Creator ([http](http/creator), [curl](curl/creator)) |
| --- | --- | --- |
| 01 | Check the token, list what it can do, mint a narrower one | Check the token and update the public profile |
| 02 | Create a clipping campaign and publish it | Add a social account and prove it is yours |
| 03 | Fund a campaign's budget | Find campaigns worth joining |
| 04 | Find creators and invite them | Join a campaign |
| 05 | Review the creators who applied | Submit a post and follow its review |
| 06 | Review what creators published | Get referral links and see what they bring |
| 07 | Run an ambassador campaign and report conversions | Track earnings and balance |
| 08 | Read analytics, earnings and payouts | Set up payouts and request one |
| 09 | Message a creator | Sell a package and fulfil an order |
| 10 | Buy a creator's package and approve the delivery | Answer invitations, messages and notifications |

The curl scripts need `curl`, `jq` and `uuidgen`. They read `CLICKAMBASSADOR_API_KEY` and, optionally,
`CLICKAMBASSADOR_BASE_URL` (default `https://clickambassador.com`); ids a flow needs from outside are environment
variables named in the script's first lines (`CAMPAIGN_ID`, `CREATOR_ID`, ...). Setting up the `.http` files:
[`http/README.md`](http/README.md).

## Auth

`Authorization: Bearer <token>`. In Postman the **Business** folder sends `{{businessApiKey}}`, the **Creator** folder
`{{creatorApiKey}}`, and **Both audiences** whichever is set (the organization token first); the **Public** requests send
none. Each operation's description names the scope it needs. Keep tokens in the environment's "current value" only, and
never commit one.

## Errors

Failures are JSON, with the HTTP status to match:

```json
{ "error": { "code": "invalid", "message": "...", "details": [{ "path": "budgetCents", "message": "..." }] } }
```

| Code | Status | Meaning |
| --- | --- | --- |
| `unauthorized` | 401 | No token, or one that is unknown, revoked or expired |
| `forbidden` | 403 | Missing scope, wrong audience, role too low, or the daily spending cap is reached |
| `not_found` | 404 | No such thing, or it belongs to someone else |
| `conflict` | 409 | The state does not allow it, or an Idempotency-Key was reused for a different request |
| `invalid` | 422 | The input fails validation; `details` lists the fields |
| `rate_limited` | 429 | More than 600 requests in a minute for this token; wait for `Retry-After` |
| `internal` | 500 | A fault on the server |
| `unsupported` | 501 | The platform cannot do it |

The curl scripts use `--fail-with-body`: a failed step prints the error and stops the script.

## Pagination

Lists take `limit` (default 25, at most 100) and `offset`, and answer `{ "data": [...], "pagination": { "limit", "offset", "total" } }`.
Some lists answer `hasMore` in place of `total`, and the public directory reads take `page`. Ask for the next page until you
have `total` rows or `hasMore` is false.

## Idempotency

A request that changes something should carry an `Idempotency-Key` header: any unique string. Repeating the request with
the same key within 24 hours returns the first result and does nothing more; the same key with a different request is a
409. The collection adds the header to every non-GET request (a collection-level pre-request script; set the header
yourself to choose the key), the `.http` files and the curl scripts send one per step.

## Dry run

Operations that support it (publishing or funding a campaign, placing an order, joining a campaign, submitting a
publication, accepting an invitation, requesting a payout) take `?dry_run=true`: the API validates and answers as the
real call would, with status 200 and `X-Dry-Run: true`, and changes nothing. In Postman the `dry_run` parameter is there,
switched off: tick it. The flows run the dry run before the real call.

## Money safety

- Money is always integer cents next to a currency: `amountCents: 5000` is 50.00. Never send a decimal.
- Operations that move money (funding, refunds, orders, bonuses, payouts) need the `money:write` scope on top of their
  own, and count against the token's optional daily cap.
- A curl script stops before any step that moves money unless you set `CONFIRM_MONEY=yes`. Nothing else here asks
  before spending: read the request before you send it.

## Regenerating

```sh
npm ci
node scripts/fetch-spec.mjs   # take the live OpenAPI document (optional)
node scripts/generate.mjs     # rewrite the collection, the environment, http/ and curl/
npm test                      # flows checked against the document; curl scripts run against a mock of the API
```

The collection and environment are written by [`scripts/generate.mjs`](scripts/generate.mjs) straight from the document;
the flows are declared in [`scripts/flows.mjs`](scripts/flows.mjs) and refused when a step names an unknown operation,
misses a required value or sends a body its schema rejects. Do not edit generated files by hand.

| Workflow | When | What |
| --- | --- | --- |
| `ci.yml` | Push and pull request | Generated files match the vendored document; tests; shellcheck |
| `sync-spec.yml` | Daily, and by hand | Fetches the live document, regenerates, tests, and opens a pull request when something changed |
| `release.yml` | On a `v*` tag | Builds the archive, attests it (`actions/attest-build-provenance`), publishes a GitHub Release with notes from the changelog, and updates the collection in Postman when credentials exist |

Verify a download:

```sh
gh release download v0.1.1 --repo clickambassador/postman
gh attestation verify clickambassador-postman-0.1.1.zip --repo clickambassador/postman
```

### Publishing to Postman (owner)

Not done yet. To have releases update a public Postman workspace: create the workspace, import the collection once,
then add to this repository the secret `POSTMAN_API_KEY` (a Postman API key) and the variable `POSTMAN_COLLECTION_UID`
(the collection's uid in that workspace). Without them the release skips that step with a notice.

## Versioning

Semantic versioning for this repository; see [CHANGELOG.md](CHANGELOG.md). The collection's description states the API
document version it was generated from. Operation ids and paths are permanent in the API, so a regenerated collection
adds requests and does not rename them.

## Links

- Developers: https://clickambassador.com/developers · API reference: https://clickambassador.com/developers/api
- OpenAPI document and its changelog: https://github.com/clickambassador/openapi
- SDKs, CLI, MCP server: https://github.com/clickambassador
- Security: [SECURITY.md](SECURITY.md) (security@clickambassador.com)

MIT licensed. Copyright Click Ambassador.
