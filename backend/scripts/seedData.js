const path = require('path');
const dotenv = require('dotenv');

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const { connectDB, closeConnection } = require('../config/db');
const Laboratory = require('../models/schemas/Laboratory');
const Equipment = require('../models/schemas/Equipment');

const SAMPLE_LABS = [
  {
    lab_name: 'Computer Systems Lab 01',
    department: 'Department of Computer Science',
    location: 'Science Faculty Building, 2nd Floor, Room 204',
    capacity: 45,
    description:
      'Equipped with modern desktop workstations, high-speed LAN, and projection systems for programming and software engineering practicals.',
    image_url: null,
    status: 'available',
  },
  {
    lab_name: 'Networking & Cybersecurity Lab',
    department: 'Department of Information Technology',
    location: 'Faculty of Computing, 3rd Floor, Room 302',
    capacity: 30,
    description:
      'Dedicated lab featuring managed routers, switches, firewall racks, and isolated network pods for computer networking and security modules.',
    image_url: null,
    status: 'available',
  },
  {
    lab_name: 'Electronics & Embedded Systems Lab',
    department: 'Department of Physics',
    location: 'Physical Sciences Block, 1st Floor, Room 108',
    capacity: 35,
    description:
      'Workbenches equipped with digital oscilloscopes, DC power supplies, soldering stations, and microcontroller development kits.',
    image_url: null,
    status: 'available',
  },
  {
    lab_name: 'Analytical Chemistry Lab',
    department: 'Department of Chemistry',
    location: 'Chemistry Complex, Ground Floor, Lab A2',
    capacity: 40,
    description:
      'General and analytical chemistry facility with fume hoods, spectrophotometers, analytical balances, and safety showers.',
    image_url: null,
    status: 'available',
  },
  {
    lab_name: 'Microbiology Research Lab',
    department: 'Department of Botany',
    location: 'Biological Sciences Building, 2nd Floor, Lab B5',
    capacity: 25,
    description:
      'Controlled laboratory with laminar flow cabinets, autoclaves, incubators, and compound microscopes.',
    image_url: null,
    status: 'maintenance',
  },
];

const SAMPLE_EQUIPMENT = [
  {
    equipment_name: 'Digital Storage Oscilloscope (100 MHz)',
    category: 'Electronics',
    description: 'Dual-channel 100 MHz oscilloscope with probes and USB data export.',
    total_quantity: 12,
    condition: 'excellent',
    location: 'Electronics & Embedded Systems Lab - Cabinet E1',
    status: 'available',
  },
  {
    equipment_name: 'Arduino Uno R3 Starter Kit',
    category: 'Microcontrollers',
    description: 'Includes Arduino Uno board, breadboard, jumper wires, sensors, and USB cable.',
    total_quantity: 25,
    condition: 'good',
    location: 'Electronics & Embedded Systems Lab - Shelf M2',
    status: 'available',
  },
  {
    equipment_name: 'Raspberry Pi 4 Model B (4GB)',
    category: 'Microcontrollers',
    description: 'Single-board computer with power adapter, micro-HDMI cable, and case.',
    total_quantity: 15,
    condition: 'excellent',
    location: 'Computer Systems Lab 01 - Storage Locker C3',
    status: 'available',
  },
  {
    equipment_name: 'UV-Vis Spectrophotometer',
    category: 'Chemistry',
    description: 'Benchtop UV-Visible spectrophotometer for absorbance and concentration analysis.',
    total_quantity: 4,
    condition: 'good',
    location: 'Analytical Chemistry Lab - Instrument Bench 1',
    status: 'available',
  },
  {
    equipment_name: 'Compound Optical Microscope',
    category: 'Biology',
    description: 'Binocular microscope with 40x to 1000x oil-immersion magnification.',
    total_quantity: 18,
    condition: 'good',
    location: 'Microbiology Research Lab - Cabinet B2',
    status: 'available',
  },
  {
    equipment_name: 'Digital Multimeter (Auto-Ranging)',
    category: 'Measurement',
    description: 'True-RMS handheld digital multimeter with test leads.',
    total_quantity: 30,
    condition: 'fair',
    location: 'Electronics & Embedded Systems Lab - Drawer D4',
    status: 'available',
  },
];

async function seedData() {
  try {
    await connectDB();
    console.log('Seeding sample laboratories and equipment into MongoDB...');

    for (const lab of SAMPLE_LABS) {
      const existing = await Laboratory.findOne(
        { lab_name: lab.lab_name, location: lab.location },
        { _id: 1 }
      ).lean();
      if (existing) {
        console.log(`  [SKIP] Lab already exists: ${lab.lab_name}`);
        continue;
      }
      await Laboratory.create(lab);
      console.log(`  [CREATED] Lab: ${lab.lab_name}`);
    }

    const eqCount = await Equipment.countDocuments();
    if (eqCount > 0) {
      console.log(`  [SKIP] Equipment collection already has ${eqCount} records.`);
    } else {
      await Equipment.insertMany(SAMPLE_EQUIPMENT);
      console.log(`  [CREATED] ${SAMPLE_EQUIPMENT.length} sample equipment items.`);
    }

    console.log('Sample data seeding completed.');
  } catch (err) {
    console.error('Failed to seed sample data:', err.message);
    process.exitCode = 1;
  } finally {
    await closeConnection();
  }
}

seedData();
