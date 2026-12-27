# Existing database upgrade

This procedure preserves all existing rows. Take a phpMyAdmin export backup before changing the database. Do not drop tables and do not import the fresh-install schema over a populated database.

The previous project SQL files only added portal content, member gender/workout/meal structures, gallery structures and payment method data. Those definitions are now present in `schema.sql`. If your installation still lacks any of these columns or tables, compare it with `schema.sql` and apply only the missing `ALTER TABLE ... ADD COLUMN` or `CREATE TABLE` definitions from that file. Check **Structure** in phpMyAdmin before each alteration; MySQL does not support `ADD COLUMN IF NOT EXISTS` consistently across XAMPP versions.

Campaign-based notification editing adds a campaign table and a nullable link on the existing notifications. Run these additions only if the named table/column is absent:

```sql
CREATE TABLE notification_campaigns (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  title VARCHAR(180) NOT NULL,
  body TEXT NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

ALTER TABLE notifications ADD COLUMN campaign_id BIGINT UNSIGNED NULL;
ALTER TABLE notifications ADD INDEX idx_notice_campaign(campaign_id);
ALTER TABLE notifications ADD CONSTRAINT fk_notice_campaign
  FOREIGN KEY (campaign_id) REFERENCES notification_campaigns(id) ON DELETE CASCADE;
```

Existing notification rows remain in place with a `NULL` campaign ID. New notifications are stored as campaigns with recipient rows. The app edits and deletes all recipient copies for new campaigns; legacy standalone rows remain visible to members and are preserved.

## Gym Store, orders and password-update tracking

Apply these additions only if the corresponding objects are absent:

```sql
ALTER TABLE members ADD COLUMN must_update_password BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE notifications ADD COLUMN category VARCHAR(40) NOT NULL DEFAULT 'System';
ALTER TABLE notifications ADD COLUMN related_record_id BIGINT UNSIGNED NULL;
ALTER TABLE gym_contact_settings ADD COLUMN about_us TEXT NULL;
ALTER TABLE gym_contact_settings ADD COLUMN announcement TEXT NULL;
ALTER TABLE gym_contact_settings ADD COLUMN support_info TEXT NULL;
ALTER TABLE gym_contact_settings ADD COLUMN instagram_url VARCHAR(500) NULL;
ALTER TABLE gym_contact_settings ADD COLUMN facebook_url VARCHAR(500) NULL;
ALTER TABLE gym_contact_settings ADD COLUMN youtube_url VARCHAR(500) NULL;
ALTER TABLE product_orders ADD COLUMN hidden_by_member BOOLEAN NOT NULL DEFAULT FALSE;
```

Create `products`, `cart_items`, `product_orders` and `order_items` using the definitions in `database/schema.sql`. Keep foreign-key and check constraints enabled.

The password-update flag defaults to enabled for accounts that have not completed a password change. If existing members already have `password_changed_at` set, preserve their completed state after adding the column:

```sql
UPDATE members SET must_update_password = 0 WHERE password_changed_at IS NOT NULL;
```

After applying the required additive updates, sign in to the admin portal and confirm that registrations, members and notifications still appear. Keep the backup until the upgraded site has been checked.

## Initial member credential viewing

Fresh installs include `members.initial_password_encrypted` and `members.password_changed_at` in `schema.sql`. Existing installs must add these nullable columns once (check phpMyAdmin Structure first and skip any column already present):

```sql
ALTER TABLE members ADD COLUMN initial_password_encrypted TEXT NULL;
ALTER TABLE members ADD COLUMN password_changed_at DATETIME NULL;
```

Passwords created before this feature cannot be recovered from their existing password hashes; those accounts will show that the initial password is unavailable. New member passwords are encrypted with AES-256-GCM in the database, while the login hash remains the authentication source. The encryption key is created in `.private/member-credential.key`; `.private/.htaccess` denies direct HTTP access. Back up and restrict access to this key with the project files. When a member changes their password, the encrypted initial copy is erased and the admin view reports **User changed password**.
