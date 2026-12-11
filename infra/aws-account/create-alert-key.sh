#!/usr/bin/env bash
set -euo pipefail

prefix="/go-game/dev/gameplay"
repository_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
export AWS_REGION="us-east-1"

existing="$(aws ssm describe-parameters \
  --parameter-filters "Key=Name,Values=${prefix}/alert-private-key" \
  --query 'length(Parameters)' --output text)"
if [[ "${existing}" != "0" ]]; then
  echo "A signing key already exists. Replacing it would silence every browser that has Alerts on." >&2
  exit 1
fi

cd "${repository_root}"
keys="$(node --input-type=module --eval \
  'import { generateVAPIDKeys } from "web-push"; console.log(JSON.stringify(generateVAPIDKeys()));')"

store() {
  local name="$1" type="$2" field="$3"
  node --eval '
    const [name, type, field] = process.argv.slice(1);
    const keys = JSON.parse(require("fs").readFileSync(0, "utf8"));
    console.log(JSON.stringify({ Name: name, Type: type, Value: keys[field], Overwrite: true }));
  ' "${name}" "${type}" "${field}" <<<"${keys}" |
    aws ssm put-parameter --cli-input-json file:///dev/stdin >/dev/null
}

store "${prefix}/alert-public-key" String publicKey
store "${prefix}/alert-private-key" SecureString privateKey

echo "The signing key is stored."
