# Engineering agents

Use the project roles under `.codex/agents` on scoped feature branches.

| Role | Review boundary |
| --- | --- |
| `crypto-reviewer` | Cryptographic protocol, downgrade paths, authorization, and key disposal |
| `broker-interop` | Request, grant, seal, and receipt compatibility across the three projects |
| `vault-client-reviewer` | Browser capability, vault ownership, recovery, and UI fallback |
| `quality-engineer` | Local suites, cross-project fixtures, public exports, and package build |

The coordinator owns the integration branch, checks that reviews cover the
same revisions, and reports outstanding verification. Give implementation and
review separate scopes. Crypto changes need review by someone other than the
implementer before enabling them for production. Agents use disposable data and
never publish, merge, deploy or access production credentials.
