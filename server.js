#!/usr/bin/env node
const http = require('http');
const fs = require('fs');
const fsp = require('fs/promises');
const path = require('path');
const { URL } = require('url');
const crypto = require('crypto');

const PORT = process.env.PORT || 4173;
const ROOT = __dirname;
const DATA_DIR = path.join(ROOT, 'data');
const STORE_FILE = path.join(DATA_DIR, 'analyses.json');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
};

const sectorProfiles = [
  {
    key: 'fintech',
    label: 'Fintech / Regtech',
    tamBillion: [18, 35, 72],
    acvRange: [12000, 80000],
    grossMarginRange: [0.72, 0.88],
    salesCycleDays: [45, 180],
    defaultPrice: { model: 'seat + platform fee', low: 79, high: 399 },
  },
  {
    key: 'healthcare',
    label: 'Healthcare / Health IT',
    tamBillion: [25, 52, 98],
    acvRange: [20000, 110000],
    grossMarginRange: [0.68, 0.84],
    salesCycleDays: [90, 270],
    defaultPrice: { model: 'per provider + annual base', low: 59, high: 299 },
  },
  {
    key: 'marketplace',
    label: 'Marketplace',
    tamBillion: [8, 28, 90],
    acvRange: [1000, 24000],
    grossMarginRange: [0.42, 0.7],
    salesCycleDays: [14, 75],
    defaultPrice: { model: 'take rate', low: 6, high: 18, unit: '%' },
  },
  {
    key: 'ai',
    label: 'AI SaaS',
    tamBillion: [20, 60, 140],
    acvRange: [5000, 55000],
    grossMarginRange: [0.58, 0.82],
    salesCycleDays: [20, 140],
    defaultPrice: { model: 'usage + seat', low: 49, high: 249 },
  },
  {
    key: 'default',
    label: 'Vertical SaaS',
    tamBillion: [6, 22, 58],
    acvRange: [4000, 42000],
    grossMarginRange: [0.64, 0.86],
    salesCycleDays: [30, 120],
    defaultPrice: { model: 'tiered subscription', low: 39, high: 199 },
  },
];

const signalLibrary = {
  competition: ['ai', 'assistant', 'copilot', 'crm', 'workflow', 'analytics', 'automation', 'platform'],
  moat: ['proprietary', 'exclusive', 'distribution', 'embedded', 'patent', 'network effects', 'compliance moat'],
  complexity: ['compliance', 'regulated', 'banking', 'healthcare', 'integration', 'enterprise', 'security'],
  efficiency: ['self-serve', 'api-first', 'automated onboarding', 'product-led', 'viral'],
};

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function hits(text, words) {
  return words.reduce((acc, word) => (text.includes(word) ? acc + 1 : acc), 0);
}

function extractSegment(text) {
  const pattern = /(for|to)\s+([a-z0-9\-\s]{3,90}?)(\.|,|\n|$)/i;
  const match = text.match(pattern);
  return match ? match[2].trim() : 'Unclear ICP';
}

function detectSector(text) {
  const lowered = text.toLowerCase();
  return sectorProfiles.find((profile) => profile.key !== 'default' && lowered.includes(profile.key)) || sectorProfiles.at(-1);
}

function deriveMarketSizing(profile, strategyText) {
  const lengthFactor = clamp(strategyText.length / 320, 0.8, 1.25);
  const [tamLow, tamMid, tamHigh] = profile.tamBillion;
  const sam = +(tamMid * 0.18 * lengthFactor).toFixed(1);
  const som = +(sam * 0.08).toFixed(2);

  const yearlyGrowth = clamp(0.14 + (tamHigh - tamLow) / 400, 0.1, 0.32);
  const fiveYearProjection = [];
  let base = sam;
  for (let i = 0; i < 5; i += 1) {
    base *= 1 + yearlyGrowth;
    fiveYearProjection.push({ year: i + 1, samBillion: +base.toFixed(2) });
  }

  return {
    tamBillion: tamMid,
    samBillion: sam,
    somBillion: som,
    yearlyGrowthRate: +(yearlyGrowth * 100).toFixed(1),
    fiveYearProjection,
  };
}

