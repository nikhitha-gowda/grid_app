from pathlib import Path
from typing import Literal

import joblib
import pandas as pd
from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field
from sklearn.ensemble import RandomForestClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, f1_score, precision_score, recall_score
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler
from sklearn.svm import SVC
from sklearn.tree import DecisionTreeClassifier

from .grid_data import load_grid_data, split_grid_data


FEATURE_COLUMNS = [
    "tau1",
    "tau2",
    "tau3",
    "tau4",
    "p1",
    "p2",
    "p3",
    "p4",
    "g1",
    "g2",
    "g3",
    "g4",
]


class GridInput(BaseModel):
    tau1: float = Field(ge=0.5, le=10.0)
    tau2: float = Field(ge=0.5, le=10.0)
    tau3: float = Field(ge=0.5, le=10.0)
    tau4: float = Field(ge=0.5, le=10.0)
    p1: float
    p2: float
    p3: float
    p4: float
    g1: float = Field(ge=0.05, le=1.0)
    g2: float = Field(ge=0.05, le=1.0)
    g3: float = Field(ge=0.05, le=1.0)
    g4: float = Field(ge=0.05, le=1.0)


class PredictionResponse(BaseModel):
    prediction: Literal["stable", "unstable"]
    prediction_code: Literal[0, 1]


app = FastAPI(
    title="Smart Grid Stability API",
    description="Predicts electrical grid stability using the trained SVC model.",
)

PROJECT_ROOT = Path(__file__).resolve().parent.parent
FRONTEND_DIR = PROJECT_ROOT / "frontend" / "dist"
MODEL_PATH = Path(__file__).with_name("svc_grid_model.pkl")

if (FRONTEND_DIR / "assets").is_dir():
    app.mount("/assets", StaticFiles(directory=FRONTEND_DIR / "assets"), name="assets")


def load_model():
    if not MODEL_PATH.exists():
        raise HTTPException(
            status_code=503,
            detail="Model file is missing. Run `python -m backend.train` before starting the API.",
        )
    return joblib.load(MODEL_PATH)


@app.get("/health")
def health():
    return {"status": "ok"}


@app.get("/")
def frontend():
    index_path = FRONTEND_DIR / "index.html"
    if not index_path.is_file():
        raise HTTPException(
            status_code=503,
            detail="Frontend build is missing. Run `npm.cmd --prefix frontend run build`.",
        )
    return FileResponse(index_path)


@app.get("/features")
def features():
    return {"features": FEATURE_COLUMNS}


@app.post("/predict", response_model=PredictionResponse)
def predict(grid: GridInput):
    row = grid.model_dump()
    prediction = int(load_model().predict(pd.DataFrame([row])[FEATURE_COLUMNS])[0])
    return {
        "prediction": "unstable" if prediction == 1 else "stable",
        "prediction_code": prediction,
    }


@app.post("/predict-csv")
async def predict_csv(file: UploadFile = File(...)):
    if not file.filename.lower().endswith(".csv"):
        raise HTTPException(status_code=400, detail="Please upload a CSV file.")

    try:
        data = pd.read_csv(file.file)
    except Exception as exc:
        raise HTTPException(status_code=400, detail="Unable to read the CSV file.") from exc

    missing = [column for column in FEATURE_COLUMNS if column not in data.columns]
    if missing:
        raise HTTPException(
            status_code=400,
            detail=f"Missing required columns: {', '.join(missing)}",
        )

    if len(data) > 10000:
        raise HTTPException(
            status_code=413,
            detail="CSV contains too many rows. Maximum allowed is 10,000.",
        )

    rows = data[FEATURE_COLUMNS].apply(pd.to_numeric, errors="coerce")
    if rows.isna().any().any():
        invalid_rows = rows.isna().any(axis=1)
        raise HTTPException(
            status_code=400,
            detail=f"CSV contains non-numeric or empty values on row(s): "
            f"{', '.join(str(index + 2) for index in data.index[invalid_rows])}",
        )

    predictions = load_model().predict(rows)
    results = data.copy()
    results["prediction_code"] = predictions.astype(int)
    results["prediction"] = [
        "unstable" if int(code) == 1 else "stable" for code in predictions
    ]
    return {"row_count": len(results), "predictions": results.to_dict(orient="records")}


@app.get("/dataset-summary")
def dataset_summary():
    features, target = load_grid_data()
    counts = target.value_counts().sort_index()
    return {
        "samples": len(features),
        "stable": int(counts.get(0, 0)),
        "unstable": int(counts.get(1, 0)),
        "feature_count": len(features.columns),
    }


@app.get("/model-comparison")
def model_comparison():
    features, target = load_grid_data()
    X_train, X_test, y_train, y_test = split_grid_data(features, target)
    models = {
        "Logistic Regression": make_pipeline(
            StandardScaler(), LogisticRegression(max_iter=1000)
        ),
        "Decision Tree": DecisionTreeClassifier(random_state=42),
        "Random Forest": RandomForestClassifier(
            n_estimators=200, random_state=42, n_jobs=-1
        ),
        "SVC": make_pipeline(StandardScaler(), SVC()),
    }

    scores = []
    for name, model in models.items():
        model.fit(X_train, y_train)
        predictions = model.predict(X_test)
        scores.append(
            {
                "model": name,
                "accuracy": round(float(accuracy_score(y_test, predictions)), 6),
                "unstable_precision": round(
                    float(
                        precision_score(
                            y_test, predictions, pos_label=1, zero_division=0
                        )
                    ),
                    6,
                ),
                "unstable_recall": round(
                    float(
                        recall_score(
                            y_test, predictions, pos_label=1, zero_division=0
                        )
                    ),
                    6,
                ),
                "unstable_f1": round(
                    float(f1_score(y_test, predictions, pos_label=1, zero_division=0)),
                    6,
                ),
            }
        )
    return {"scores": scores}
