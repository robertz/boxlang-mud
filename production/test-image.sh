#!/usr/bin/env bash
# Runs the specs in the production image (the Dockerfile's test stage), so they
# see only what production has: its BoxLang and modules. deploy.sh runs it
# before swapping the app over; by hand, from a checkout:
#
#   production/test-image.sh [env file]
#
# The specs create and use the boxlang_mud_test database. Their login comes
# from the env file (production.env beside deploy.sh): MUD_TEST_DB_USER and
# MUD_TEST_DB_PASSWORD, a user with rights on boxlang_mud_test only, so a spec
# can never reach the game's own database. The server is MySQL's container,
# reached on its Docker network: TEST_DB_HOST (do-mirror-mysql) on
# MYSQL_NETWORK (docker-mysql_default).
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd)
src=$(cd "$here/.." && pwd)
env_file=${1:-$src/.env}
network=${MYSQL_NETWORK:-docker-mysql_default}

if [[ ! -f $env_file ]]; then
	echo "No $env_file to take the test database login from" >&2
	exit 1
fi

# a setting from the env file, without quotes around it
value() {
	grep -E "^$1=" "$env_file" | tail -n 1 | cut -d= -f2- | sed -E 's/^"(.*)"$/\1/; s/^'"'"'(.*)'"'"'$/\1/' || true
}

if [[ -z $(value MUD_TEST_DB_USER) ]]; then
	echo "No MUD_TEST_DB_USER in $env_file: the specs need a login for boxlang_mud_test" >&2
	exit 1
fi

# the login goes in a file, not on the command line, where ps would show it
login=$(mktemp)
trap 'rm -f "$login"' EXIT
chmod 600 "$login"
{
	echo "MUD_DB_HOST=${TEST_DB_HOST:-do-mirror-mysql}"
	echo "MUD_DB_PORT=${TEST_DB_PORT:-3306}"
	echo "MUD_DB_USER=$(value MUD_TEST_DB_USER)"
	echo "MUD_DB_PASSWORD=$(value MUD_TEST_DB_PASSWORD)"
} > "$login"

previous=$(docker image inspect -f '{{.Id}}' boxlang-mud:test 2> /dev/null || true)
echo "Building the test image"
docker build --quiet --target test -t boxlang-mud:test "$src" > /dev/null
current=$(docker image inspect -f '{{.Id}}' boxlang-mud:test)
if [[ -n $previous && $previous != "$current" ]]; then
	docker image rm "$previous" > /dev/null 2>&1 || true
fi

echo "Running the specs in it"
docker run --rm --network "$network" --env-file "$login" boxlang-mud:test
