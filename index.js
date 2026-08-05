require('dotenv').config();
const path = require('path');
const fs = require('fs');

const { config, validate } = require('./src/config');
const { scanNewVideos, scanAllVideos } = require('./src/scanner');
const { getState, markAsPending, markAsScheduled, markAsError, getSummary } = require('./src/state');
const { assignSchedule, formatScheduleTime } = require('./src/scheduler');
const { uploadToCloudinary } = require('./src/uploader');
const { publishToBuffer } = require('./src/buffer');
const { getUniqueCaption, getRandomComment } = require('./src/captions');

const { scanDriveVideos, downloadFromDrive } = require('./src/drive');

// ─────────────────────────────────────────────────────────────────────────────
//  MAIN ORCHESTRATOR
//  Runs the full pipeline: scan → schedule → upload → post → state update
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Prints a styled header to the console.
 */
function printHeader() {
  console.log('\n');
  console.log('╔══════════════════════════════════════════════════════╗');
  console.log('║          🎬  BUFFER AUTO-UPLOADER  v2.1             ║');
  console.log('╚══════════════════════════════════════════════════════╝');
  console.log(`  📅  Started: ${new Date().toLocaleString('es-CO')}`);
  console.log(`  📁  Local folder: ${config.videosFolder}`);
  if (config.googleDrive.folderId) {
    console.log(`  ☁️   Drive folder: ${config.googleDrive.folderId}`);
  }
  console.log(`  🕐  Daily slots: ${config.schedule.times.join(', ')}`);
  console.log(`  🎯  Videos per slot: ${config.schedule.videosPerSlot}`);
  console.log('──────────────────────────────────────────────────────\n');
}

/**
 * Prints the final summary report.
 */
function printReport(results) {
  const summary = getSummary();
  const { scheduled, failed, skipped } = results;

  console.log('\n──────────────────────────────────────────────────────');
  console.log('  📊  FINAL REPORT');
  console.log('──────────────────────────────────────────────────────');
  console.log(`  ✅  Successfully scheduled: ${scheduled}`);
  console.log(`  ❌  Failed:                 ${failed}`);
  console.log(`  ⏭️   Skipped (no slot):      ${skipped}`);
  console.log('  ──');
  console.log(`  📦  Total videos in state:  ${summary.total}`);
  console.log(`  🗂️   All-time scheduled:     ${summary.scheduled}`);
  console.log(`  ⚠️   All-time errors:        ${summary.error}`);
  console.log('╚══════════════════════════════════════════════════════╝\n');
}

/**
 * Ensures the temp directory exists.
 */
function ensureTempDir() {
  if (!fs.existsSync(config.tempDir)) {
    fs.mkdirSync(config.tempDir, { recursive: true });
  }
}

/**
 * Main pipeline execution.
 */
async function main() {
  // 1. Validate config
  validate();

  printHeader();
  ensureTempDir();

  const results = { scheduled: 0, failed: 0, skipped: 0 };

  // 2. Load current state
  const currentState = getState();
  console.log('[Init] 📋  State loaded.\n');

  // 3. Scan for new videos (Dual Scan: Local + Drive)
  const localVideoPaths = scanNewVideos(currentState);
  const localItems = localVideoPaths.map(p => ({
    filename: path.basename(p),
    source: 'local',
    absolutePath: p
  }));

  const driveItems = await scanDriveVideos(currentState);

  // Combine both sources
  const allItems = [...localItems, ...driveItems];

  if (allItems.length === 0) {
    console.log('\n⚠️   No new videos to process. Add .mp4 files locally or to Drive and run again.\n');
    printReport(results);
    return;
  }

  // 4. Assign schedule to each new video
  const newFilenames = allItems.map(item => item.filename);
  console.log(`\n[Scheduler] 📅  Assigning time slots to ${newFilenames.length} video(s)...`);
  const scheduleAssignments = assignSchedule(newFilenames, currentState);

  if (scheduleAssignments.length === 0) {
    console.error('[Scheduler] ❌  Could not assign any slots. Check SCHEDULE_TIMES in .env.');
    printReport(results);
    return;
  }

  // Map the schedule back to the full items to keep 'source' and 'id' data
  const schedule = scheduleAssignments.map(assignment => {
    const itemInfo = allItems.find(i => i.filename === assignment.filename);
    return { ...assignment, ...itemInfo };
  });

  console.log('\n[Scheduler] 📋  Planned schedule:');
  schedule.forEach(({ filename, source, scheduledAt }, i) => {
    const srcIcon = source === 'drive' ? '☁️ ' : '📁';
    console.log(`   ${String(i + 1).padStart(3)}. [${srcIcon}] ${filename.padEnd(35)} → ${formatScheduleTime(scheduledAt)}`);
  });
  console.log('');

  // 5. Mark all as pending in state
  for (const { filename } of schedule) {
    markAsPending(filename);
  }

  // 6. Process each video
  for (const item of schedule) {
    const { filename, source, scheduledAt } = item;
    console.log(`\n${'─'.repeat(54)}`);
    console.log(`[Processing] 🎬  ${filename}`);
    console.log(`             ⏰  Target: ${formatScheduleTime(scheduledAt)}`);
    console.log(`             📌  Source: ${source === 'drive' ? 'Google Drive' : 'Local Folder'}`);

    let uploadFilePath = item.absolutePath; // Defaults to local path
    let isTempFile = false;

    try {
      // a) If from Drive, download it first
      if (source === 'drive') {
        uploadFilePath = await downloadFromDrive(item.id, filename);
        isTempFile = true;
      }

      // b) Upload to Cloudinary → get public URL
      const cloudinaryUrl = await uploadToCloudinary(uploadFilePath, filename);

      // c) Pick caption and comment
      const caption = getUniqueCaption(3);
      const comment = getRandomComment();

      console.log(`[Captions]   💬  Caption: "${caption.substring(0, 60)}..."`);
      console.log(`[Captions]   💬  Comment: "${comment.substring(0, 60)}..."`);

      // d) Create post on Buffer + add first comment
      const { postId, scheduledAt: confirmedAt, commentAdded } = await publishToBuffer({
        videoUrl: cloudinaryUrl,
        caption,
        comment,
        scheduledAt,
      });

      // e) Update state
      markAsScheduled(filename, {
        scheduledAt: confirmedAt,
        bufferId: postId,
        cloudinaryUrl,
        caption,
        comment,
      });

      console.log(`[Done] ✅  "${filename}" scheduled! Buffer ID: ${postId} | Comment: ${commentAdded ? 'added' : 'skipped'}`);
      results.scheduled++;

    } catch (err) {
      console.error(`\n[Error] ❌  Failed to process "${filename}": ${err.message}`);
      markAsError(filename, err.message);
      results.failed++;
    } finally {
      // Cleanup temp files if it was downloaded from Drive
      if (isTempFile && fs.existsSync(uploadFilePath)) {
        try {
          fs.unlinkSync(uploadFilePath);
          console.log(`[Cleanup]  🗑️   Deleted temp file: ${filename}`);
        } catch (e) {
          console.warn(`[Cleanup]  ⚠️   Could not delete temp file: ${e.message}`);
        }
      }
    }
  }

  // 7. Print final report
  printReport(results);
}

// ─────────────────────────────────────────────
//  Entry point
// ─────────────────────────────────────────────
main().catch((err) => {
  console.error('\n💥  Unexpected fatal error:', err);
  process.exit(1);
});
