# Darasani Enterprise

Darasani Enterprise is an independent school management and digital learning platform for Kenyan public and private schools, covering Grades 4–12.

## Product scope
- Upper Primary: Grades 4–6
- Junior School: Grades 7–9
- Senior School: Grades 10–12, including configurable pathways and subject combinations
- Role-based experiences for school administrators, teachers, students, and parents/guardians
- Teaching and learning, assessments, attendance, communication, notifications, progress tracking, and academic reporting
- Alignment with Kenya's Competency-Based Education structure

## Technical foundation
- Next.js and TypeScript
- Neon PostgreSQL and Drizzle ORM
- Better Auth for email/password authentication and database-backed sessions
- GitHub for source control
- Render for production hosting
- Netlify retained as a fallback until Render is fully established

## Security and development principles
1. School data is tenant-scoped; authorization is enforced on the server.
2. Password hashing, session handling and authentication endpoints are delegated to Better Auth.
3. Secrets, connection strings, API keys and production data must never be committed.
4. Every schema change is reviewed and applied through a migration.
5. Build in verifiable stages and test each milestone before moving forward.

## Deployment environment variables
- `DATABASE_URL`: Neon direct connection string for migration tooling.
- `DATABASE_URL_POOLED`: Neon pooled connection string for the running application.
- `BETTER_AUTH_SECRET`: private random secret of at least 32 characters.
- `BETTER_AUTH_URL`: public application URL, currently `https://darasani-enterprise.onrender.com`.

## Current status
- [x] Dedicated GitHub repository
- [x] Render application deployed
- [x] Neon connection verified
- [x] Initial school and academic schema applied
- [x] Authentication and school onboarding implementation committed
- [ ] Authentication migration applied to Neon
- [ ] Production authentication configuration verified
- [ ] School operations modules and automated tests
