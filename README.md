# Smart Grid Stability Prediction

This project uses machine learning to predict whether an electrical grid is stable or unstable. It uses UCI Machine Learning Repository dataset 471.

The FastAPI app provides:

- `POST /predict` to predict grid stability.
- `GET /health` for a health check.
- `GET /features` to list model input columns.
- `GET /dataset-summary` for dataset class counts.
- `GET /model-comparison` for classifier metrics.

The prediction target is `stabf` (`stable` or `unstable`). The separate `stab` column is never used as a model input. Model scores are calculated by the app from the evaluation data; they are not entered manually. This is an educational example, not a tool for operating a real power grid.

## Project structure

- `backend/`: FastAPI app, data-loading/training modules, dependencies, and generated model.
- `dataset/`: local dataset workspace; its contents are ignored by Git.
- `frontend/`: React/Vite user interface with a Three.js grid visualization.
- `README.md`: setup and usage instructions.
- `.gitignore`: excludes local environments, secrets, Python caches, and local dataset files.

## Set up on Windows

Open PowerShell in this project folder and run:

```powershell
py -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r backend/requirements.txt
python -m backend.train
npm.cmd --prefix frontend install
npm.cmd --prefix frontend run build
python -m uvicorn backend.app:app --reload --port 8001
```

Training creates `backend/svc_grid_model.pkl`. Train the model before starting the API. Dataset 471 is fetched from UCI when needed, so an internet connection is required for the initial fetch.

Open `http://127.0.0.1:8001/docs` for the interactive Swagger UI.
Open `http://127.0.0.1:8001/` to use the 3D web interface. It supports manual input and CSV batch prediction.

For frontend development, run the API in one terminal and `npm.cmd --prefix frontend run dev` in another. Open `http://127.0.0.1:5173/`; the dev server proxies API requests to port 8001.

The train/test split uses `test_size=0.2` and `random_state=42`. The model comparison uses the same split settings for all four classifiers.
