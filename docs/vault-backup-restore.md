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
