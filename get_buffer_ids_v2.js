const https = require('https');
const fs = require('fs');
const path = require('path');

const envPath = path.join(__dirname, '.env');
const envContent = fs.readFileSync(envPath, 'utf8');
const tokenMatch = envContent.match(/BUFFER_ACCESS_TOKEN=(.+)/);

const token = tokenMatch ? tokenMatch[1].trim() : 'wlNuHPJikO1IF0JOsZcF-3wwDgPf1Pk_1YDRhRZJ6Jl';

const data = JSON.stringify({
  query: `
    query {
      channels(input: {}) {
        id
        name
        service
        organizationId
      }
    }
  `
});

const options = {
  hostname: 'api.buffer.com',
  port: 443,
  path: '/1/graphql',
  method: 'POST',
  headers: {
    'Authorization': `Bearer ${token}`,
    'Content-Type': 'application/json',
    'Content-Length': Buffer.byteLength(data)
  }
};

const req = https.request(options, (res) => {
  let resData = '';
  res.on('data', (chunk) => resData += chunk);
  res.on('end', () => {
    console.log('HTTP Status:', res.statusCode);
    console.log('Response:', resData);
  });
});

req.on('error', (e) => {
  console.error('Request error:', e);
});

req.write(data);
req.end();
