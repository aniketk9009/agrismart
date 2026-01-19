// === Configuration ===
const SIMULATED = true; // set false to use live API
const API_URL = "api.php?action=dashboard"; // your PHP endpoint (if not simulated)
const POLL_INTERVAL = 5000; // ms

// simple helper
const $ = id => document.getElementById(id);

// Mobile toggle
document.getElementById('mobileToggle').addEventListener('click', () => {
  const m = document.getElementById('mobile-menu');
  m.style.display = (m.style.display === 'none' || !m.style.display) ? 'block' : 'none';
});

// Simulated JSON generator (keeps values realistic)
function getSimulatedData(){
  window.__sim = window.__sim || {
    t: Date.now(),
    sensors: 24,
    savedWater: 1340,
    yieldInc: 12,
    satisfied: 241,
    soil: 65,
    soilDelta: +2,
    temp: 29,
    tempDelta: +1,
    nutrient: 7.8,
    rainChance: 48,
    growth: [60,64,66,68,70,72,75]
  };
  const s = window.__sim;
  // small random walk
  s.t += 60000;
  s.soil = Math.max(18, Math.min(90, s.soil + (Math.random()-0.4)*1.2));
  s.temp = Math.max(8, Math.min(45, s.temp + (Math.random()-0.5)*0.6));
  s.nutrient = Math.max(4.5, Math.min(8.8, +(s.nutrient + (Math.random()-0.5)*0.05).toFixed(2)));
  s.growth.shift();
  s.growth.push(Math.round(60 + Math.random()*40));
  // return data shape
  return {
    kpis: {
      sensors: s.sensors,
      savedWater: s.savedWater,
      yieldInc: s.yieldInc,
      satisfied: s.satisfied,
      soil: Math.round(s.soil),
      soilDelta: (Math.random()>0.5?'+':'') + s.soilDelta + '%',
      temp: Math.round(s.temp),
      tempDelta: (s.tempDelta>0?'+':'') + s.tempDelta + '°C',
      nutrient: s.nutrient,
      rainChance: Math.round(s.rainChance)
    },
    growth: s.growth
  };
}

// Fetch from API (or simulated)
async function fetchData(){
  if (SIMULATED) {
    return getSimulatedData();
  }
  const res = await fetch(API_URL, {cache:'no-store'});
  if (!res.ok) throw new Error('Network error');
  return await res.json();
}

// Update DOM with data
function updateDashboard(data){
  // top stats
  $('sensor-count').textContent = data.kpis.sensors ?? 0;
  $('saved-water').textContent = data.kpis.savedWater ?? 0;
  $('yield-increase').textContent = data.kpis.yieldInc ?? 0;
  $('happy-farmers').textContent = data.kpis.satisfied ?? 0;

  // field tiles
  $('soil-value').textContent = (data.kpis.soil ?? '--') + '%';
  $('soil-delta').textContent = data.kpis.soilDelta ?? '';
  $('soil-bar').style.width = Math.min(100, Math.max(2, data.kpis.soil ?? 0)) + '%';
  $('soil-status').textContent = (data.kpis.soil >= 60 ? 'Optimal' : data.kpis.soil < 30 ? 'Low' : 'Moderate');

  $('temp-value').textContent = (data.kpis.temp ?? '--') + '°C';
  $('temp-delta').textContent = data.kpis.tempDelta ?? '';
  $('temp-bar').style.width = Math.min(100, Math.max(2, (data.kpis.temp ?? 0) * 2)) + '%';
  $('temp-status').textContent = (data.kpis.temp > 35 ? 'High' : data.kpis.temp < 15 ? 'Low' : 'Warning');

  $('nutrient-value').textContent = (data.kpis.nutrient ?? '--');
  $('nutrient-bar').style.width = Math.min(100, Math.max(2, (data.kpis.nutrient ?? 0) * 12)) + '%';
  $('nutrient-status').textContent = (data.kpis.nutrient >= 7 ? 'Good' : data.kpis.nutrient >= 5.5 ? 'Fair' : 'Poor');

  // update growth chart
  if (window.growthChart) {
    const labels = data.growth.map((_,i) => `D${i- data.growth.length + 1 + data.growth.length}`);
    window.growthChart.data.labels = labels;
    window.growthChart.data.datasets[0].data = data.growth;
    window.growthChart.update();
  }
}

// Setup growth Chart.js
function initCharts(){
  const ctx = document.getElementById('growthChart').getContext('2d');
  window.growthChart = new Chart(ctx, {
    type: 'line',
    data: {
      labels: ['-6','-5','-4','-3','-2','-1','0'],
      datasets: [{
        label: '% Growth',
        data: [60,64,66,68,70,72,75],
        borderColor: '#4F6F52',
        backgroundColor: 'rgba(79,111,82,0.12)',
        fill: true,
        tension: 0.35,
        pointRadius: 3
      }]
    },
    options: {
      responsive: true,
      scales: {
        y: { beginAtZero: true, max: 120, title: { display: true, text: '%' } }
      }
    }
  });
}

// small behavior: crop buttons
document.querySelectorAll('[data-crop]').forEach(btn=>{
  btn.addEventListener('click', (e)=> {
    document.querySelectorAll('[data-crop]').forEach(b=>b.removeAttribute('data-crop-btn-active'));
    e.currentTarget.setAttribute('data-crop-btn-active','true');
    // (in real app we'd reload data for that crop)
  });
});

// fallback for our simplified buttons inside the growth header
document.querySelectorAll('[data-crop]').forEach(()=>{}); // noop if none

// initialize
initCharts();
async function loop(){
  try{
    const d = await fetchData();
    updateDashboard(d);
    // console.log('updated', d);
  }catch(err){
    console.error('Dashboard update error', err);
  }
}
loop();
setInterval(loop, POLL_INTERVAL);

// small enhancement: allow switching field (just simulated)
document.getElementById('fieldSelect').addEventListener('change', (e)=>{
  // in real app you'd pass field id to API. Here we just trigger immediate refresh
  loop();
});
