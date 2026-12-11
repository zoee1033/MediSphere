function parseTimeToMinutes(timeStr) {
  const [h, m] = String(timeStr).split(':').map(Number);
  return h * 60 + m;
}

function formatMinutesToTime(totalMinutes) {
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

/**
 * Parses YYYY-MM-DD + HH:mm into a local Date object for deterministic comparisons.
 */
function combineDateAndTime(dateStr, timeStr) {
  const [year, month, day] = dateStr.split('-').map(Number);
  const [hour, minute] = timeStr.split(':').map(Number);
  return new Date(year, month - 1, day, hour, minute, 0, 0);
}

/**
 * Returns local calendar YYYY-MM-DD for a Date.
 */
function toLocalDateString(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Computes candidate consultation slots from a DoctorSchedule for a YYYY-MM-DD date.
 */
function generateDaySlots(schedule, dateStr, defaultDurationMin = 15) {
  if (!schedule) return [];

  const override = (schedule.dateOverrides || []).find(
    (ov) => ov.date === dateStr
  );

  let windowCfg = null;
  if (override) {
    if (!override.isAvailable) {
      return [];
    }
    windowCfg = {
      startTime: override.startTime || '09:00',
      endTime: override.endTime || '17:00',
      breakStart: null,
      breakEnd: null,
      slotDurationMinutes: override.slotDurationMinutes || defaultDurationMin,
    };
  } else {
    const [year, month, day] = dateStr.split('-').map(Number);
    const dayOfWeek = new Date(year, month - 1, day).getDay();
    const weekly = (schedule.weeklySlots || []).find(
      (item) => item.dayOfWeek === dayOfWeek
    );
    if (!weekly || !weekly.isWorking) {
      return [];
    }
    windowCfg = weekly;
  }

  const startMin = parseTimeToMinutes(windowCfg.startTime);
  const endMin = parseTimeToMinutes(windowCfg.endTime);
  const duration = Number(windowCfg.slotDurationMinutes) || defaultDurationMin;

  if (endMin <= startMin || duration <= 0) return [];

  const hasBreak =
    windowCfg.breakStart &&
    windowCfg.breakEnd &&
    parseTimeToMinutes(windowCfg.breakEnd) >
      parseTimeToMinutes(windowCfg.breakStart);

  const breakStartMin = hasBreak
    ? parseTimeToMinutes(windowCfg.breakStart)
    : null;
  const breakEndMin = hasBreak ? parseTimeToMinutes(windowCfg.breakEnd) : null;

  const slots = [];
  for (let cursor = startMin; cursor + duration <= endMin; cursor += duration) {
    const slotEnd = cursor + duration;
    if (
      hasBreak &&
      cursor < breakEndMin &&
      slotEnd > breakStartMin
    ) {
      continue;
    }

    slots.push({
      startTime: formatMinutesToTime(cursor),
      endTime: formatMinutesToTime(slotEnd),
      durationMinutes: duration,
    });
  }

  return slots;
}

module.exports = {
  parseTimeToMinutes,
  formatMinutesToTime,
  combineDateAndTime,
  toLocalDateString,
  generateDaySlots,
};
