const fs = require('fs');
const { config } = require('./config');

// ─────────────────────────────────────────────
//  STATE MANAGER — persistent JSON file
//  that tracks every video ever seen.
// ─────────────────────────────────────────────

/*
  state.json structure:
  {
    "lastUpdated": "ISO string",
    "videos": {
      "my_video.mp4": {
        "status": "scheduled" | "error" | "pending",
        "addedAt": "ISO string",
        "scheduledAt": "ISO string | null",
        "bufferId": "string | null",
        "cloudinaryUrl": "string | null",
        "caption": "string | null",
        "comment": "string | null",
        "error": "string | null"
      }
    }
  }
*/

/**
 * Loads the state from disk. Creates a fresh state file if it doesn't exist.
 * @returns {Object} The full state object.
 */
function getState() {
  if (!fs.existsSync(config.stateFile)) {
    const freshState = { lastUpdated: new Date().toISOString(), videos: {} };
    saveState(freshState);
    console.log(`[State] 🆕  Created new state file at: ${config.stateFile}`);
    return freshState;
  }

  try {
    const raw = fs.readFileSync(config.stateFile, 'utf-8');
    return JSON.parse(raw);
  } catch (err) {
    console.error(`[State] ⚠️   Could not parse state.json — starting fresh. Error: ${err.message}`);
    const freshState = { lastUpdated: new Date().toISOString(), videos: {} };
    saveState(freshState);
    return freshState;
  }
}

/**
 * Saves the full state object to disk.
 * @param {Object} state
 */
function saveState(state) {
  state.lastUpdated = new Date().toISOString();
  fs.writeFileSync(config.stateFile, JSON.stringify(state, null, 2), 'utf-8');
}

/**
 * Registers a new video as "pending" in the state.
 * @param {string} filename
 */
function markAsPending(filename) {
  const state = getState();
  state.videos[filename] = {
    status: 'pending',
    addedAt: new Date().toISOString(),
    scheduledAt: null,
    bufferId: null,
    cloudinaryUrl: null,
    caption: null,
    comment: null,
    error: null,
  };
  saveState(state);
}

/**
 * Updates a video entry to "scheduled" with all details.
 * @param {string} filename
 * @param {Object} details
 * @param {string} details.scheduledAt  - ISO string of scheduled time
 * @param {string} details.bufferId     - The post ID returned by Buffer
 * @param {string} details.cloudinaryUrl
 * @param {string} details.caption
 * @param {string} details.comment
 */
function markAsScheduled(filename, details) {
  const state = getState();
  state.videos[filename] = {
    ...(state.videos[filename] || {}),
    status: 'scheduled',
    scheduledAt: details.scheduledAt,
    bufferId: details.bufferId,
    cloudinaryUrl: details.cloudinaryUrl,
    caption: details.caption,
    comment: details.comment,
    error: null,
  };
  saveState(state);
  console.log(`[State] ✅  Marked "${filename}" as scheduled for ${details.scheduledAt}`);
}

/**
 * Updates a video entry to "error" status.
 * @param {string} filename
 * @param {string} errorMessage
 */
function markAsError(filename, errorMessage) {
  const state = getState();
  state.videos[filename] = {
    ...(state.videos[filename] || {}),
    status: 'error',
    error: errorMessage,
  };
  saveState(state);
  console.error(`[State] ❌  Marked "${filename}" as error: ${errorMessage}`);
}

/**
 * Returns a summary of the state for reporting.
 * @returns {{ total: number, scheduled: number, pending: number, error: number }}
 */
function getSummary() {
  const state = getState();
  const videos = Object.values(state.videos);
  return {
    total: videos.length,
    scheduled: videos.filter((v) => v.status === 'scheduled').length,
    pending: videos.filter((v) => v.status === 'pending').length,
    error: videos.filter((v) => v.status === 'error').length,
  };
}

/**
 * Returns all video entries with a specific status.
 * @param {'scheduled'|'error'|'pending'} status
 * @returns {Array<{ filename: string } & Object>}
 */
function getByStatus(status) {
  const state = getState();
  return Object.entries(state.videos)
    .filter(([, v]) => v.status === status)
    .map(([filename, data]) => ({ filename, ...data }));
}

module.exports = {
  getState,
  saveState,
  markAsPending,
  markAsScheduled,
  markAsError,
  getSummary,
  getByStatus,
};
