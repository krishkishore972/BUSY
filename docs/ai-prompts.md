# AI prompts

The prompts you actually used, in the order you used them, grouped by what you were trying to achieve. For each significant one: what you asked, what you got back, and what you had to correct.

Include at least one prompt that produced something wrong, and what you did about it.

If you did not use AI at all, say so here, and describe your process instead.

## Understand the assignment

### Prompt

> explain the assignment in detail in simple words

### What you got

A plain-language explanation of the ten required features, stock ledger rules, documentation, incremental git history, hosting, and submission requirements.

### What you corrected

No correction requested.

## Record the project owner's technology choices

### Prompt

> ok then we are building these, my choice is techstack
> nextjs for client side and server side because we can host nextjs app on vercel for free and postgresql db for its acid properties, record this decisions in appropriate file mentioned in assignment

### What you got

Recorded two decisions in `docs/decisions.md`: Next.js for frontend and backend with planned Vercel free-tier hosting, and PostgreSQL for ACID transactions. Documented deployment verification and concurrency considerations without selecting a database host or access library.

### What you corrected

No correction requested so far. No failed AI output has been documented yet; record an actual failure and its correction if one occurs rather than inventing one.

## Establish project-specific agent instructions

### Prompt

> I have created the Next.js application and moved the current files into Next.js application. Now create a agent.md file and mention all the necessary things in the agent.md file which are required to develop this application which includes the assignment details

### What you got

Expanded the existing application-root `AGENTS.md` (the standard agent instruction
filename) instead of adding a competing `agent.md`. Preserved the generated
Next.js rules and documented the ten assignment goals, confirmed stack, data
integrity and security guardrails, unresolved decisions, workflow, commands,
testing, documentation, git, deployment, and submission requirements.

### What you corrected

No correction requested so far. This was a documentation-only task; application
behavior was not changed or tested.

## Design and define the User model

### Prompts, in order

The user submitted the first prompt twice:

> I have integrated Prisma ORM and also provided Postgres SQL database URL in.env I think now we are now we can start designing database schemas,Let's start designing from user schema first.

> > isActive Disable access without deleting historical records
>
> explain this feild, what is it used for?

> good write the user model including isActive field

### What you got

Proposed the User fields and explained deactivation versus deletion. Then added
the User contract with UUID v7 ID, name, unique email, password hash, role
defaulting to STAFF, isActive defaulting to true, and timestamps using Prisma 8
syntax. Updated schema/progress documentation and the agent guide. Database
deployment and authentication implementation are outside this step.

### What you corrected

No user-requested correction so far. Authentication-library compatibility remains
pending; a passwordHash field does not implement secure login or session handling.

## Remove Prisma ORM v8

### Prompt

> remove prisma orm v8

### What you got

Removed Prisma 8 packages, its contract emission script, configuration, runtime
client, generated contract files, and onboarding guide. Preserved the User model
design in `docs/schema.md` and updated the agent guide, decisions, and progress.
Kept PostgreSQL configuration secrets untouched and did not modify the database
or install a replacement ORM.

### What you corrected

No user-requested correction so far.

## Recreate User with Prisma 7

### Prompt

> now i have came up with v7 of prisma now create the same user model again

### What you got

Added the same User fields and Role enum in `prisma/schema.prisma`, using Prisma 7
UUID v7 generation, native UUID/timestamptz types, and `@updatedAt`. Updated the
schema documentation, agent instructions, and progress without applying database
changes or changing the unfinished authentication configuration.

### What you corrected

No user-requested correction so far. Better Auth credential/session compatibility
remains pending; the standalone model is not a working authentication integration.

## Migrate Better Auth schema

### Prompt

> migrate the db with new schema upgraded by better auth

### What you got

Inspected the schema and database migration state. The database contained only
migration metadata. Corrected UUID foreign-key types and removed the duplicate
required User.passwordHash in favor of Account.password; configured Better Auth
UUID generation. Preserved the applied empty baseline and created/applied a new
transactional auth migration. Regenerated Prisma Client and verified migration
status, no database/schema differences, TypeScript, and lint. Updated docs.

### What you corrected

The previous standalone User.passwordHash proposal was incompatible with the
later Better Auth model: Better Auth stores credential hashes on Account and
does not supply the extra required User field. Removed it before database table
creation; no existing user data was removed. The generated auth foreign keys
also needed native UUID annotations to match the existing User key.
