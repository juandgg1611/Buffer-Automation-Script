const fs = require('fs');
const path = require('path');
const { config } = require('./config');

// ─────────────────────────────────────────────
//  SCANNER — reads the local videos folder
//  and returns files that haven't been
//  processed yet according to the state.
// ─────────────────────────────────────────────

/**
 * Returns an array of absolute file paths for every
 * video found in config.videosFolder that is NOT
 * already tracked in the state (processed / scheduled / error).
 *
 * @param {Object} currentState - The full state object from state.js
 * @returns {string[]} Array of absolute file paths (unprocessed only)
 */
function scanNewVideos(currentState) {
  const folder = config.videosFolder;

  // Create the folder if it doesn't exist yet
  if (!fs.existsSync(folder)) {
    fs.mkdirSync(folder, { recursive: true });
    console.log(`[Scanner] 📁  Created videos folder at: ${folder}`);
    return [];
  }

  const allFiles = fs.readdirSync(folder);

  const videoFiles = allFiles.filter((file) => {
    const ext = path.extname(file).toLowerCase();
    return config.videoExtensions.includes(ext);
  });

  if (videoFiles.length === 0) {
    console.log(`[Scanner] ℹ️   No video files found in: ${folder}`);
    return [];
  }

  // Filter out files already in the state (any status)
  const processedFilenames = new Set(Object.keys(currentState.videos || {}));

  const newFiles = videoFiles.filter((file) => !processedFilenames.has(file));

  console.log(
    `[Scanner] 🔍  Found ${videoFiles.length} video(s) total, ${newFiles.length} new (not yet scheduled).`
  );

  // Return absolute paths sorted alphabetically for deterministic ordering
  return newFiles
    .sort()
    .map((file) => path.join(folder, file));
}

/**
 * Returns all video files in the folder regardless of state,
 * useful for reporting / debugging purposes.
 *
 * @returns {{ filename: string, absolutePath: string, sizeKB: number }[]}
 */
function scanAllVideos() {
  const folder = config.videosFolder;

  if (!fs.existsSync(folder)) return [];

  return fs
    .readdirSync(folder)
    .filter((file) => config.videoExtensions.includes(path.extname(file).toLowerCase()))
    .map((file) => {
      const absPath = path.join(folder, file);
      const stats = fs.statSync(absPath);
      return {
        filename: file,
        absolutePath: absPath,
        sizeKB: Math.round(stats.size / 1024),
      };
    })
    .sort((a, b) => a.filename.localeCompare(b.filename));
}

module.exports = { scanNewVideos, scanAllVideos };
