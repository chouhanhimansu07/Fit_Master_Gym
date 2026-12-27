CREATE DATABASE IF NOT EXISTS fit_master CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE fit_master;

CREATE TABLE IF NOT EXISTS admins (
 id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY, name VARCHAR(120) NOT NULL, email VARCHAR(190) NOT NULL UNIQUE,
 password_hash VARCHAR(255) NOT NULL, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;
CREATE TABLE IF NOT EXISTS membership_plans (
 id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY, name VARCHAR(120) NOT NULL, duration_months SMALLINT UNSIGNED NOT NULL,
 price DECIMAL(10,2) NOT NULL, discount_percent DECIMAL(5,2) NOT NULL DEFAULT 0, description TEXT,
 benefits TEXT, active BOOLEAN NOT NULL DEFAULT TRUE, popular BOOLEAN NOT NULL DEFAULT FALSE,
 created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;
CREATE TABLE IF NOT EXISTS registrations (
 id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY, candidate_id CHAR(5) NOT NULL UNIQUE, name VARCHAR(120) NOT NULL,
 email VARCHAR(190) NOT NULL, phone VARCHAR(30) NOT NULL, age TINYINT UNSIGNED NULL, address TEXT, gender VARCHAR(40) NULL,
 plan_id BIGINT UNSIGNED NOT NULL, status ENUM('Pending','Approved','Rejected') NOT NULL DEFAULT 'Pending',
 created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, reviewed_at DATETIME NULL,
 INDEX idx_reg_status_date(status,created_at), CONSTRAINT fk_reg_plan FOREIGN KEY(plan_id) REFERENCES membership_plans(id)
) ENGINE=InnoDB;
CREATE TABLE IF NOT EXISTS members (
 id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY, candidate_id CHAR(5) NOT NULL UNIQUE, username VARCHAR(80) NOT NULL UNIQUE,
 name VARCHAR(120) NOT NULL, email VARCHAR(190) NOT NULL, phone VARCHAR(30) NOT NULL, age TINYINT UNSIGNED NULL,
 address TEXT, gender VARCHAR(40) NULL, password_hash VARCHAR(255) NOT NULL, initial_password_encrypted TEXT NULL,
 password_changed_at DATETIME NULL, must_update_password BOOLEAN NOT NULL DEFAULT TRUE, active BOOLEAN NOT NULL DEFAULT TRUE,
 created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
 INDEX idx_member_name(name), INDEX idx_member_phone(phone)
) ENGINE=InnoDB;
CREATE TABLE IF NOT EXISTS subscriptions (
 id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY, member_id BIGINT UNSIGNED NOT NULL, plan_id BIGINT UNSIGNED NOT NULL,
 start_date DATE NOT NULL, end_date DATE NOT NULL, status ENUM('Active','Expired','Cancelled') NOT NULL DEFAULT 'Active',
 created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, INDEX idx_sub_end(end_date,status),
 CONSTRAINT fk_sub_member FOREIGN KEY(member_id) REFERENCES members(id), CONSTRAINT fk_sub_plan FOREIGN KEY(plan_id) REFERENCES membership_plans(id)
) ENGINE=InnoDB;
CREATE TABLE IF NOT EXISTS payments (
 id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY, member_id BIGINT UNSIGNED NOT NULL, subscription_id BIGINT UNSIGNED NULL,
 amount DECIMAL(10,2) NOT NULL, payment_date DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, reference VARCHAR(120) NULL, payment_method VARCHAR(40) NOT NULL DEFAULT 'Cash',
 status ENUM('Recorded','Refunded') NOT NULL DEFAULT 'Recorded', created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
 UNIQUE KEY uq_payment_reference(reference), CONSTRAINT fk_pay_member FOREIGN KEY(member_id) REFERENCES members(id),
 CONSTRAINT fk_pay_sub FOREIGN KEY(subscription_id) REFERENCES subscriptions(id)
) ENGINE=InnoDB;
CREATE TABLE IF NOT EXISTS queries (
 id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY, name VARCHAR(120) NOT NULL, email VARCHAR(190) NOT NULL,
 phone VARCHAR(30) NULL, subject VARCHAR(180) NOT NULL, message TEXT NOT NULL,
 source ENUM('Public','Member') NOT NULL DEFAULT 'Public', member_id BIGINT UNSIGNED NULL,
 status ENUM('Open','Resolved') NOT NULL DEFAULT 'Open', created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT fk_query_member FOREIGN KEY(member_id) REFERENCES members(id)
) ENGINE=InnoDB;
CREATE TABLE IF NOT EXISTS notification_campaigns (
 id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY, title VARCHAR(180) NOT NULL, body TEXT NOT NULL,
 created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;
CREATE TABLE IF NOT EXISTS notifications (
 id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY, user_type ENUM('admin','member') NOT NULL, user_id BIGINT UNSIGNED NOT NULL DEFAULT 0,
 title VARCHAR(180) NOT NULL, body TEXT NOT NULL, is_read BOOLEAN NOT NULL DEFAULT FALSE, campaign_id BIGINT UNSIGNED NULL,
 category VARCHAR(40) NOT NULL DEFAULT 'System', related_record_id BIGINT UNSIGNED NULL,
 created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, INDEX idx_notice_user(user_type,user_id,is_read,created_at), INDEX idx_notice_campaign(campaign_id), INDEX idx_notice_category(category,created_at),
 CONSTRAINT fk_notice_campaign FOREIGN KEY(campaign_id) REFERENCES notification_campaigns(id) ON DELETE CASCADE
) ENGINE=InnoDB;
CREATE TABLE IF NOT EXISTS gallery_images (
 id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY, title VARCHAR(150) NOT NULL, description TEXT NULL,
 image_path VARCHAR(255) NOT NULL, active BOOLEAN NOT NULL DEFAULT TRUE, sort_order INT NOT NULL DEFAULT 0,
 created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;
CREATE TABLE IF NOT EXISTS member_workouts (
 id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY, member_id BIGINT UNSIGNED NOT NULL, day_name ENUM('Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday') NOT NULL,
 details TEXT NOT NULL, updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
 UNIQUE KEY uq_member_workout(member_id,day_name), CONSTRAINT fk_workout_member FOREIGN KEY(member_id) REFERENCES members(id) ON DELETE CASCADE
) ENGINE=InnoDB;
CREATE TABLE IF NOT EXISTS member_meals (
 id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY, member_id BIGINT UNSIGNED NOT NULL, meal_slot ENUM('Morning','Afternoon','Evening','Night') NOT NULL,
 meal_name VARCHAR(150) NOT NULL DEFAULT '', timing VARCHAR(80) NOT NULL DEFAULT '', details TEXT NOT NULL,
 updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
 UNIQUE KEY uq_member_meal(member_id,meal_slot), CONSTRAINT fk_meal_member FOREIGN KEY(member_id) REFERENCES members(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS products (
 id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 title VARCHAR(150) NOT NULL,
 description TEXT NOT NULL,
 image_path VARCHAR(255) NOT NULL,
 actual_price DECIMAL(10,2) NOT NULL,
 selling_price DECIMAL(10,2) NOT NULL,
 stock INT UNSIGNED NOT NULL DEFAULT 0,
 active BOOLEAN NOT NULL DEFAULT TRUE,
 created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
 updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
 CONSTRAINT chk_product_actual CHECK(actual_price > 0),
 CONSTRAINT chk_product_selling CHECK(selling_price > 0 AND selling_price <= actual_price),
 INDEX idx_product_active(active,created_at)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS cart_items (
 id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 member_id BIGINT UNSIGNED NOT NULL,
 product_id BIGINT UNSIGNED NOT NULL,
 quantity INT UNSIGNED NOT NULL DEFAULT 1,
 created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
 updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
 UNIQUE KEY uq_cart_member_product(member_id,product_id),
 CONSTRAINT chk_cart_quantity CHECK(quantity > 0),
 CONSTRAINT fk_cart_member FOREIGN KEY(member_id) REFERENCES members(id) ON DELETE CASCADE,
 CONSTRAINT fk_cart_product FOREIGN KEY(product_id) REFERENCES products(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS product_orders (
 id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 order_number VARCHAR(30) NOT NULL UNIQUE,
 member_id BIGINT UNSIGNED NOT NULL,
 total_amount DECIMAL(10,2) NOT NULL,
 status ENUM('Pending','Processing','Delivered','Cancelled') NOT NULL DEFAULT 'Pending',
 hidden_by_member BOOLEAN NOT NULL DEFAULT FALSE,
 delivery_verified_at DATETIME NULL,
 delivered_by BIGINT UNSIGNED NULL,
 created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
 updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
 INDEX idx_order_member(member_id,created_at),
 CONSTRAINT fk_order_member FOREIGN KEY(member_id) REFERENCES members(id),
 CONSTRAINT fk_order_admin FOREIGN KEY(delivered_by) REFERENCES admins(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS order_items (
 id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 order_id BIGINT UNSIGNED NOT NULL,
 product_id BIGINT UNSIGNED NULL,
 product_name VARCHAR(150) NOT NULL,
 product_image VARCHAR(255) NOT NULL,
 selling_price DECIMAL(10,2) NOT NULL,
 quantity INT UNSIGNED NOT NULL,
 line_total DECIMAL(10,2) NOT NULL,
 CONSTRAINT fk_item_order FOREIGN KEY(order_id) REFERENCES product_orders(id) ON DELETE CASCADE,
 CONSTRAINT fk_item_product FOREIGN KEY(product_id) REFERENCES products(id) ON DELETE SET NULL,
 INDEX idx_order_item(order_id)
) ENGINE=InnoDB;

INSERT INTO membership_plans(name,duration_months,price,discount_percent,description,benefits,popular)
SELECT 'Essential',1,2499,0,'A focused start with full gym access.','Open gym access\nFitness assessment\nLocker facilities',0 WHERE NOT EXISTS (SELECT 1 FROM membership_plans WHERE name='Essential');
INSERT INTO membership_plans(name,duration_months,price,discount_percent,description,benefits,popular)
SELECT 'Performance',3,6499,10,'Build consistency with coaching support.','Everything in Essential\nMonthly coach check-in\nGroup classes',1 WHERE NOT EXISTS (SELECT 1 FROM membership_plans WHERE name='Performance');
INSERT INTO membership_plans(name,duration_months,price,discount_percent,description,benefits,popular)
SELECT 'Transformation',12,21999,15,'A full year of guided progress.','Everything in Performance\nPersonalised workout plan\nQuarterly progress review',0 WHERE NOT EXISTS (SELECT 1 FROM membership_plans WHERE name='Transformation');

-- Portal content tables and initial editable website content.
CREATE TABLE IF NOT EXISTS services (
 id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 title VARCHAR(150) NOT NULL,
 description TEXT NOT NULL,
 image_path VARCHAR(255) NOT NULL,
 active BOOLEAN NOT NULL DEFAULT TRUE,
 created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
 updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
 INDEX idx_service_active(active,created_at)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS gym_contact_settings (
 id TINYINT UNSIGNED PRIMARY KEY,
 gym_name VARCHAR(150) NOT NULL,
 address TEXT NOT NULL,
 phone VARCHAR(40) NOT NULL,
 email VARCHAR(190) NOT NULL,
 opening_hours TEXT NOT NULL,
 maps_url VARCHAR(500) NULL,
 about_us TEXT NULL,
 announcement TEXT NULL,
 support_info TEXT NULL,
 instagram_url VARCHAR(500) NULL,
 facebook_url VARCHAR(500) NULL,
 youtube_url VARCHAR(500) NULL,
 updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

INSERT INTO gym_contact_settings(id,gym_name,address,phone,email,opening_hours,maps_url)
SELECT 1,'Fit Master Gym','Main Road','+91 98765 43210','hello@fitmastergym.in','Mon-Sat | 5:30 AM-10 PM\nSun | 7 AM-1 PM',''
WHERE NOT EXISTS (SELECT 1 FROM gym_contact_settings WHERE id=1);

INSERT INTO services(title,description,image_path,active)
SELECT 'Personal Training','Get personalised fitness guidance and structured training support to achieve your fitness goals.','https://images.unsplash.com/photo-1571019613454-1cb2f99b2d8b?auto=format&fit=crop&w=900&q=80',1
WHERE NOT EXISTS (SELECT 1 FROM services);
INSERT INTO services(title,description,image_path,active)
SELECT 'Strength Training','Build strength with progressive coaching and professional gym equipment.','https://images.unsplash.com/photo-1583454110551-21f2fa2afe61?auto=format&fit=crop&w=900&q=80',1
WHERE (SELECT COUNT(*) FROM services)=1;
INSERT INTO services(title,description,image_path,active)
SELECT 'Cardio Training','Improve cardiovascular fitness and endurance with training that keeps you moving.','https://images.unsplash.com/photo-1538805060514-97d9cc17730c?auto=format&fit=crop&w=900&q=80',1
WHERE (SELECT COUNT(*) FROM services)=2;
INSERT INTO services(title,description,image_path,active)
SELECT 'Weight Management','Get practical fitness guidance and support for a healthier lifestyle.','https://images.unsplash.com/photo-1517836357463-d25dfeac3438?auto=format&fit=crop&w=900&q=80',1
WHERE (SELECT COUNT(*) FROM services)=3;
INSERT INTO services(title,description,image_path,active)
SELECT 'Workout Planning','Follow a structured, goal-oriented routine designed to build consistency.','https://images.unsplash.com/photo-1518611012118-696072aa579a?auto=format&fit=crop&w=900&q=80',1
WHERE (SELECT COUNT(*) FROM services)=4;
INSERT INTO services(title,description,image_path,active)
SELECT 'Fitness Assessment','Review your fitness progress and get guidance based on your individual goals.','https://images.unsplash.com/photo-1579758629938-03607ccdbaba?auto=format&fit=crop&w=900&q=80',1
WHERE (SELECT COUNT(*) FROM services)=5;
