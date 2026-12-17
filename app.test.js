const assert = require('assert');
const fs = require('fs');

const content = fs.readFileSync('app.js', 'utf8');
assert.ok(content.includes('/health'), '/health endpoint tanimli olmali');
console.log('Tum testler basariyla gecti!');