function derivePricing(profile, strategyText, densityScore, uniquenessScore) {
  const enterpriseSignal = /enterprise|bank|hospital|b2b/i.test(strategyText);
  const pricePressure = densityScore > 70 ? 0.9 : 1.08;
  const differentiationLift = uniquenessScore > 60 ? 1.15 : 0.95;
  const multiplier = pricePressure * differentiationLift;

  const baseLow = profile.defaultPrice.low || 49;
  const baseHigh = profile.defaultPrice.high || 199;

  const entry = Math.round(baseLow * multiplier);
  const growth = Math.round(((baseLow + baseHigh) / 2) * multiplier);
  const scale = Math.round(baseHigh * multiplier * (enterpriseSignal ? 1.35 : 1));

  return {
    model: profile.defaultPrice.model,
    recommendedPlans: [
      { name: 'Starter', price: entry, unit: profile.defaultPrice.unit || '$/mo' },
      { name: 'Growth', price: growth, unit: profile.defaultPrice.unit || '$/mo' },
      { name: enterpriseSignal ? 'Enterprise' : 'Scale', price: scale, unit: profile.defaultPrice.unit || '$/mo' },
    ],
    pricingRationale: enterpriseSignal
      ? 'Enterprise buying behavior supports higher ACV when ROI and compliance are clear.'
      : 'Mid-market skew suggests clear packaging with value metric alignment.',
  };
}

function deriveUnitEconomics(profile, densityScore, executionRisk, strategyText) {
  const efficiencyHits = hits(strategyText.toLowerCase(), signalLibrary.efficiency);
  const cac = clamp(420 + densityScore * 11 - efficiencyHits * 55, 220, 2800);
  const grossMargin = clamp((profile.grossMarginRange[0] + profile.grossMarginRange[1]) / 2 - executionRisk / 280, 0.45, 0.9);
  const monthlyChurn = clamp(0.025 + densityScore / 2200 + executionRisk / 2500 - efficiencyHits / 500, 0.02, 0.11);
  const arpa = clamp(85 + densityScore * 2 + efficiencyHits * 12, 70, 900);
  const ltv = Math.round((arpa * grossMargin) / monthlyChurn);
  const ltvCac = +(ltv / cac).toFixed(2);
  const paybackMonths = +(cac / (arpa * grossMargin)).toFixed(1);

  return {
    cac: Math.round(cac),
    arpa: Math.round(arpa),
    grossMarginPercent: +(grossMargin * 100).toFixed(1),
    monthlyChurnPercent: +(monthlyChurn * 100).toFixed(2),
    ltv,
    ltvCac,
    paybackMonths,
    benchmark: {
      ltvCacGood: '>= 3.0',
      paybackGood: '<= 18 months (B2B), <= 6 months (PLG)',
    },
  };
}

function deriveFeatureRoadmap(strategyText, executionRisk) {
  const roadmap = [
    {
      phase: 'Now (0-3 months)',
      goals: [
        'Define beachhead ICP + single killer workflow.',
        'Ship MVP with measurable activation event.',
        'Close 3-5 design partners with weekly feedback loops.',
      ],
    },
    {
      phase: 'Next (3-9 months)',
      goals: [
        'Harden onboarding and conversion funnel by cohort.',
        'Introduce pricing tiers tied to value metric.',
        'Instrument retention, expansion, and gross margin dashboards.',
      ],
    },
    {
      phase: 'Later (9-18 months)',
      goals: [
        'Expand to adjacent segment with proven playbook.',
        'Build moat features: data network effects / integrations / compliance.',
        'Systematize outbound + partnerships for repeatable pipeline.',
      ],
    },
  ];

  if (executionRisk > 70) {
    roadmap[0].goals.unshift('De-risk execution by reducing scope to one deployment environment.');
  }

  if (/marketplace|consumer|social/i.test(strategyText)) {
    roadmap[1].goals.push('Add trust/safety and liquidity instrumentation before growth spend.');
  }

  return roadmap;
}

