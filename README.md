# Darasani Enterprise

Darasani Enterprise is a school management and digital learning platform for Kenyan public and private schools, covering Grades 4–12.

## Product scope

- **Upper Primary:** Grades 4–6
- **Junior School:** Grades 7–9
- **Senior School:** Grades 10–12, including configurable pathways and subject combinations
- School-configurable grade offerings
- Role-based experiences for school administrators, teachers, students, and parents/guardians
- Teaching and learning, assessments, attendance, communication, notifications, progress tracking, and academic reporting
- Alignment with Kenya's Competency-Based Education (CBE) structure

## Project boundaries

This is a new, independent product. It must not share application code, database credentials, or production data with the existing Darasani CBC application.

## Technical foundation

- **Application:** Next.js with TypeScript
- **Database:** PostgreSQL hosted on Neon
- **Data access and migrations:** Drizzle ORM
- **Styling:** Tailwind CSS
- **Source control:** GitHub
- **Production hosting:** Render
- **Fallback hosting:** Netlify remains untouched until the Render deployment is fully established

## Development principles

1. Build in small, verifiable stages.
2. Keep school data isolated by tenant and enforce authorization on the server.
3. Never commit secrets, connection strings, API keys, or production data.
4. Use reviewed migrations for every database schema change.
5. Add automated checks as the application grows.
6. Verify each milestone before moving to the next.

## Current status

- [x] Dedicated GitHub repository confirmed
- [x] Next.js and TypeScript application scaffold
- [x] Render production service deployed
- [x] Neon PostgreSQL connection verified by the live application
- [x] Initial database foundation migration executed
- [ ] Authentication and authorization
- [ ] School registration and onboarding
- [ ] Academic and school operations modules
- [ ] Automated test coverage

## Required environment variables

Set these in the Render service environment. Never commit their values:

- `DATABASE_URL` — Neon direct connection string, used by migration tooling
- `DATABASE_URL_POOLED` — Neon pooled connection string, used by the running application

## Local development

Install dependencies with `npm install`, configure the environment variables above in a local `.env.local` file, then run `npm run dev`.

Use `npm run typecheck` and `npm run build` before committing changes.
