# GridSight — Smart Grid Prediction

GridSight is a responsive energy-demand dashboard with a local-first data workspace, hourly baseline estimates, and an interactive conceptual 3D grid. Demo observations are provided by default and are labelled **Demo data**. This educational interface is not for operating a real power grid.

## Frontend

The React 19 + TypeScript frontend uses Vite, Tailwind CSS, React Router, Chart.js, PapaParse, and Three.js with React Three Fiber and Drei. It uses a professional light theme.

### Run locally

From the repository root in PowerShell:

```powershell
npm.cmd --prefix frontend install
npm.cmd --prefix frontend run dev
```

Open `http://127.0.0.1:5173/`. To verify the frontend:

```powershell
npm.cmd --prefix frontend run typecheck
npm.cmd --prefix frontend run build
```

### Pages

- **Home** — GridSight overview and interactive 3D scene.
- **Dashboard** — KPIs and actual load, hourly estimate, energy mix, regional demand, and renewable generation charts.
- **Prediction** — Live hourly estimate controls for region, day type, temperature, and humidity.
- **Grid stability** — Predict stable/unstable status from the τ, p, and g parameters, or batch-predict a stability CSV.
- **3D Grid** — Interactive conceptual model with wind turbines, solar panels, thermal generation, homes, substations, and transmission.
- **Data input** — Add, edit, and delete observations; preview and validate CSV uploads; export data; reset to demo data.
- **About** — How the baseline estimate works and its limitations.

### Data and CSV

Data is stored in browser `localStorage` under `gridsight-data-v1`. Manual entries and valid uploaded rows update the Dashboard and Prediction pages immediately. Use **Reset to demo data** to restore the built-in dataset. Storage errors are displayed; changes remain available for the current browser session.

CSV uploads are limited to 5 MB. Required, case-insensitive headers:

```text
date,hour,region,load_mw,temperature,humidity,solar_mw,wind_mw
```

Dates use `YYYY-MM-DD`; hours are integers from 0 to 23. Load, solar, and wind are non-negative MW values; temperature is in °C; humidity is a percentage from 0 to 100. Invalid rows are shown with a reason and are not imported. The sample download provides a correctly formatted template.

### Forecast method

Until a trained forecasting model is connected, each hourly estimate starts from the average load recorded for that hour and selected region. Temperature adjusts load by 0.3% per °C from that region's average; humidity adds a small 0.05% adjustment per percentage point. Weekday/weekend selections use matching records. The displayed ±8% range is illustrative, not a statistical confidence interval. At least six regional observations across four different hours are required; otherwise GridSight explains that there is insufficient data.

The frontend data and forecast functions live in `frontend/src/services/api.ts`. Set `VITE_API_URL` in the frontend environment for a future client-side ML integration. The current stability page sends requests through the same-origin Nitro routes `/api/predict` and `/api/predict-csv`, which proxy to the configured backend.

## Backend (optional stability-model API)

The repository also includes a FastAPI model API for a separate grid-stability demonstration, based on UCI Machine Learning Repository dataset 471:

- `POST /predict` predicts stable or unstable status.
- `GET /health` checks service availability.
- `GET /features` lists model input columns.
- `GET /dataset-summary` returns dataset class counts.
- `GET /model-comparison` reports classifier metrics.

The target is `stabf`; `stab` is never used as a model input. This stability classifier is separate from the demand estimates displayed in GridSight.

The **Grid stability** page accepts the model features `tau1,tau2,tau3,tau4,p1,p2,p3,p4,g1,g2,g3,g4`. Its CSV template uses those same headers; the backend returns each row with `prediction` (`stable` or `unstable`) and `prediction_code`.

### Set up on Windows

```powershell
py -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r backend/requirements.txt
python -m backend.train
npm.cmd --prefix frontend install
```

Training creates `backend/svc_grid_model.pkl`. Dataset 471 is fetched from UCI when needed, so an internet connection is required for the initial fetch.

Run the backend:

```powershell
python -m uvicorn backend.app:app --reload --port 8001
```

The frontend Nitro routes `/api/predict` and `/api/predict-csv` proxy stability requests to the configured backend. The Vercel Services deployment uses `BACKEND_URL` for this private service binding.

## Deployment

The root `vercel.json` configures the `frontend` and `backend` Vercel Services. Import the repository root as the Vercel project so it can read both service roots and the deployment configuration.
