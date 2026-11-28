# Schema

Answer each of these, in your own words.

- Table by table: what columns and types does each one have?
- Which relationships are one-to-many, and which are many-to-many?
- Which constraints are enforced by the database, and which by application code — and why did you draw the line there?
- What did you deliberately denormalise?
- What would break first if this had 100x the data?

## User — Prisma 7 schema

Defined in `prisma/schema.prisma`, using the owner's Prisma 7 setup.
No database migration, account provisioning, login, or session enforcement is
implemented by this model. The database has not been changed in this step.

### Current model

Prisma 7 syntax replaces the former Prisma 8 contract:

```prisma
enum Role {
  MANAGER
  STAFF
}

model User {
  id           String   @id @default(uuid(7)) @db.Uuid
  name         String
  email        String   @unique
  passwordHash String
  role         Role     @default(STAFF)
  isActive     Boolean  @default(true)
  createdAt    DateTime @default(now()) @db.Timestamptz(3)
  updatedAt    DateTime @default(now()) @updatedAt @db.Timestamptz(3)
}
```

| Column | PostgreSQL type | Constraints/default | Purpose |
| --- | --- | --- | --- |
| `id` | `uuid` | Primary key; Prisma generates UUID v7 on creation | Permanent actor identifier |
| `name` | `text` | Required | Display name |
| `email` | `text` | Required, unique | Login identifier |
| `passwordHash` | `text` | Required | Password hash, never plaintext |
| `role` | Enum `Role` | Required, default `STAFF`; allowed `MANAGER`, `STAFF` | Authorization role |
| `isActive` | `boolean` | Required, default `true` | Allows disabling access without deleting the user |
| `createdAt` | `timestamptz(3)` | Required, database default current time | Creation time |
| `updatedAt` | `timestamptz(3)` | Required, database default current time; Prisma updates on mutation | Last account change |

### Guarantees and application responsibilities

- After schema deployment, PostgreSQL will enforce primary-key uniqueness, exact
  email uniqueness, required fields, enum values, and database defaults.
- `@default(uuid(7))` and `@updatedAt` are Prisma-managed behavior,
  not database triggers. Raw SQL inserts must supply an ID and raw SQL updates
  must maintain `updatedAt`.
- The future account service must trim/lowercase emails consistently for creation
  and login. The current unique constraint alone is case-sensitive; canonical
  email storage is not yet enforced by application code or a database check.
- Validate non-blank names and valid emails; hash passwords with a maintained
  password-hashing solution and never expose hashes to clients.
- Better Auth is installed but its integration is incomplete. This model retains
  the requested user-owned password hash; reconcile it with Better Auth's
  separate Account/credential model before implementing sign-up or login. The
  standalone User schema is not yet a complete Better Auth schema.
- Defaulting to `STAFF` avoids granting manager rights by omission. Server-side
  role assignment must still reject unauthorized privilege changes.
- Future login and authenticated-request checks must reject inactive accounts,
  including existing sessions. The boolean alone does not implement that behavior.

### Relationships and retention

No relationships exist yet. Planned relationships are a many-to-many assignment
to locations through an explicit join model, and one-to-many stock movements and
timeline entries. Add restrictive deletion rules when those models are designed;
do not cascade-delete history. Prefer deactivation over deleting recorded actors.

### Denormalization and scale

Unlike the former Prisma 8 contract's text/check representation, Prisma 7 models
`Role` as a native PostgreSQL enum.

No deliberate denormalization in this model. Primary-key and unique-email indexes
cover identifier/email lookup; do not add a duplicate email index. At 100x data,
unpaginated staff listings and future unindexed actor/assignment joins would be
the first likely query issues. Measure before adding role/status indexes.
