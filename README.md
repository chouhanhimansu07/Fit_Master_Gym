# FIT MASTER GYM

A PHP 8 / MySQL gym website with public membership applications, an admin review portal, member login and profile settings.

## Run with XAMPP

1. Copy this folder under `C:\xampp\htdocs\fit master` (or your Apache document root).
2. Start Apache and MySQL.
3. For a fresh install, import `database/schema.sql` in phpMyAdmin. It creates `fit_master`, the existing portal tables, editable contact settings, six starter services and three membership plans.
4. Set database connection variables if needed: `FITMASTER_DSN`, `FITMASTER_DB_USER`, and `FITMASTER_DB_PASSWORD`. Defaults target XAMPP's local MySQL `fit_master` database with user `root` and an empty password.
5. For an existing install, back up the database first and follow [database/UPGRADE.md](database/UPGRADE.md). Never drop or recreate existing tables to upgrade.
6. Visit `http://localhost/fit%20master/?page=setup` and create the first admin. The setup route closes after an admin exists.
7. Visit the site and register a member. Admin can review under **Registrations**. Approval creates the member account and shows the generated username and one-time temporary password to the admin.
8. Optional social links appear in portal footers only when configured with `FITMASTER_INSTAGRAM`, `FITMASTER_FACEBOOK`, or `FITMASTER_YOUTUBE` HTTPS URLs in the PHP environment.

Use HTTPS, a dedicated least-privilege database user, secure PHP session settings and a strong admin password before exposing this app publicly. Credentials displayed after approval are intentionally not saved in readable form.

## Current modules

- Public home and membership pages render active service cards from MySQL. Admins manage service text and validated image uploads; contact details are editable in Admin Settings.
- Candidate IDs, duplicate-checked applications, admin approval/rejection/reapproval, status lookup and member credential issuance.
- Admin overview, registration review, editable member details, member portal removal, queries and membership plan add/edit/activation with live selling-price discount calculation.
- Successful public enquiries show an on-page confirmation and create an actionable admin alert; the admin notification menu is limited to new orders, enquiries and registrations, with direct links and deletion controls.
- Admin notification management sends dated in-portal messages to all active members, one member, or members with a selected active membership plan. Campaign edits and deletes apply to every recipient copy.
- Member dashboard, membership dates, a dedicated member-scoped notifications page with received timestamps and an explicit empty state, separate profile and password settings, and per-day/per-meal AJAX workout and meal plan editing.
- Manual verified payment recording, admin payment edit/delete actions with recalculated revenue, member-scoped read-only payment history, and downloadable HTML receipts.
- Member store order history with pending-order cancellation and stock restoration; canceled orders remain in the audit history but leave the admin queue and its new-order alert. Revenue charts show daily totals for the latest 30 days and monthly totals for older history.
- Database-driven public gallery and services with secure image upload, replacement, visibility controls, and Admin management.
- PDO database access, prepared statements, HTML escaping, CSRF tokens, password hashing, transaction-backed approval and responsive layouts.

Online payment gateway processing, coach-authored workouts, trainer management, account theme preferences, and scheduled expiry alerts remain outside this build. Payments are recorded manually after staff verification; no online success is simulated.

## Database source of truth

`database/schema.sql` is the canonical fresh-install schema and contains all portal tables and starter content. It uses InnoDB and utf8mb4. Do not import it over an existing live database; use the additive instructions in `database/UPGRADE.md` instead.
