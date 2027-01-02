document.addEventListener('DOMContentLoaded', async () => {
  const setStat = (id, value) => {
    const el = document.getElementById(id);
    if (el) el.textContent = value;
  };

  const defaultSummaryNote = 'Sign in to view detailed schedules, capacities, and availability.';
  const POLL_INTERVAL_MS = 30000;
  let isFetchingSummary = false;

  async function loadPublicSummary() {
    if (isFetchingSummary) return;
    isFetchingSummary = true;
    const note = document.getElementById('summaryNote');
    try {
      const data = await window.USJApi.get('/api/dashboard/public-summary');
      if (data && data.summary) {
        setStat('statAvailableLabs', data.summary.available_labs);
        setStat('statDepartments', data.summary.departments);
        setStat('statEquipmentTypes', data.summary.equipment_types);
        setStat('statEquipmentUnits', data.summary.equipment_units);
        if (note) note.textContent = defaultSummaryNote;
      }
    } catch {
      // Keep neutral dashes gracefully if database is temporarily unavailable
      if (note) {
        note.textContent = 'Connect the MySQL database to display live resource counts.';
      }
    } finally {
      isFetchingSummary = false;
    }
  }

  await loadPublicSummary();

  setInterval(() => {
    if (!document.hidden) {
      loadPublicSummary();
    }
  }, POLL_INTERVAL_MS);

  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) {
      loadPublicSummary();
    }
  });
});
