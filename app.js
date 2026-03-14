const startupNameInput = document.getElementById('startupName');
const strategyInput = document.getElementById('strategyInput');
const micToggle = document.getElementById('micToggle');
const analyzeBtn = document.getElementById('analyzeBtn');
const clearBtn = document.getElementById('clearBtn');
const exportBtn = document.getElementById('exportBtn');

const connectionState = document.getElementById('connectionState');
const micState = document.getElementById('micState');

const densityScore = document.getElementById('densityScore');
const uniquenessScore = document.getElementById('uniquenessScore');
const executionRisk = document.getElementById('executionRisk');
const investabilityScore = document.getElementById('investabilityScore');
const confidenceScore = document.getElementById('confidenceScore');

const outlookText = document.getElementById('outlookText');
const sectorSegment = document.getElementById('sectorSegment');
const vcMemoList = document.getElementById('vcMemoList');
const alternativesList = document.getElementById('alternativesList');
const blockersList = document.getElementById('blockersList');
const recommendationsList = document.getElementById('recommendationsList');

const pricingList = document.getElementById('pricingList');
const pricingRationale = document.getElementById('pricingRationale');
const economicsList = document.getElementById('economicsList');
const roadmapContainer = document.getElementById('roadmapContainer');

const historyList = document.getElementById('historyList');
const historyItemTemplate = document.getElementById('historyItemTemplate');

const marketBarChart = document.getElementById('marketBarChart');
const samProjectionChart = document.getElementById('samProjectionChart');

let currentAnalysis = null;
let isListening = false;
const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
let recognition = null;

function setMetric(node, value) {
  node.textContent = typeof value === 'number' ? `${value}/100` : value;
}

function renderList(node, values) {
  node.innerHTML = '';
  values.forEach((value) => {
    const li = document.createElement('li');
    li.textContent = value;
    node.appendChild(li);
  });
}

function drawBarChart(canvas, labels, values) {
  const ctx = canvas.getContext('2d');
  const width = canvas.width;
  const height = canvas.height;

  ctx.clearRect(0, 0, width, height);
  const max = Math.max(...values, 1);
  const barWidth = 80;
  const gap = 50;
  const startX = 55;

  ctx.strokeStyle = 'rgba(151, 183, 255, 0.35)';
  ctx.strokeRect(35, 20, width - 60, height - 50);

  values.forEach((value, index) => {
    const x = startX + index * (barWidth + gap);
    const barHeight = ((height - 90) * value) / max;
    const y = height - 30 - barHeight;

    const gradient = ctx.createLinearGradient(x, y, x, height - 30);
    gradient.addColorStop(0, '#58e0b8');
    gradient.addColorStop(1, '#619fff');
    ctx.fillStyle = gradient;
    ctx.fillRect(x, y, barWidth, barHeight);

    ctx.fillStyle = '#dce9ff';
    ctx.font = '12px Inter';
    ctx.fillText(labels[index], x + 18, height - 10);
    ctx.fillText(value.toString(), x + 22, y - 8);
  });
}

