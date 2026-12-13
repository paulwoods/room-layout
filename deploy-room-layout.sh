#!/bin/bash
# Deploy paulwoods/room-layout:<version>. Kept here; installed on the droplet as ~/caddy/deploy-room-layout.sh,
# beside its docker-compose.yml. The only command the GitHub deploy key may run (its authorized_keys entry
# forces it), so the version arrives in SSH_ORIGINAL_COMMAND.
# Sets the room-layout image tag, recreates the container, commits the tag change here (not pushed),
# then checks the new container answers /api/houses. No rollback: a failure leaves it running and exits 1.
set -euo pipefail
cd "$(dirname "$0")"

version="${SSH_ORIGINAL_COMMAND:-${1:-}}"
if [[ ! "$version" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]]; then
  echo "usage: deploy-room-layout.sh <major.minor.patch>" >&2
  exit 2
fi

sed -i -E "s|^(    image: paulwoods/room-layout:).*|\1$version|" docker-compose.yml
grep -q "image: paulwoods/room-layout:$version\$" docker-compose.yml

docker compose pull room-layout < /dev/null
./t.sh

git add docker-compose.yml
git diff --cached --quiet || git commit -q -m "room-layout $version"

for _ in $(seq 30); do
  if docker compose exec -T room-layout wget -q -O /dev/null http://localhost:8080/api/houses < /dev/null; then
    echo "room-layout $version is up."
    exit 0
  fi
  sleep 1
done
echo "room-layout $version did not answer /api/houses within 30 seconds; it is still running. Check: docker compose logs room-layout" >&2
exit 1
