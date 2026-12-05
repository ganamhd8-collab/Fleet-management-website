'use strict';

const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });

const { start } = require('./api/http-server');

start().catch(error => {
  console.error('GPS Map API failed to start:', error.message);
  process.exit(1);
});
