/**
 * Module entry
 * Path: backend/src/dispute.index.js
 *
 * Simple file that exports a router and helpers so main server can mount the module easily.
 *
 * Example in your server.js:
 *
 * const disputeModule = require('./src/dispute.index');
 * app.use('/api', disputeModule.router);
 *
 * And if you want to seed:
 * const { seed } = require('./src/seeders/dispute.seeder');
 */

const express = require('express');
const router = express.Router();
const disputeRoutes = require('./routes/dispute.routes');

// Mount routes under /disputes
router.use('/', disputeRoutes);

module.exports = { router, Dispute: require('./models/Dispute'), seed: require('./seeders/dispute.seeder').seed };
