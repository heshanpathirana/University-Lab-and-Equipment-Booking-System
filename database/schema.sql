-- =====================================================================
-- University Lab and Equipment Booking Management System
-- University of Sri Jayewardenepura, Sri Lanka
-- Database Schema (MySQL 8.0+)
-- =====================================================================

CREATE DATABASE IF NOT EXISTS `university_lab_booking`
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE `university_lab_booking`;

-- ---------------------------------------------------------------------
-- 1. Users Table
-- Stores students, lecturers, and administrators
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `users` (
  `user_id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `full_name` VARCHAR(120) NOT NULL,
  `email` VARCHAR(191) NOT NULL,
  `password_hash` VARCHAR(255) NOT NULL,
  `role` ENUM('student', 'lecturer', 'admin') NOT NULL DEFAULT 'student',
  `department` VARCHAR(120) NOT NULL,
  `account_status` ENUM('active', 'inactive', 'suspended') NOT NULL DEFAULT 'active',
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`user_id`),
  UNIQUE KEY `uq_users_email` (`email`),
  KEY `idx_users_role` (`role`),
  KEY `idx_users_status` (`account_status`),
  KEY `idx_users_department` (`department`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- 2. Laboratories Table
-- Stores university laboratories available for reservation
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `laboratories` (
  `lab_id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `lab_name` VARCHAR(150) NOT NULL,
  `department` VARCHAR(120) NOT NULL,
  `location` VARCHAR(200) NOT NULL,
  `capacity` INT UNSIGNED NOT NULL,
  `description` TEXT NULL,
  `image_url` VARCHAR(500) NULL,
  `status` ENUM('available', 'maintenance', 'inactive') NOT NULL DEFAULT 'available',
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`lab_id`),
  UNIQUE KEY `uq_laboratories_name_location` (`lab_name`, `location`),
  KEY `idx_laboratories_department` (`department`),
  KEY `idx_laboratories_status` (`status`),
  CONSTRAINT `chk_laboratories_capacity` CHECK (`capacity` > 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- 3. Equipment Table
-- Stores borrowable laboratory equipment and total stock quantities
-- Note: `condition` is a reserved keyword in MySQL, so it is backticked
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `equipment` (
  `equipment_id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `equipment_name` VARCHAR(150) NOT NULL,
  `category` VARCHAR(100) NOT NULL,
  `description` TEXT NULL,
  `total_quantity` INT UNSIGNED NOT NULL DEFAULT 0,
  `condition` ENUM('excellent', 'good', 'fair', 'needs_repair') NOT NULL DEFAULT 'good',
  `location` VARCHAR(200) NOT NULL,
  `status` ENUM('available', 'unavailable', 'inactive') NOT NULL DEFAULT 'available',
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`equipment_id`),
  KEY `idx_equipment_name` (`equipment_name`),
  KEY `idx_equipment_category` (`category`),
  KEY `idx_equipment_status` (`status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- 4. Laboratory Bookings Table
-- Tracks student and lecturer laboratory reservation requests
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `lab_bookings` (
  `booking_id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_id` INT UNSIGNED NOT NULL,
  `lab_id` INT UNSIGNED NOT NULL,
  `booking_date` DATE NOT NULL,
  `start_time` TIME NOT NULL,
  `end_time` TIME NOT NULL,
  `purpose` VARCHAR(255) NOT NULL,
  `additional_description` TEXT NULL,
  `status` ENUM('pending', 'approved', 'rejected', 'cancelled') NOT NULL DEFAULT 'pending',
  `rejection_reason` TEXT NULL,
  `approved_by` INT UNSIGNED NULL,
  `reviewed_at` TIMESTAMP NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`booking_id`),
  KEY `idx_lab_bookings_user` (`user_id`, `created_at`),
  KEY `idx_lab_bookings_conflict` (`lab_id`, `booking_date`, `status`, `start_time`, `end_time`),
  KEY `idx_lab_bookings_status_date` (`status`, `booking_date`),
  KEY `idx_lab_bookings_approved_by` (`approved_by`),
  CONSTRAINT `fk_lab_bookings_user`
    FOREIGN KEY (`user_id`) REFERENCES `users` (`user_id`)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT `fk_lab_bookings_lab`
    FOREIGN KEY (`lab_id`) REFERENCES `laboratories` (`lab_id`)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT `fk_lab_bookings_approver`
    FOREIGN KEY (`approved_by`) REFERENCES `users` (`user_id`)
    ON UPDATE CASCADE ON DELETE SET NULL,
  CONSTRAINT `chk_lab_bookings_time` CHECK (`end_time` > `start_time`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- 5. Equipment Bookings Table
-- Tracks student and lecturer equipment borrowing requests and returns
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `equipment_bookings` (
  `booking_id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_id` INT UNSIGNED NOT NULL,
  `equipment_id` INT UNSIGNED NOT NULL,
  `quantity` INT UNSIGNED NOT NULL,
  `borrow_date` DATE NOT NULL,
  `expected_return_date` DATE NOT NULL,
  `actual_return_date` DATE NULL,
  `purpose` VARCHAR(255) NOT NULL,
  `additional_description` TEXT NULL,
  `status` ENUM('pending', 'approved', 'rejected', 'cancelled', 'returned') NOT NULL DEFAULT 'pending',
  `rejection_reason` TEXT NULL,
  `approved_by` INT UNSIGNED NULL,
  `reviewed_at` TIMESTAMP NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`booking_id`),
  KEY `idx_eq_bookings_user` (`user_id`, `created_at`),
  KEY `idx_eq_bookings_availability` (`equipment_id`, `status`, `borrow_date`, `expected_return_date`),
  KEY `idx_eq_bookings_status_dates` (`status`, `borrow_date`, `expected_return_date`),
  KEY `idx_eq_bookings_approved_by` (`approved_by`),
  CONSTRAINT `fk_eq_bookings_user`
    FOREIGN KEY (`user_id`) REFERENCES `users` (`user_id`)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT `fk_eq_bookings_equipment`
    FOREIGN KEY (`equipment_id`) REFERENCES `equipment` (`equipment_id`)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT `fk_eq_bookings_approver`
    FOREIGN KEY (`approved_by`) REFERENCES `users` (`user_id`)
    ON UPDATE CASCADE ON DELETE SET NULL,
  CONSTRAINT `chk_eq_bookings_quantity` CHECK (`quantity` > 0),
  CONSTRAINT `chk_eq_bookings_dates` CHECK (`expected_return_date` >= `borrow_date`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
