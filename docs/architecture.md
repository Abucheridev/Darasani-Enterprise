# Initial architecture

## Application shape

Darasani Enterprise will be a multi-tenant web application. Each school is a tenant. A user may belong to one or more schools through explicit memberships and roles.

## Initial technology decisions

| Concern | Initial choice | Reason |
|---|---|---|
| Web framework | Next.js + TypeScript | Server-rendered pages and server-side application logic in one project |
| Database | Neon PostgreSQL | Managed PostgreSQL with separate pooled and direct connection endpoints |
| Database access | Drizzle ORM | Typed schema and versioned SQL migrations |
| Styling | Tailwind CSS | Consistent responsive interface |
| Source control | GitHub | Version history and reviewable changes |
| Hosting | Netlify | User-selected deployment platform; validate the Next.js adapter and build settings during scaffold setup |

These are initial implementation decisions and can be revisited if a verified constraint requires it.

## Core domain boundaries

- **Identity:** users, sessions, credentials, and account recovery
- **Tenancy:** schools, school settings, memberships, and role assignments
- **Academics:** academic years, terms, grade levels, classes, learning areas, pathways, and subject combinations
- **Teaching:** lessons, learning resources, assignments, and teacher workflows
- **Assessment:** assessment definitions, submissions, marking, results, and reporting
- **Attendance:** daily and lesson-level attendance records
- **Communication:** announcements, direct messages, notifications, and parent/guardian communication
- **Media:** controlled metadata and object-storage references for images and video
- **AI services:** server-side AI features with usage controls and auditability

## Multi-tenant security requirements

- Every school-owned record must carry a school/tenant identifier.
- Server-side authorization must verify school membership and the required role for every protected operation.
- A client-supplied school identifier is never proof of access.
- Database constraints and indexes should support tenant-scoped queries.
- Cross-school access must be denied by default.
- Administrative actions and sensitive data changes should be auditable.

## Database connection policy

- DATABASE_URL: direct (unpooled) connection for migrations and tasks that require a direct database connection.
- DATABASE_URL_POOLED: pooled connection for normal application runtime.
- Connection values belong only in local environment files or hosting-provider secret settings.
- Environment files containing secrets must never be committed.

The password previously pasted into chat must be rotated before either connection is configured.

## Build sequence

1. Scaffold the application and add quality checks.
2. Configure Neon and create the first migration.
3. Implement identity, sessions, and school membership.
4. Build school setup and academic structure.
5. Add teaching, assessment, attendance, communication, and reporting modules.
6. Add AI and media integrations behind server-side controls.
7. Test tenant isolation, permissions, reliability, and deployment.

## Open decisions

- Final authentication/session provider
- Email delivery provider
- Image/video object storage
- AI provider and budget controls
- Payment provider and subscription model, if required

Do not implement these integrations until their requirements and credentials are confirmed.