function deriveVcLens({ densityScore, uniquenessScore, executionRisk, unitEconomics, marketSizing, sectorLabel }) {
  const investability = clamp(60 + (uniquenessScore - densityScore) * 0.5 - (executionRisk - 50) * 0.45, 5, 95);
  const verdict =
    investability >= 70
      ? 'High-upside if the team can execute quickly and capture early distribution.'
      : investability >= 45
      ? 'Potentially fundable with stronger evidence of repeatable GTM and retention.'
      : 'Currently high risk; needs sharper wedge and cleaner economics before venture scale.';

  return {
    investabilityScore: Math.round(investability),
    memo: [
      `Sector focus: ${sectorLabel}.`,
      `TAM/SAM profile suggests ${marketSizing.samBillion >= 4 ? 'sufficient' : 'limited'} venture-scale headroom.`,
      `Current LTV/CAC (${unitEconomics.ltvCac}) and payback (${unitEconomics.paybackMonths} months) ${unitEconomics.ltvCac >= 3 ? 'support' : 'do not yet support'} aggressive scaling.`,
      verdict,
    ],
  };
}

function generateAnalysis({ strategyText, startupName = 'Unnamed Venture' }) {
  const lowered = strategyText.toLowerCase();
  const sector = detectSector(strategyText);

  const competitionHits = hits(lowered, signalLibrary.competition);
  const moatHits = hits(lowered, signalLibrary.moat);
  const complexityHits = hits(lowered, signalLibrary.complexity);

  const densityScore = clamp(42 + competitionHits * 8 - moatHits * 4, 8, 96);
  const uniquenessScore = clamp(28 + moatHits * 12 - competitionHits * 2, 5, 95);
  const executionRisk = clamp(30 + complexityHits * 9 + competitionHits * 2 - moatHits * 3, 10, 98);
  const confidence = clamp(45 + Math.min(strategyText.length / 30, 35), 45, 95);

  const marketSizing = deriveMarketSizing(sector, strategyText);
  const pricing = derivePricing(sector, strategyText, densityScore, uniquenessScore);
  const unitEconomics = deriveUnitEconomics(sector, densityScore, executionRisk, strategyText);
  const featureRoadmap = deriveFeatureRoadmap(strategyText, executionRisk);
  const vcLens = deriveVcLens({
    densityScore,
    uniquenessScore,
    executionRisk,
    unitEconomics,
    marketSizing,
    sectorLabel: sector.label,
  });

  const alternatives = [
    'Incumbent platforms bundling adjacent capabilities with stronger distribution.',
    'Fast-moving startups shipping narrower AI wrappers with aggressive pricing.',
  ];

  const blockers = [];
  if (complexityHits > 0) blockers.push('Regulatory, security, or procurement risk may slow time-to-revenue.');
  if (densityScore > 65) blockers.push('Category crowding may increase CAC unless positioning is very narrow.');
  if (unitEconomics.ltvCac < 2.5) blockers.push('Unit economics are below venture-quality threshold; reduce CAC or raise ARPA.');
  if (blockers.length === 0) blockers.push('Primary blocker appears manageable; maintain focus on retention proof points.');

  const recommendations = [
    'Run 12 founder-led interviews focused on quantifying ROI and urgency.',
    'Prioritize one measurable north-star metric tied to revenue expansion.',
    'Establish monthly operating review for CAC, payback, retention, and gross margin.',
  ];

  if (uniquenessScore < 50) recommendations.unshift('Strengthen moat with proprietary data and embedded distribution channels.');

  const outlook =
    densityScore >= 70
      ? 'Highly competitive market: win through sharp ICP focus and GTM precision.'
      : densityScore >= 45
      ? 'Competitive but winnable if execution speed and differentiation hold.'
      : 'Relatively open market: move fast to convert insight into paying customers.';

  return {
    id: crypto.randomUUID(),
    startupName,
    createdAt: new Date().toISOString(),
    segment: extractSegment(strategyText),
    sector: sector.label,
    scores: {
      densityScore,
      uniquenessScore,
      executionRisk,
      confidence: +confidence.toFixed(1),
      investability: vcLens.investabilityScore,
    },
    outlook,
    alternatives,
    blockers,
    recommendations,
    marketSizing,
    pricing,
    unitEconomics,
    vcLens,
    featureRoadmap,
    rawStrategy: strategyText,
  };
}

