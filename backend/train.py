from pathlib import Path

import joblib
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler
from sklearn.svm import SVC

from .grid_data import load_grid_data, split_grid_data

X, y = load_grid_data()
X_train, X_test, y_train, y_test = split_grid_data(X, y)
model = make_pipeline(StandardScaler(), SVC())
model.fit(X_train, y_train)

print("Test accuracy:", model.score(X_test, y_test))
joblib.dump(model, Path(__file__).with_name("svc_grid_model.pkl"))
