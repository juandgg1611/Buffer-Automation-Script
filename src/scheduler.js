const { config } = require('./config');

// ─────────────────────────────────────────────
//  SCHEDULER — computes exact UTC timestamps
//  for each video based on:
//    - 3 daily time slots (configured in .env)
//    - N videos per slot
//    - Already-scheduled slots in state
// ─────────────────────────────────────────────

/**
 * Parses a "HH:MM" string into { hours, minutes }.
 * @param {string} timeStr  e.g. "10:00"
 */
function parseTime(timeStr) {
  const [h, m] = timeStr.split(':').map(Number);
  return { hours: h, minutes: m };
}

/**
 * Given a Date and a { hours, minutes } object,
 * returns a new Date set to that HH:MM on the same calendar day (local time).
 * @param {Date} baseDate
 * @param {{ hours: number, minutes: number }} time
 * @returns {Date}
 */
function setTimeOnDate(baseDate, time) {
  const d = new Date(baseDate);
  d.setHours(time.hours, time.minutes, 0, 0);
  return d;
}

/**
 * Builds the ordered list of upcoming slot DateTimes starting from `fromDate`.
 * Cycles through the configured time slots across future days.
 *
 * @param {Date} fromDate    - Starting reference point (usually now)
 * @param {number} count     - How many slots to generate
 * @returns {Date[]}         - Array of Date objects in ascending order
 */
function generateSlots(fromDate, count) {
  const slots = [];
  const slotTimes = config.schedule.times.map(parseTime);
  const now = new Date(fromDate);

  let dayOffset = 0;

  while (slots.length < count) {
    const dayBase = new Date(now);
    dayBase.setDate(now.getDate() + dayOffset);

    for (const slotTime of slotTimes) {
      const slotDate = setTimeOnDate(dayBase, slotTime);

      // Only include future slots (at least 5 min from now to give Buffer time)
      if (slotDate.getTime() > now.getTime() + 5 * 60 * 1000) {
        slots.push(slotDate);
        if (slots.length >= count) break;
      }
    }

    dayOffset++;
  }

  return slots;
}

/**
 * Normalizes a staggered scheduled Date back to its original base slot key.
 * E.g. "13:05" gets grouped back to "13:00".
 */
function getBaseSlotKey(dateStr) {
  const d = new Date(dateStr);
  const hour = d.getHours();
  const minute = d.getMinutes();
  
  const slotTimes = config.schedule.times.map(parseTime);
  let bestSlot = null;
  
  for (const st of slotTimes) {
    const diff = (hour - st.hours) * 60 + (minute - st.minutes);
    // If the time is within the staggering window of this base slot
    if (diff >= 0 && diff <= config.schedule.videosPerSlot + 2) {
      bestSlot = st;
      break;
    }
  }
  
  if (bestSlot) {
    d.setHours(bestSlot.hours, bestSlot.minutes, 0, 0);
  } else {
    // Fallback just in case
    d.setMinutes(0, 0, 0);
  }
  
  return d.toISOString();
}

/**
 * Assigns an exact scheduled Date to each video in `filenames`.
 * Accounts for already-used slots by counting how many videos are
 * already queued for each slot.
 *
 * Strategy:
 *   - Each slot holds `videosPerSlot` videos.
 *   - Videos within the same slot all share the same hour but we
 *     stagger them by 1 minute each so Buffer doesn't post them
 *     simultaneously (some platforms throttle same-second posts).
 *
 * @param {string[]} filenames            - New videos to schedule (basenames)
 * @param {Object}   currentState         - Current state object from state.js
 * @returns {{ filename: string, scheduledAt: Date }[]}
 */
function assignSchedule(filenames, currentState) {
  if (filenames.length === 0) return [];

  const videosPerSlot = config.schedule.videosPerSlot;

  // Count how many videos already occupy each slot timestamp (ISO string key)
  const slotUsage = {}; 
  for (const entry of Object.values(currentState.videos || {})) {
    if (entry.status === 'scheduled' && entry.scheduledAt) {
      const key = getBaseSlotKey(entry.scheduledAt);
      slotUsage[key] = (slotUsage[key] || 0) + 1;
    }
  }

  // Generate enough raw slots to cover all new videos
  const rawSlotsNeeded = Math.ceil(filenames.length / videosPerSlot) + 2; // +2 buffer
  const rawSlots = generateSlots(new Date(), rawSlotsNeeded * 3); // generate plenty

  // Build a queue of (slotDate, available capacity) pairs
  const slotQueue = [];
  for (const slotDate of rawSlots) {
    const slotKey = new Date(slotDate.getTime()).toISOString();
    const used = slotUsage[slotKey] || 0;
    const available = videosPerSlot - used;
    if (available > 0) {
      slotQueue.push({ slotDate, available, used });
    }
    if (slotQueue.length >= rawSlotsNeeded * 2) break;
  }

  // Assign each filename to a slot, staggering by 1 minute within the slot
  const assignments = [];
  let slotIndex = 0;
  let positionInSlot = 0;

  for (const filename of filenames) {
    // Advance to next slot if current one is full
    while (
      slotIndex < slotQueue.length &&
      positionInSlot >= slotQueue[slotIndex].available
    ) {
      slotIndex++;
      positionInSlot = 0;
    }

    if (slotIndex >= slotQueue.length) {
      console.error(`[Scheduler] ⚠️   Ran out of available slots for "${filename}". Skipping.`);
      continue;
    }

    const { slotDate, used } = slotQueue[slotIndex];

    // Stagger: base_time + (used + positionInSlot) minutes
    const scheduledAt = new Date(slotDate);
    scheduledAt.setMinutes(scheduledAt.getMinutes() + used + positionInSlot);

    assignments.push({ filename, scheduledAt });
    positionInSlot++;
  }

  return assignments;
}

/**
 * Formats a Date for human-readable logging.
 * @param {Date} date
 * @returns {string} e.g. "Mon Aug 04 2026 — 10:03 local"
 */
function formatScheduleTime(date) {
  return date.toLocaleString('es-CO', {
    weekday: 'short',
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

module.exports = { assignSchedule, generateSlots, formatScheduleTime };
