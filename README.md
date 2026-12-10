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

## Planned technical foundation

The initial implementation will use:

- Next.js with TypeScript for the web application
- PostgreSQL hosted on Neon
- Drizzle ORM for typed database access and migrations
- Tailwind CSS for the interface
- GitHub for source control and Netlify for deployment

Exact package versions and authentication implementation will be pinned and documented during setup.

## Development principles

1. Build in small, verifiable stages.
2. Keep school data isolated by tenant and enforce authorization on the server.
3. Never commit secrets, connection strings, API keys, or production data.
4. Use migrations for every database schema change.
5. Add automated checks as the application grows.
6. Verify each milestone before moving to the next.

## Current status

- [x] Dedicated GitHub repository confirmed
- [x] Initial project foundation documented
- [x] Application scaffold (initial dashboard and Netlify build configuration)
- [ ] Neon database configuration
- [ ] Authentication and authorization
- [ ] School and academic modules
- [ ] Testing and deployment

## Local setup

Setup instructions will be added after the application scaffold and required environment variables are established.