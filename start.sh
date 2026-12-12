#!/usr/bin/env bash
cd "$(dirname "$0")"
# Only the server reports to the monitor; test runs and scripts read the
# same .env and would otherwise appear there as this server.
BX_MONITOR_ENABLED=true exec boxlang server.bxs
