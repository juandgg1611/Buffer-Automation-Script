const https = require('https');
require('dotenv').config();

const token = process.env.BUFFER_ACCESS_TOKEN;
if(!token) { console.error("No token"); process.exit(1); }

const query = `
  query {
    tiktokMetadata: __type(name: "TikTokPostMetadataInput") { inputFields { name } }
  }
`;

const data = JSON.stringify({ query });

const options = {
  hostname: 'api.buffer.com',
  port: 443,
  path: '/graphql',
  method: 'POST',
  headers: {
    'Authorization': `Bearer ${token}`,
    'Content-Type': 'application/json',
    'Content-Length': Buffer.byteLength(data)
  }
};

const req = https.request(options, (res) => {
  let resData = '';
  res.on('data', chunk => resData += chunk);
  res.on('end', () => {
    console.log(JSON.stringify(JSON.parse(resData), null, 2));
  });
});

req.write(data);
req.end();