function drawLineChart(canvas, points) {
  const ctx = canvas.getContext('2d');
  const width = canvas.width;
  const height = canvas.height;
  const pad = 45;

  ctx.clearRect(0, 0, width, height);
  ctx.strokeStyle = 'rgba(151, 183, 255, 0.35)';
  ctx.strokeRect(pad, 20, width - pad * 1.5, height - 50);

  const max = Math.max(...points.map((p) => p.samBillion), 1);
  const stepX = (width - pad * 1.6) / Math.max(points.length - 1, 1);

  ctx.beginPath();
  points.forEach((point, index) => {
    const x = pad + index * stepX;
    const y = height - 30 - ((height - 80) * point.samBillion) / max;
    if (index === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.strokeStyle = '#67a6ff';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  points.forEach((point, index) => {
    const x = pad + index * stepX;
    const y = height - 30 - ((height - 80) * point.samBillion) / max;
    ctx.fillStyle = '#58e0b8';
    ctx.beginPath();
    ctx.arc(x, y, 4, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#dce9ff';
    ctx.font = '11px Inter';
    ctx.fillText(`Y${point.year}`, x - 9, height - 10);
    ctx.fillText(point.samBillion.toString(), x - 10, y - 9);
  });
}

function renderRoadmap(roadmap) {
  roadmapContainer.innerHTML = '';
  roadmap.forEach((phase) => {
    const section = document.createElement('section');
    section.className = 'roadmap-phase';

    const title = document.createElement('h3');
    title.textContent = phase.phase;
    section.appendChild(title);

    const ul = document.createElement('ul');
    phase.goals.forEach((goal) => {
      const li = document.createElement('li');
      li.textContent = goal;
      ul.appendChild(li);
    });

    section.appendChild(ul);
    roadmapContainer.appendChild(section);
  });
}

function renderAnalysis(analysis) {
  currentAnalysis = analysis;

  setMetric(densityScore, analysis.scores.densityScore);
  setMetric(uniquenessScore, analysis.scores.uniquenessScore);
  setMetric(executionRisk, analysis.scores.executionRisk);
  setMetric(investabilityScore, analysis.scores.investability);
  setMetric(confidenceScore, analysis.scores.confidence);

  outlookText.textContent = analysis.outlook;
  sectorSegment.textContent = `${analysis.sector} • ${analysis.segment}`;

  renderList(vcMemoList, analysis.vcLens.memo);
  renderList(alternativesList, analysis.alternatives);
  renderList(blockersList, analysis.blockers);
  renderList(recommendationsList, analysis.recommendations);

  pricingList.innerHTML = '';
  analysis.pricing.recommendedPlans.forEach((plan) => {
    const li = document.createElement('li');
    li.textContent = `${plan.name}: ${plan.unit === '%' ? `${plan.price}%` : `$${plan.price} ${plan.unit}`}`;
    pricingList.appendChild(li);
  });
  pricingRationale.textContent = analysis.pricing.pricingRationale;

  renderList(economicsList, [
    `CAC: $${analysis.unitEconomics.cac}`,
    `ARPA: $${analysis.unitEconomics.arpa}`,
    `Gross Margin: ${analysis.unitEconomics.grossMarginPercent}%`,
    `Monthly Churn: ${analysis.unitEconomics.monthlyChurnPercent}%`,
    `LTV: $${analysis.unitEconomics.ltv}`,
    `LTV/CAC: ${analysis.unitEconomics.ltvCac}`,
    `Payback: ${analysis.unitEconomics.paybackMonths} months`,
  ]);

  renderRoadmap(analysis.featureRoadmap);

  drawBarChart(marketBarChart, ['TAM', 'SAM', 'SOM'], [
    analysis.marketSizing.tamBillion,
    analysis.marketSizing.samBillion,
    analysis.marketSizing.somBillion,
  ]);
  drawLineChart(samProjectionChart, analysis.marketSizing.fiveYearProjection);
}

function resetDashboard() {
  currentAnalysis = null;
  [densityScore, uniquenessScore, executionRisk, investabilityScore, confidenceScore].forEach((node) => setMetric(node, '--'));
  outlookText.textContent = 'Run analysis to generate outlook.';
  sectorSegment.textContent = '--';
  [vcMemoList, alternativesList, blockersList, recommendationsList, pricingList, economicsList].forEach((node) => {
    node.innerHTML = '';
  });
  pricingRationale.textContent = '';
  roadmapContainer.innerHTML = '';
  drawBarChart(marketBarChart, ['TAM', 'SAM', 'SOM'], [0, 0, 0]);
  drawLineChart(samProjectionChart, [
    { year: 1, samBillion: 0 },
    { year: 2, samBillion: 0 },
    { year: 3, samBillion: 0 },
  ]);
}

async function loadHistory() {
  const response = await fetch('/api/analyses');
  const payload = await response.json();

  historyList.innerHTML = '';
  payload.analyses.forEach((analysis) => {
    const fragment = historyItemTemplate.content.cloneNode(true);
    fragment.querySelector('.history-name').textContent = analysis.startupName || 'Unnamed Venture';
    fragment.querySelector('.history-meta').textContent = `${analysis.sector} • ${new Date(analysis.createdAt).toLocaleString()}`;

    fragment.querySelector('button').addEventListener('click', () => {
      renderAnalysis(analysis);
    });

    historyList.appendChild(fragment);
  });
}

async function checkConnection() {
  try {
    const response = await fetch('/api/analyses');
    if (!response.ok) throw new Error('offline');
    connectionState.textContent = 'API: Online';
    await loadHistory();
  } catch {
    connectionState.textContent = 'API: Offline';
  }
}

async function runAnalysis() {
  const startupName = startupNameInput.value.trim();
  const strategyText = strategyInput.value.trim();

  if (strategyText.length < 40) {
    alert('Please enter more detail (at least 40 characters).');
    return;
  }

  analyzeBtn.disabled = true;
  analyzeBtn.textContent = 'Analyzing...';

  try {
    const response = await fetch('/api/analyze', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ startupName, strategyText }),
    });

    const payload = await response.json();
    if (!response.ok) throw new Error(payload.error || 'Analysis failed');

    renderAnalysis(payload.analysis);
    await loadHistory();
  } catch (error) {
    alert(error.message);
  } finally {
    analyzeBtn.disabled = false;
    analyzeBtn.textContent = 'Run VC Analysis';
  }
}

function setupSpeech() {
  if (!SpeechRecognition) {
    micToggle.disabled = true;
    micState.textContent = 'Mic: Unsupported';
    return;
  }

  recognition = new SpeechRecognition();
  recognition.lang = 'en-US';
  recognition.continuous = true;
  recognition.interimResults = true;

  recognition.onresult = (event) => {
    let transcript = '';
    for (let i = event.resultIndex; i < event.results.length; i += 1) {
      transcript += event.results[i][0].transcript;
    }
    strategyInput.value = `${strategyInput.value} ${transcript}`.trim();
  };

  recognition.onend = () => {
    if (isListening) recognition.start();
  };

  micToggle.addEventListener('click', () => {
    isListening = !isListening;

    if (isListening) {
      recognition.start();
      micToggle.textContent = '⏹ Stop Dictation';
      micState.textContent = 'Mic: Listening';
    } else {
      recognition.stop();
      micToggle.textContent = '🎙 Start Dictation';
      micState.textContent = 'Mic: Idle';
    }
  });
}

clearBtn.addEventListener('click', () => {
  startupNameInput.value = '';
  strategyInput.value = '';
  resetDashboard();
});

analyzeBtn.addEventListener('click', runAnalysis);

exportBtn.addEventListener('click', () => {
  if (!currentAnalysis) {
    alert('Run analysis before exporting.');
    return;
  }

  const blob = new Blob([JSON.stringify(currentAnalysis, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `vc-lens-analysis-${new Date().toISOString().replace(/[:.]/g, '-')}.json`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
});

setupSpeech();
resetDashboard();
checkConnection();
