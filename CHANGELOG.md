# Changelog

This project follows [semantic versioning](https://semver.org). The collection is regenerated whenever the API
document changes; a release is cut when its shape or the tooling changes.

## Unreleased

- Regenerated from the current API document (280 operations): requests for campaign terms, controls, referral links,
  budget and pacing, shortlist and rate cards, recruiting, the company page, reports and exports; `dry_run` on the
  write operations that gained it.
- Business flow 05 lists participations with status `applied` (creators who applied to an application campaign).

## 0.1.0

First release, generated from API document version 1.0.0 (206 operations).

- Postman collection with every operation, in folders by audience (Business, Creator, Both audiences) and area, with
  example bodies built from the schemas, bearer auth from the environment and an automatic `Idempotency-Key` on every
  request that changes something.
- Postman environment: `baseUrl`, `businessApiKey`, `creatorApiKey`.
- `http/`: the ten most common flows of each audience as `.http` files for the VS Code REST Client and the JetBrains
  HTTP Client.
- `curl/`: the same flows as shell scripts.
