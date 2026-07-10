#!/usr/bin/env bash
set -euo pipefail

if ! command -v ossutil >/dev/null 2>&1; then
  echo "Missing ossutil. Install and configure Aliyun ossutil first." >&2
  exit 1
fi

bucket="${ALI_OSS_BUCKET:-}"
if [[ -z "$bucket" ]]; then
  echo "Set ALI_OSS_BUCKET, for example: oss://your-bucket-name" >&2
  exit 1
fi

project_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
docs_dir="$project_dir/docs"

test -f "$docs_dir/index.html" || {
  echo "Missing docs/index.html. Run npm run build first." >&2
  exit 1
}

ossutil cp -r -f "$docs_dir/" "$bucket/"
echo "Uploaded $docs_dir to $bucket"
