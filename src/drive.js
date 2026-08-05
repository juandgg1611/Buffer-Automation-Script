const { google } = require('googleapis');
const fs = require('fs');
const path = require('path');
const { pipeline } = require('stream/promises');
const { config } = require('./config');

// ─────────────────────────────────────────────
//  GOOGLE DRIVE SCANNER
//  Lists and downloads files from Google Drive
// ─────────────────────────────────────────────

const SCOPES = ['https://www.googleapis.com/auth/drive.readonly'];

let driveClient = null;

/**
 * Initializes the Google Drive API client if credentials exist.
 */
function initDrive() {
  if (driveClient) return driveClient;

  if (!fs.existsSync(config.googleDrive.credentialsPath)) {
    console.log(`[Drive] ℹ️   No credentials.json found. Google Drive scanning is disabled.`);
    return null;
  }

  if (!config.googleDrive.folderId) {
    console.log(`[Drive] ℹ️   No GOOGLE_DRIVE_FOLDER_ID configured in .env. Drive scanning disabled.`);
    return null;
  }

  try {
    const auth = new google.auth.GoogleAuth({
      keyFile: config.googleDrive.credentialsPath,
      scopes: SCOPES,
    });
    driveClient = google.drive({ version: 'v3', auth });
    return driveClient;
  } catch (err) {
    console.error(`[Drive] ❌  Failed to initialize Drive client: ${err.message}`);
    return null;
  }
}

/**
 * Scans a Google Drive folder and returns files not yet in state.
 *
 * @param {Object} currentState
 * @returns {Promise<{ filename: string, source: 'drive', id: string }[]>}
 */
async function scanDriveVideos(currentState) {
  const drive = initDrive();
  if (!drive) return [];

  console.log(`[Drive] 🔍  Scanning folder ID: ${config.googleDrive.folderId}...`);

  try {
    const res = await drive.files.list({
      q: `'${config.googleDrive.folderId}' in parents and mimeType='video/mp4' and trashed=false`,
      fields: 'files(id, name)',
    });

    const files = res.data.files || [];
    
    // Filter out files already in state (tracked by name)
    const processedFilenames = new Set(Object.keys(currentState.videos || {}));
    const newFiles = files.filter(f => !processedFilenames.has(f.name));

    console.log(`[Drive] 🔍  Found ${files.length} video(s) total, ${newFiles.length} new (not yet scheduled).`);

    return newFiles.map(f => ({
      filename: f.name,
      source: 'drive',
      id: f.id,
    }));

  } catch (err) {
    console.error(`[Drive] ❌  Failed to list files: ${err.message}`);
    return [];
  }
}

/**
 * Downloads a file from Google Drive to the local temp directory.
 *
 * @param {string} fileId
 * @param {string} filename
 * @returns {Promise<string>} Absolute path to the downloaded temp file
 */
async function downloadFromDrive(fileId, filename) {
  const drive = initDrive();
  if (!drive) throw new Error('Drive client not initialized');

  const filePath = path.join(config.tempDir, filename);
  console.log(`[Drive] ⬇️   Downloading "${filename}" to temp folder...`);

  const res = await drive.files.get(
    { fileId, alt: 'media' },
    { responseType: 'stream' }
  );

  await pipeline(res.data, fs.createWriteStream(filePath));
  console.log(`[Drive] ✅  Download complete.`);
  
  return filePath;
}

module.exports = { scanDriveVideos, downloadFromDrive };
