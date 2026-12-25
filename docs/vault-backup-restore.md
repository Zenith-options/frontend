# Vault Backup & Restore

> **This file is superseded.** The authoritative backup, restore, and
> disaster-recovery procedure is **[vault-backup-recovery.md](./vault-backup-recovery.md)**.
>
> `vault-backup-restore.md` was an earlier draft written before the full
> runbook existed. The two files disagreed on RPO/RTO targets, restore
> ordering, invariant checks, and the drill procedure. To eliminate the
> confusion, this file now redirects to the single authoritative source.

Please read [vault-backup-recovery.md](./vault-backup-recovery.md) for:

- Backup schedule, retention, and encryption
- RPO / RTO targets
- Decision: restore vs. replay
- Restoration ordering (secrets → freeze → DB → indexer → invariants → unpause)
- Mid-epoch restore guidance
- Invariant checks (I1–I5)
- Corrupt-backup detection
- Drill procedure and drill log

---

## Historical draft (superseded, #238)

The chain plus its event log is the source of truth. The vault DB is a projection we can rebuild.

| Service | RPO | RTO | Recovery path |
|---|---|---|---|
| Vault registry, epoch ledger, withdrawal queue | 5 min (PITR via WAL archiving) | 1 h | PITR restore, then replay from the recorded checkpoint |
| Share accounting cache | n/a (derived) | 30 min | Rebuild by replay |
| Indexer checkpoints | stored with every backup | — | Resume replay from `checkpoint_ledger` |

### Local backups
`docker compose --profile full up db-backup` writes a verified `pg_dump` every `BACKUP_INTERVAL_SECS` (default 1h) to the `zenith-db-backups` volume and keeps `BACKUP_RETENTION_DAYS` days of them (default 7). A dump that fails verification is kept as `*.failed` and is never restored.

Restore one with:
`docker compose --profile full run --rm db-backup 'pg_restore --clean --if-exists -d "$PGDATABASE" /backups/<file>.dump'`

### Restore order
1. Secrets and signing keys come from the secret manager. They are never inside data backups.
2. Restore the DB snapshot or PITR target. Read `checkpoint_ledger` from the backup manifest.
3. Replay events from `checkpoint_ledger` to the tip. Replay must be idempotent (upsert keyed on `(ledger, tx_hash, event_index)`).
4. Check invariants: total shares match the chain; queue entries reconcile with on-chain requests; the epoch ledger is contiguous.
5. Restore is done only when all invariants pass. Otherwise wipe the projection and replay from genesis or the earliest trusted checkpoint.

### Corrupt-backup detection

The `db-backup` service runs `pg_restore --list` on every dump immediately after writing it. A dump whose `pg_restore --list` exits non-zero is renamed to `<timestamp>.failed.dump` and an error is logged; the restore runbook must never select a `.failed` file. The nightly reconciliation job re-runs the invariant checks defined in step 4 above; see the backend repo (`Zenith-options/backend`) for the reconciliation script.

### Open work
Backup jobs, the drill script in `scripts/` and the drill test. The service code lives in the backend repo.
