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
