#!/usr/bin/env bash
# Consistent offline backup for docker-compose.prod.yml.
set -euo pipefail
umask 077
if [[ "${1:-}" != "--offline" ]]; then
  echo "Usage: BACKUP_DIR=/secure/backups BACKUP_ENCRYPTION_KEY=<64 hex> $0 --offline" >&2
  echo "Temporarily stops backend, frontend and the expiry scheduler." >&2
  exit 2
fi
: "${BACKUP_DIR:?Set an absolute backup directory outside the checkout}"
: "${BACKUP_ENCRYPTION_KEY:?Set a separately stored 64-character random hex key}"
[[ "$BACKUP_DIR" = /* ]] || { echo 'BACKUP_DIR must be absolute' >&2; exit 2; }
[[ "$BACKUP_ENCRYPTION_KEY" =~ ^[[:xdigit:]]{64}$ ]] || { echo 'Invalid backup key format' >&2; exit 2; }
export BACKUP_ENCRYPTION_KEY
root="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/../.." && pwd -P)"
env_file="${PRODUCTION_ENV_FILE:-$root/deploy/.env.production}"
compose=(docker compose --env-file "$env_file" -f "$root/docker-compose.prod.yml")
"${compose[@]}" config --quiet
mkdir -p -- "$BACKUP_DIR"
backup_root="$(cd -- "$BACKUP_DIR" && pwd -P)"
case "$backup_root/" in "$root/"*) echo 'Backups must be outside the checkout' >&2; exit 2;; esac
work="$(mktemp -d "$backup_root/.incomplete-XXXXXXXX")"
stamp="$(date -u +%Y%m%dT%H%M%SZ)"
archive="venueconnect-$stamp-$(basename "$work" | cut -c13-).tar.gz"
running=()
while IFS= read -r service; do
  case "$service" in backend|frontend|expiry_scheduler) running+=("$service");; esac
done < <("${compose[@]}" ps --status running --services)
resume() {
  if (( ${#running[@]} )); then "${compose[@]}" start "${running[@]}"; fi
}
trap resume EXIT
if (( ${#running[@]} )); then "${compose[@]}" stop "${running[@]}"; fi
# No published database port is needed.
"${compose[@]}" exec -T postgres sh -c 'exec pg_dump --no-owner --no-acl -Fc -U "$POSTGRES_USER" "$POSTGRES_DB"' > "$work/database.dump"
[[ -s "$work/database.dump" ]] || { echo 'Database archive is empty' >&2; exit 1; }
"${compose[@]}" exec -T postgres pg_restore --list < "$work/database.dump" > /dev/null
# Missing DB-referenced proposals, proofs or identity files fail the backup.
"${compose[@]}" run --rm --no-deps -T --user "$(id -u):$(id -g)" -e BACKUP_AWS_ACCESS_KEY_ID -e BACKUP_AWS_SECRET_ACCESS_KEY -e BACKUP_AWS_SESSION_TOKEN -v "$work:/backup" backend node --experimental-strip-types scripts/private-storage-backup.mjs create /backup/private
(cd -- "$work" && sha256sum database.dump > database.sha256)
tar -C "$work" -czf "$backup_root/$archive" database.dump database.sha256 private
"${compose[@]}" run --rm --no-deps -T --user "$(id -u):$(id -g)" -e BACKUP_ENCRYPTION_KEY -v "$backup_root:/backup" backend node scripts/backup-envelope.mjs encrypt "/backup/$archive" "/backup/$archive.vcbk"
(cd -- "$backup_root" && sha256sum "$archive.vcbk" > "$archive.vcbk.sha256")
# Remove only verified temporary artifacts created by this invocation.
rm -- "$backup_root/$archive"
case "$work" in "$backup_root"/.incomplete-*) rm -r -- "$work";; *) exit 1;; esac
resume
trap - EXIT
echo "BACKUP_OK $backup_root/$archive.vcbk"
echo 'Copy the encrypted archive and checksum off-site; retain the key separately.'
