#!/usr/bin/env bash
set -euo pipefail

if ! command -v coscli >/dev/null 2>&1; then
  echo "Missing coscli. Install and configure Tencent Cloud coscli first." >&2
  exit 1
fi

bucket="${TENCENT_COS_BUCKET:-}"
if [[ -z "$bucket" ]]; then
  echo "Set TENCENT_COS_BUCKET, for example: cos://your-bucket-name" >&2
  exit 1
fi

project_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
docs_dir="$project_dir/docs"

test -f "$docs_dir/index.html" || {
  echo "Missing docs/index.html. Run npm run build first." >&2
  exit 1
}

coscli cp -r "$docs_dir/" "$bucket/"
echo "Uploaded $docs_dir to $bucket"
