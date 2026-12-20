# ARD conformance tool (vendored)

The official Agentic Resource Discovery conformance tool and the entry schema
it validates against, copied unchanged from
[ards-project/ard-spec](https://github.com/ards-project/ard-spec) at commit
`26273d71ca20f8147d769b11477f3b135199ea25` (ARD 1.0). Apache-2.0, see LICENSE.

`npm run check:ard` runs it on `website/.well-known/ai-catalog.json` and
`ard.json` (card GC #31482). The layout mirrors the upstream repo because
the tool finds the schema at `../../spec/schemas/`. It needs Python 3 and
`jsonschema` for the strict schema check; CI installs it.

To update: copy both files from a newer upstream commit, change the commit
above, and rerun the check.
