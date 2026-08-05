const https = require('https');
const fs = require('fs');
const path = require('path');

// Read token directly from .env file to keep it simple
const envPath = path.join(__dirname, '.env');
const envContent = fs.readFileSync(envPath, 'utf8');
const tokenMatch = envContent.match(/BUFFER_ACCESS_TOKEN=(.+)/);

if (!tokenMatch || !tokenMatch[1] || tokenMatch[1] === 'your_buffer_token_here') {
  console.error('Error: Token not found in .env');
  process.exit(1);
}

const token = tokenMatch[1].trim();

const options = {
  hostname: 'api.bufferapp.com',
  port: 443,
  path: '/1/profiles.json',
  method: 'GET',
  headers: {
    'Authorization': `Bearer ${token}`
  }
};

console.log('Fetching your Buffer IDs...');

const req = https.request(options, (res) => {
  let data = '';
  res.on('data', (chunk) => data += chunk);
  res.on('end', () => {
    try {
      const profiles = JSON.parse(data);
      if (profiles.error) {
         console.error('Buffer API Error:', profiles.error);
         return;
      }
      
      console.log('\n✅ ¡Información obtenida con éxito!\n');
      
      let orgId = null;
      
      profiles.forEach(p => {
         if (!orgId && p.organization_id) orgId = p.organization_id;
         console.log(`📱 Canal: ${p.formatted_username} (${p.service})`);
         console.log(`🔑 ID del Perfil (BUFFER_PROFILE_IDS): ${p.id}`);
         console.log('--------------------------------------------------');
      });
      
      if (orgId) {
          console.log(`\n🏢 Tu Organization ID (BUFFER_ORGANIZATION_ID) es: ${orgId}`);
      } else {
          console.log('\n⚠️ No se pudo obtener el Organization ID de los perfiles.');
      }
      
      console.log('\nCopia estos IDs en tu archivo .env');
    } catch (e) {
      console.error('Error parsing response:', e);
    }
  });
});

req.on('error', (e) => {
  console.error('Request error:', e);
});

req.end();
