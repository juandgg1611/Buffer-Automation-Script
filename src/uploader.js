const cloudinary = require('cloudinary').v2;
const { config } = require('./config');

// ─────────────────────────────────────────────
//  UPLOADER — Cloudinary integration
//  Uploads a local video file and returns
//  a public URL for Buffer to consume.
// ─────────────────────────────────────────────

// Initialize Cloudinary once
cloudinary.config({
  cloud_name: config.cloudinary.cloudName,
  api_key: config.cloudinary.apiKey,
  api_secret: config.cloudinary.apiSecret,
  secure: true,
});

/**
 * Pauses execution for `ms` milliseconds.
 * @param {number} ms
 */
function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Uploads a local video to Cloudinary with retry logic.
 *
 * @param {string} filePath    - Absolute path to the local video file
 * @param {string} filename    - Original filename (used for Cloudinary public_id)
 * @returns {Promise<string>}  - The public HTTPS URL of the uploaded video
 * @throws {Error}             - If all retries fail
 */
async function uploadToCloudinary(filePath, filename) {
  const maxRetries = config.upload.maxRetries;
  const retryDelay = config.upload.retryDelayMs;

  // Strip extension for the public_id to keep things clean
  const publicId = filename.replace(/\.[^/.]+$/, '').replace(/[^a-zA-Z0-9_-]/g, '_');

  let lastError;

  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      console.log(
        `[Cloudinary] ☁️   Uploading "${filename}"... (attempt ${attempt}/${maxRetries})`
      );

      const result = await cloudinary.uploader.upload(filePath, {
        resource_type: 'video',
        folder: config.cloudinary.folder,
        public_id: publicId,
        overwrite: false,          // Don't overwrite if already uploaded
        chunk_size: 100_000_000,   // 100 MB chunks for large videos
        timeout: 300_000,          // 5 minute timeout
      });

      console.log(`[Cloudinary] ✅  Upload successful! URL: ${result.secure_url}`);
      return result.secure_url;

    } catch (err) {
      lastError = err;
      const isLast = attempt === maxRetries;

      if (!isLast) {
        console.warn(
          `[Cloudinary] ⚠️   Attempt ${attempt} failed: ${err.message}. Retrying in ${retryDelay / 1000}s...`
        );
        await sleep(retryDelay * attempt); // exponential backoff
      }
    }
  }

  throw new Error(
    `[Cloudinary] ❌  All ${maxRetries} upload attempts failed for "${filename}". Last error: ${lastError.message}`
  );
}

/**
 * Deletes a video from Cloudinary by public_id (cleanup after Buffer consumes it).
 * This is optional — only call if you want to free up Cloudinary storage.
 *
 * @param {string} publicId - The Cloudinary public_id (without folder prefix if absolute)
 */
async function deleteFromCloudinary(publicId) {
  try {
    await cloudinary.uploader.destroy(publicId, { resource_type: 'video' });
    console.log(`[Cloudinary] 🗑️   Deleted asset: ${publicId}`);
  } catch (err) {
    console.warn(`[Cloudinary] ⚠️   Could not delete asset "${publicId}": ${err.message}`);
  }
}

module.exports = { uploadToCloudinary, deleteFromCloudinary };
