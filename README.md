# VC Lens Thesis Lab

A full-stack startup thesis validation app that evaluates ideas from a **business + VC lens**, not just a product lens.

## Core features

1. **Real-time founder input**
   - Type strategy or dictate via browser voice input.
   - Capture startup name + thesis in one workflow.

2. **VC snapshot scoring**
   - Market density
   - Uniqueness
   - Execution risk
   - Investability
   - Confidence

3. **Market sizing analytics**
   - TAM / SAM / SOM estimates
   - 5-year SAM projection chart
   - Sector detection and segment extraction

4. **Pricing strategy output**
   - Recommended packaging model
   - Starter / Growth / Enterprise-style plan suggestions
   - Pricing rationale based on competition and differentiation

5. **Unit economics modeling**
   - CAC, ARPA, gross margin, churn
   - LTV, LTV/CAC, payback period
   - Benchmark checks for venture readiness

6. **VC memo + strategy diagnostics**
   - Investor-style memo bullets
   - Likely alternatives and market blockers
   - Tactical recommendations to improve fundability

7. **Feature roadmap generation**
   - Now / Next / Later milestones
   - Scope and risk-aware sequencing

8. **Persistence + iteration loop**
   - Save latest analyses locally
   - Replay historical runs
   - Export current analysis to JSON

## Run locally

```bash
node server.js
```

Open: <http://localhost:4173>

## API

- `POST /api/analyze`
- `GET /api/analyses`
- `GET /api/analyses/:id`

## Data store

- Local persistence file: `data/analyses.json`
