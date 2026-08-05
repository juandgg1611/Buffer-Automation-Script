require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });

// ─────────────────────────────────────────────
//  CONFIGURATION — edit .env to change values
// ─────────────────────────────────────────────

const config = {
  // ── Buffer API ────────────────────────────────
  buffer: {
    accessToken: process.env.BUFFER_ACCESS_TOKEN || '',
    organizationId: process.env.BUFFER_ORGANIZATION_ID || '',
    // Comma-separated list of Buffer profile IDs (channels)
    profileIds: process.env.BUFFER_PROFILE_IDS
      ? process.env.BUFFER_PROFILE_IDS.split(',').map((id) => id.trim())
      : [],
  },

  // ── Cloudinary ────────────────────────────────
  cloudinary: {
    cloudName: process.env.CLOUDINARY_CLOUD_NAME || '',
    apiKey: process.env.CLOUDINARY_API_KEY || '',
    apiSecret: process.env.CLOUDINARY_API_SECRET || '',
    folder: process.env.CLOUDINARY_FOLDER || 'buffer_automation',
  },

  // ── Google Drive (Optional) ───────────────────
  googleDrive: {
    folderId: process.env.GOOGLE_DRIVE_FOLDER_ID || '',
    credentialsPath: require('path').join(__dirname, '..', 'credentials.json'),
  },

  // ── Local Videos Folder ───────────────────────
  // Place your video files here. Relative to project root or absolute.
  videosFolder: process.env.VIDEOS_FOLDER || require('path').join(__dirname, '..', 'videos'),

  // ── Supported video extensions ────────────────
  videoExtensions: ['.mp4', '.mov', '.avi', '.mkv', '.webm'],

  // ── Scheduling ───────────────────────────────
  schedule: {
    // Three daily time slots in HH:MM (24h, local time)
    // Override via SCHEDULE_TIMES=10:00,14:00,20:00 in .env
    times: process.env.SCHEDULE_TIMES
      ? process.env.SCHEDULE_TIMES.split(',').map((t) => t.trim())
      : ['10:00', '14:00', '20:00'],

    // How many videos to post per slot
    videosPerSlot: parseInt(process.env.VIDEOS_PER_SLOT || '10', 10),
  },

  // ── Retry logic ──────────────────────────────
  upload: {
    maxRetries: 3,
    retryDelayMs: 2000,
  },

  // ── State file ───────────────────────────────
  stateFile: require('path').join(__dirname, '..', 'state.json'),

  // ── Temp folder for processing ───────────────
  tempDir: require('path').join(__dirname, '..', 'temp'),
};

// ─────────────────────────────────────────────
//  Validation — fail fast with clear messages
// ─────────────────────────────────────────────
function validate() {
  const missing = [];

  if (!config.buffer.accessToken || config.buffer.accessToken === 'your_buffer_token_here')
    missing.push('BUFFER_ACCESS_TOKEN');
  if (!config.buffer.organizationId || config.buffer.organizationId === 'your_org_id_here')
    missing.push('BUFFER_ORGANIZATION_ID');
  if (config.buffer.profileIds.length === 0)
    missing.push('BUFFER_PROFILE_IDS');
  if (!config.cloudinary.cloudName || config.cloudinary.cloudName === 'your_cloud_name')
    missing.push('CLOUDINARY_CLOUD_NAME');
  if (!config.cloudinary.apiKey || config.cloudinary.apiKey === 'your_api_key')
    missing.push('CLOUDINARY_API_KEY');
  if (!config.cloudinary.apiSecret || config.cloudinary.apiSecret === 'your_api_secret')
    missing.push('CLOUDINARY_API_SECRET');

  if (missing.length > 0) {
    console.error('\n❌  Missing required environment variables in .env:');
    missing.forEach((v) => console.error(`    - ${v}`));
    console.error('\nPlease fill in your .env file and try again.\n');
    process.exit(1);
  }
}

module.exports = { config, validate };
