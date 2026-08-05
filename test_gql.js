const https = require('https');

const token = 'wlNuHPJikO1IF0JOsZcF-3wwDgPf1Pk_1YDRhRZJ6Jl';
const data = JSON.stringify({ query: '{channels(input:{organizationId:"6a727f398832dcf9cda5046b"}){id name service}}' });

function testEndpoint(path) {
  return new Promise((resolve) => {
    const options = {
      hostname: 'api.buffer.com',
      port: 443,
      path: path,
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
        resolve({ path, status: res.statusCode, data: resData });
      });
    });
    req.write(data);
    req.end();
  });
}

async function run() {
  const paths = ['/1/graphql', '/graphql', '/'];
  for (const p of paths) {
    const res = await testEndpoint(p);
    console.log(`Path: ${p} - Status: ${res.status}`);
    if (res.status === 200) {
      console.log('Success!', res.data);
    }
  }
}
run();
