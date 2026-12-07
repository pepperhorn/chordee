# 0010 — Open Library samples and import charts on plain HTTP

Status: closed. [PR #12](https://github.com/pepperhorn/chordee/pull/12) merged after exact-head review and operator approval.

The New Chart flow already handles browsers with Web Crypto random bytes but
no native UUID function. Opening a built-in Library sample or parsing a chart
without a metadata ID still calls that unavailable function directly.

## Acceptance

- A built-in sample opens as a fresh editable copy on plain HTTP. Reopening
  gives a distinct v4 UUID and does not change the seed ID.
- Importing an otherwise valid chart without `meta.id` generates a v4 UUID.
  Existing valid IDs are preserved and invalid explicit IDs are still rejected.
- New Chart uses the same ID generator. Native UUID remains preferred, and
  fallback bytes remain cryptographic. No change to file format, cloud or
  Community actions, account or network behavior, dependencies, or deployment.
- Automated tests run with native UUID unavailable. Verify the two workflows
  with a disposable, unsigned app on a plain HTTP origin where secure random
  bytes are available, and keep the normal repo verification green.

Source: S09 in the [work ledger](../wip/LEDGER.md) and GBrain `projects/chordee`.
