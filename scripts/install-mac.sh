#!/bin/bash
set -eu
cd "$(dirname "$0")/.."
support="$HOME/Library/Application Support"
root="$support/LuxurEat Bing"
registry="$support/Google/Chrome/NativeMessagingHosts"
test -x /opt/homebrew/bin/node && test -x /opt/homebrew/bin/gh || exit 1
mkdir -p "$root"/{extension,scripts,src,public} "$registry"
cp extension/*.js extension/manifest.json "$root/extension/"
cp scripts/{publish,rank}.mjs "$root/scripts/"
cp src/vault.js "$root/src/"
cp public/access.json "$root/public/"
printf '{"type":"module"}\n' > "$root/package.json"
chmod 700 "$root/scripts/publish.mjs"
cat > "$registry/cn.luxureat.bing.json" <<JSON
{
  "name": "cn.luxureat.bing",
  "description": "LuxurEat Bing report publisher",
  "path": "$root/scripts/publish.mjs",
  "type": "stdio",
  "allowed_origins": ["chrome-extension://nbiigjlamfclnengeiencecfeklflfcp/"]
}
JSON
