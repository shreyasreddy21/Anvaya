/**
 * One-time script to create (or reset) the SuperAdmin account.
 * Run from the backend/ directory, with the password in the environment
 * (never hardcoded — this file is committed to the repo):
 *   ADMIN_PASSWORD='<strong password>' node seeds/createAdmin.js
 * or put ADMIN_PASSWORD (and optionally ADMIN_USERNAME) in backend/.env.
 *
 * Safe to re-run — upserts by username, so it won't create duplicates.
 */
import 'dotenv/config';
import mongoose from 'mongoose';
import SuperAdmin from '../models/SuperAdmin.js';

const USERNAME = (process.env.ADMIN_USERNAME || 'admin').trim().toLowerCase();
const PASSWORD = process.env.ADMIN_PASSWORD;

if (!PASSWORD || PASSWORD.length < 12) {
  console.error('[FATAL] Set ADMIN_PASSWORD (at least 12 characters) before running this script.');
  process.exit(1);
}

const uri = process.env.MONGO_URI;
if (!uri) {
  console.error('[FATAL] MONGO_URI is not set in .env');
  process.exit(1);
}

await mongoose.connect(uri);
console.log('[db] Connected');

// Delete any existing admin with this username (handles corrupt documents too)
await SuperAdmin.deleteMany({ username: USERNAME });

const admin = new SuperAdmin({ username: USERNAME, password: PASSWORD });
await admin.save();  // pre-save hook hashes the password automatically

console.log(`[ok] SuperAdmin "${USERNAME}" created successfully`);
console.log('     Log in as', USERNAME, 'with the ADMIN_PASSWORD you set.');

await mongoose.disconnect();