async function ensureStore() {
  await fsp.mkdir(DATA_DIR, { recursive: true });
  try {
    await fsp.access(STORE_FILE);
  } catch {
    await fsp.writeFile(STORE_FILE, JSON.stringify({ analyses: [] }, null, 2));
  }
}

async function readStore() {
  const raw = await fsp.readFile(STORE_FILE, 'utf8');
  return JSON.parse(raw);
}

async function writeStore(store) {
  await fsp.writeFile(STORE_FILE, JSON.stringify(store, null, 2));
}

function safeJson(res, statusCode, payload) {
  res.writeHead(statusCode, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(payload));
}

function notFound(res) {
  safeJson(res, 404, { error: 'Not found' });
}

function parseBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', (chunk) => {
      body += chunk;
      if (body.length > 2_000_000) reject(new Error('Body too large'));
    });
    req.on('end', () => {
      if (!body) return resolve({});
      try {
        resolve(JSON.parse(body));
      } catch {
        reject(new Error('Invalid JSON'));
      }
    });
    req.on('error', reject);
  });
}

async function routeApi(req, res, url) {
  if (req.method === 'POST' && url.pathname === '/api/analyze') {
    try {
      const body = await parseBody(req);
      const strategyText = String(body.strategyText || '').trim();
      const startupName = String(body.startupName || '').trim();

      if (strategyText.length < 40) {
        safeJson(res, 400, { error: 'Please provide at least 40 characters of strategy context.' });
        return;
      }

      const analysis = generateAnalysis({ strategyText, startupName });
      const store = await readStore();
      store.analyses.unshift(analysis);
      store.analyses = store.analyses.slice(0, 150);
      await writeStore(store);
      safeJson(res, 200, { analysis });
    } catch (error) {
      safeJson(res, 400, { error: error.message });
    }
    return;
  }

  if (req.method === 'GET' && url.pathname === '/api/analyses') {
    const store = await readStore();
    safeJson(res, 200, { analyses: store.analyses });
    return;
  }

  if (req.method === 'GET' && url.pathname.startsWith('/api/analyses/')) {
    const id = url.pathname.split('/').at(-1);
    const store = await readStore();
    const analysis = store.analyses.find((item) => item.id === id);
    if (!analysis) return notFound(res);
    safeJson(res, 200, { analysis });
    return;
  }

  notFound(res);
}

function serveStatic(res, url) {
  const filePath = url.pathname === '/' ? '/index.html' : url.pathname;
  const absolutePath = path.join(ROOT, filePath);

  if (!absolutePath.startsWith(ROOT)) return notFound(res);

  fs.readFile(absolutePath, (error, file) => {
    if (error) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('404 Not Found');
      return;
    }

    const ext = path.extname(absolutePath);
    res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
    res.end(file);
  });
}

async function start() {
  await ensureStore();

  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, `http://${req.headers.host}`);

    if (url.pathname.startsWith('/api/')) {
      await routeApi(req, res, url);
      return;
    }

    serveStatic(res, url);
  });

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Venture Thesis Command Center running on http://localhost:${PORT}`);
  });
}

start();
