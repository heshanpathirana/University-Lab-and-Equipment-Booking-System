-- =====================================================================
-- University Lab and Equipment Booking Management System
-- University of Sri Jayewardenepura, Sri Lanka
-- Initial Sample Seed Data
-- =====================================================================
-- Note: Sample user accounts (with bcrypt password hashes) will be added
-- in the authentication step via a dedicated seed script.

USE `university_lab_booking`;

-- ---------------------------------------------------------------------
-- Sample Laboratories
-- ---------------------------------------------------------------------
INSERT IGNORE INTO `laboratories`
  (`lab_name`, `department`, `location`, `capacity`, `description`, `image_url`, `status`)
VALUES
  (
    'Computer Systems Lab 01',
    'Department of Computer Science',
    'Science Faculty Building, 2nd Floor, Room 204',
    45,
    'Equipped with modern desktop workstations, high-speed LAN, and projection systems for programming and software engineering practicals.',
    NULL,
    'available'
  ),
  (
    'Networking & Cybersecurity Lab',
    'Department of Information Technology',
    'Faculty of Computing, 3rd Floor, Room 302',
    30,
    'Dedicated lab featuring managed routers, switches, firewall racks, and isolated network pods for computer networking and security modules.',
    NULL,
    'available'
  ),
  (
    'Electronics & Embedded Systems Lab',
    'Department of Physics',
    'Physical Sciences Block, 1st Floor, Room 108',
    35,
    'Workbenches equipped with digital oscilloscopes, DC power supplies, soldering stations, and microcontroller development kits.',
    NULL,
    'available'
  ),
  (
    'Analytical Chemistry Lab',
    'Department of Chemistry',
    'Chemistry Complex, Ground Floor, Lab A2',
    40,
    'General and analytical chemistry facility with fume hoods, spectrophotometers, analytical balances, and safety showers.',
    NULL,
    'available'
  ),
  (
    'Microbiology Research Lab',
    'Department of Botany',
    'Biological Sciences Building, 2nd Floor, Lab B5',
    25,
    'Controlled laboratory with laminar flow cabinets, autoclaves, incubators, and compound microscopes.',
    NULL,
    'maintenance'
  );

-- ---------------------------------------------------------------------
-- Sample Equipment
-- ---------------------------------------------------------------------
INSERT INTO `equipment`
  (`equipment_name`, `category`, `description`, `total_quantity`, `condition`, `location`, `status`)
SELECT * FROM (
  SELECT
    'Digital Storage Oscilloscope (100 MHz)' AS `equipment_name`,
    'Electronics' AS `category`,
    'Dual-channel 100 MHz oscilloscope with probes and USB data export.' AS `description`,
    12 AS `total_quantity`,
    'excellent' AS `condition`,
    'Electronics & Embedded Systems Lab - Cabinet E1' AS `location`,
    'available' AS `status`
  UNION ALL SELECT
    'Arduino Uno R3 Starter Kit',
    'Microcontrollers',
    'Includes Arduino Uno board, breadboard, jumper wires, sensors, and USB cable.',
    25,
    'good',
    'Electronics & Embedded Systems Lab - Shelf M2',
    'available'
  UNION ALL SELECT
    'Raspberry Pi 4 Model B (4GB)',
    'Microcontrollers',
    'Single-board computer with power adapter, micro-HDMI cable, and case.',
    15,
    'excellent',
    'Computer Systems Lab 01 - Storage Locker C3',
    'available'
  UNION ALL SELECT
    'UV-Vis Spectrophotometer',
    'Chemistry',
    'Benchtop UV-Visible spectrophotometer for absorbance and concentration analysis.',
    4,
    'good',
    'Analytical Chemistry Lab - Instrument Bench 1',
    'available'
  UNION ALL SELECT
    'Compound Optical Microscope',
    'Biology',
    'Binocular microscope with 40x to 1000x oil-immersion magnification.',
    18,
    'good',
    'Microbiology Research Lab - Cabinet B2',
    'available'
  UNION ALL SELECT
    'Digital Multimeter (Auto-Ranging)',
    'Measurement',
    'True-RMS handheld digital multimeter with test leads.',
    30,
    'fair',
    'Electronics & Embedded Systems Lab - Drawer D4',
    'available'
) AS seed_data
WHERE NOT EXISTS (SELECT 1 FROM `equipment` LIMIT 1);
