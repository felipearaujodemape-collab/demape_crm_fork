#!/usr/bin/env bash
set -euo pipefail

state_root="${CODEX_FRAPPE_QUEUE_DIR:-/tmp/demape-frappe-codex-queue}"
lock_dir="$state_root/lock"
owner_file="$lock_dir/owner"

usage() {
  printf '%s\n' "Uso: $0 {status|acquire <descricao>|release <token>|force-release}"
}

show_status() {
  if [[ -f "$owner_file" ]]; then
    printf 'ocupada: '
    tr '\n' ' ' < "$owner_file"
    printf '\n'
  else
    printf '%s\n' 'livre'
  fi
}

case "${1:-}" in
  status)
    show_status
    ;;
  acquire)
    description="${2:-}"
    [[ -n "$description" ]] || { usage; exit 2; }
    mkdir -p "$state_root"
    token="$(date +%s)-$$-${RANDOM}"
    until mkdir "$lock_dir" 2>/dev/null; do
      show_status
      sleep 2
    done
    {
      printf 'token=%s\n' "$token"
      printf 'pid=%s\n' "$$"
      printf 'host=%s\n' "$(hostname)"
      printf 'started=%s\n' "$(date -Is)"
      printf 'description=%s\n' "$description"
    } > "$owner_file"
    printf '%s\n' "$token"
    ;;
  release)
    token="${2:-}"
    [[ -n "$token" && -f "$owner_file" ]] || { usage; exit 2; }
    current_token="$(sed -n 's/^token=//p' "$owner_file")"
    [[ "$token" == "$current_token" ]] || { printf '%s\n' 'token invalido' >&2; exit 1; }
    rm -rf -- "$lock_dir"
    printf '%s\n' 'liberada'
    ;;
  force-release)
    [[ -d "$lock_dir" ]] || { printf '%s\n' 'livre'; exit 0; }
    rm -rf -- "$lock_dir"
    printf '%s\n' 'trava removida manualmente'
    ;;
  *)
    usage
    exit 2
    ;;
esac
