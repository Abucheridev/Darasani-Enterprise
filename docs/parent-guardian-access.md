# Parent and guardian access

School administrators manage parent records from **Dashboard → People Management → Link a parent or guardian**.

1. Register the learner first.
2. Enter the guardian's full name, phone number, email address and relationship.
3. Select the learner and save.
4. Copy the generated invitation URL and share it privately with the intended parent.
5. The parent opens the link, creates an account (or signs in to an existing account) using the invited email, and activates access.
6. The parent is assigned the `parent` school role and sent to the parent workspace.

Invitation links:
- Expire after seven days.
- Can be accepted once.
- Store only a SHA-256 token hash in the database.
- Are invalidated when a replacement invitation is issued for the same guardian.

Automated email delivery is not configured. The school administrator must share the generated link securely.

## Database migration

Apply `drizzle/0003_parent_guardian_access.sql` to the Neon database after `0002_people_management.sql`.
