// The line under the say-hi paragraph that says what time it is in Seattle,
// read again every 30 seconds while it is on screen.

/** Which part of the day an hour (0 to 24) falls in. */
export function partOfDay(hours) {
  if (hours < 5 || hours >= 21) return "night";
  if (hours < 12) return "morning";
  if (hours < 17) return "afternoon";
  return "evening";
}

/** A time zone's offset from UTC at `date`, in hours. */
export function zoneOffset(zone, date) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      timeZone: zone,
      hourCycle: "h23",
      year: "numeric",
      month: "numeric",
      day: "numeric",
      hour: "numeric",
      minute: "numeric",
    })
      .formatToParts(date)
      .map((p) => [p.type, p.value]),
  );
  const asUtc = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute);
  return Math.round((asUtc - date.getTime()) / 60000 / 15) / 4;
}

export function initLocalTime(say) {
  const line = document.querySelector("[data-local-time]");
  if (!line) return;
  const zone = line.dataset.localTime;
  let timer = 0;
  const update = () => {
    const date = new Date();
    const hours = (date.getUTCHours() + date.getUTCMinutes() / 60 + zoneOffset(zone, date) + 24) % 24;
    const time = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit", timeZone: zone }).format(date);
    line.textContent = say(time, partOfDay(hours));
    line.hidden = false;
  };
  update();
  new IntersectionObserver(([entry]) => {
    clearInterval(timer);
    if (!entry.isIntersecting) return;
    update();
    timer = setInterval(update, 30000);
  }).observe(line);
}
