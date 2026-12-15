#!/usr/bin/env bash
# Deploys boxlang-mud from GitHub. This script lives in the deployment folder
# (e.g. ~/Containers/boxlang-mud) beside .env and production.env, which are that
# server's own; everything else comes from the repo. It pulls REPO_REF (main)
# into src/, builds the image from it, runs the specs in it, and starts the game
# and cloudflared with src/production/docker-compose.yml. When the repo's copy
# of this script has changed, it replaces itself with that and runs again.
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd)
cd "$here"

if [[ ! -f production.env ]]; then
	echo "Missing $here/production.env: copy production.env.example from the repo's production/ folder and fill it in" >&2
	exit 1
fi
touch .env

# a setting from .env, the file compose reads too
setting() {
	grep -E "^$1=" .env | tail -n 1 | cut -d= -f2- || true
}
repo_url=$(setting REPO_URL)
repo_ref=$(setting REPO_REF)
deploy_key=$(setting DEPLOY_KEY)
repo_url=${repo_url:-https://github.com/robertz/boxlang-mud.git}
repo_ref=${repo_ref:-main}
if [[ -n $deploy_key ]]; then
	export GIT_SSH_COMMAND="ssh -i $deploy_key -o IdentitiesOnly=yes"
fi

# src/ is ours alone: whatever is there becomes exactly REPO_REF's latest commit.
# Skipped on the second run after this script replaced itself.
if [[ -z ${DEPLOY_PULLED:-} ]]; then
	if [[ ! -d src/.git ]]; then
		git clone --quiet --depth 1 --branch "$repo_ref" "$repo_url" src
	else
		git -C src remote set-url origin "$repo_url"
		git -C src fetch --quiet --depth 1 origin "$repo_ref"
		git -C src reset --quiet --hard FETCH_HEAD
		git -C src clean --quiet -fdx
	fi
	if ! cmp -s src/production/deploy.sh "$here/deploy.sh"; then
		echo "deploy.sh changed in the repo; using the new one"
		cp src/production/deploy.sh "$here/deploy.sh.new"
		chmod +x "$here/deploy.sh.new"
		mv "$here/deploy.sh.new" "$here/deploy.sh"
		DEPLOY_PULLED=1 exec "$here/deploy.sh" "$@"
	fi
fi
echo "Deploying $(git -C src log -1 --format='%h %s')"
install -m 755 src/production/compose.sh "$here/compose.sh"

compose() {
	"$here/compose.sh" "$@"
}

# the image the game runs now (or "" before the first deploy)
app_container=$(compose ps -aq app 2>/dev/null || true)
previous=""
if [[ -n $app_container ]]; then
	previous=$(docker inspect -f '{{.Image}}' "$app_container" 2>/dev/null || true)
fi

# The running image is kept as boxlang-mud:previous. To go back to it (when no
# migration since needs undoing):
#   docker tag boxlang-mud:previous boxlang-mud:latest && ./compose.sh up -d --force-recreate app
before=$(docker image inspect -f '{{.Id}}' boxlang-mud:previous 2> /dev/null || true)
if [[ -n $previous ]]; then
	docker tag "$previous" boxlang-mud:previous || true
fi

# --pull: the latest base images too, not only the latest commit
compose build --pull app
current=$(docker image inspect -f '{{.Id}}' boxlang-mud:latest)

# the specs, in that image: a failure stops here, with the running game untouched.
# SKIP_TESTS=1 ./deploy.sh deploys without them, for when there's no time to fix one.
if [[ -n ${SKIP_TESTS:-} ]]; then
	echo "SKIP_TESTS is set: deploying without running the specs"
elif ! MYSQL_NETWORK=$(setting MYSQL_NETWORK) src/production/test-image.sh "$here/production.env"; then
	echo "The specs failed in the new image, so the game wasn't changed" >&2
	exit 1
fi

# A dump of the game's database before the new image starts (it applies its
# migrations as it starts), when .env names the MySQL container as
# BACKUP_CONTAINER: kept in backups/, the newest BACKUP_KEEP (5) of them.
# Written inside the container and copied out. A failure stops here.
backup_container=$(setting BACKUP_CONTAINER)
if [[ -n $backup_container && -n $previous && $previous != "$current" ]]; then
	env_value() {
		grep -E "^$1=" production.env | tail -n 1 | cut -d= -f2- || true
	}
	db_name=$(env_value MUD_DB_NAME)
	dump="boxlang-mud-$(date +%Y%m%d-%H%M%S).sql.gz"
	echo "Dumping ${db_name} to backups/$dump"
	mkdir -p backups
	if ! docker exec -e MYSQL_PWD="$(env_value MUD_DB_PASSWORD)" "$backup_container" bash -c \
		"set -o pipefail; mysqldump --single-transaction --quick --no-tablespaces -u '$(env_value MUD_DB_USER)' '$db_name' | gzip > '/tmp/$dump'" \
		|| ! docker cp "$backup_container:/tmp/$dump" "backups/$dump" > /dev/null; then
		docker exec "$backup_container" rm -f "/tmp/$dump" > /dev/null 2>&1 || true
		echo "The backup failed, so the game wasn't changed" >&2
		exit 1
	fi
	docker exec "$backup_container" rm -f "/tmp/$dump"
	chmod 600 "backups/$dump"
	keep=$(setting BACKUP_KEEP)
	ls -1t backups/boxlang-mud-*.sql.gz | tail -n +$(( ${keep:-5} + 1 )) | while read -r old; do rm -f "$old"; done
fi

# compose doesn't recreate a container when only its image is new: say so.
# Stopping the old container saves every player and disconnects them.
recreate=()
if [[ -n $previous && $previous != "$current" ]]; then
	recreate=(--force-recreate)
fi
# (the odd expansion: an empty array is "unbound" to set -u in macOS's bash 3.2)
compose up -d --remove-orphans ${recreate[@]+"${recreate[@]}"} app
if [[ -n $(setting TUNNEL_TOKEN) ]]; then
	compose up -d cloudflared
else
	echo "No TUNNEL_TOKEN in $here/.env yet: the game is running without cloudflared"
fi

# the image kept before the one this replaced, now that there's a newer one to go back to
if [[ -n $before && $before != "$previous" && $before != "$current" ]]; then
	docker image rm "$before" > /dev/null 2>&1 || true
fi

compose ps
