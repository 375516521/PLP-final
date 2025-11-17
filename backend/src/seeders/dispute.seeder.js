/**
 * Dispute seeder
 * Path: backend/src/seeders/dispute.seeder.js
 *
 * Create sample disputes for local dev/testing. Run manually (node) or integrate with your
 * existing seeder runner. This script will create 3 sample disputes if none exist.
 *
 * Usage:
 *   node backend/src/seeders/dispute.seeder.js
 *
 * Ensure NODE_ENV and DB connection are set up similar to app startup.
 */

const mongoose = require('mongoose');
const Dispute = require('../models/Dispute');

// Replace with real connection URI or import your existing DB connection bootstrap
const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017/plp_dev';

async function connectDB() {
  await mongoose.connect(MONGO_URI, { useNewUrlParser: true, useUnifiedTopology: true });
  console.log('Seeder connected to DB');
}

async function seed() {
  try {
    await connectDB();
    const count = await Dispute.countDocuments({});
    if (count > 0) {
      console.log('Disputes already seeded. Count:', count);
      process.exit(0);
    }

    const sample1 = new Dispute({
      booking: mongoose.Types.ObjectId(),
      customer: mongoose.Types.ObjectId(),
      technician: mongoose.Types.ObjectId(),
      reason: 'Incomplete job',
      description: 'Left job half done and never returned to finish.',
      evidence: [],
      status: 'OPEN'
    });

    const sample2 = new Dispute({
      booking: mongoose.Types.ObjectId(),
      customer: mongoose.Types.ObjectId(),
      technician: mongoose.Types.ObjectId(),
      reason: 'Overcharged',
      description: 'Technician charged extra parts and refused to show invoice.',
      evidence: [],
      status: 'OPEN'
    });

    const sample3 = new Dispute({
      booking: mongoose.Types.ObjectId(),
      customer: mongoose.Types.ObjectId(),
      technician: mongoose.Types.ObjectId(),
      reason: 'Damaged property',
      description: 'After the job some items were damaged. Technician denies liability.',
      evidence: [],
      status: 'OPEN'
    });

    await sample1.save();
    await sample2.save();
    await sample3.save();

    console.log('Seeded 3 disputes');
    process.exit(0);
  } catch (err) {
    console.error('Seeding error', err);
    process.exit(1);
  }
}

if (require.main === module) {
  seed();
}

module.exports = { seed };
