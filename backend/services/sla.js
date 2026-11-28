const hours = (value, fallback) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
};

export function getSlaDeadlines(createdAt, priority) {
  const responseHours = priority === 'Critical'
    ? hours(process.env.SLA_CRITICAL_RESPONSE_HOURS, 4)
    : priority === 'High'
      ? hours(process.env.SLA_HIGH_RESPONSE_HOURS, 8)
      : hours(process.env.SLA_RESPONSE_HOURS, 24);
  const resolutionHours = priority === 'Critical'
    ? hours(process.env.SLA_CRITICAL_RESOLUTION_HOURS, 24)
    : priority === 'High'
      ? hours(process.env.SLA_HIGH_RESOLUTION_HOURS, 48)
      : hours(process.env.SLA_RESOLUTION_HOURS, 72);
  const start = new Date(createdAt);
  return {
    firstResponseDueAt: new Date(start.getTime() + responseHours * 60 * 60 * 1000),
    resolutionDueAt: new Date(start.getTime() + resolutionHours * 60 * 60 * 1000)
  };
}

export function isOverdue(ticket, now = new Date()) {
  const resolved = ['Resolved', 'Closed'].includes(ticket.status);
  return !resolved && ticket.resolutionDueAt && ticket.resolutionDueAt < now;
}
