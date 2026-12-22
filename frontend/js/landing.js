document.addEventListener('DOMContentLoaded', async () => {
  const setStat = (id, value) => {
    const el = document.getElementById(id);
    if (el) el.textContent = value;
  };

  try {
    const data = await window.USJApi.get('/api/dashboard/public-summary');
    if (data && data.summary) {
      setStat('statAvailableLabs', data.summary.available_labs);
      setStat('statDepartments', data.summary.departments);
      setStat('statEquipmentTypes', data.summary.equipment_types);
      setStat('statEquipmentUnits', data.summary.equipment_units);
    }
  } catch {
    // Keep neutral dashes gracefully if database is temporarily unavailable
    const note = document.getElementById('summaryNote');
    if (note) {
      note.textContent = 'Connect the MySQL database to display live resource counts.';
    }
  }
});
