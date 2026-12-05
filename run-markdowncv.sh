#!/bin/bash
# Backwards-compatible alias for the old CV-only name.
exec "$(cd "$(dirname "$0")" && pwd)/run-markdown-press.sh" "$@"
