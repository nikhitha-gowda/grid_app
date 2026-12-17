# Smart Grid Stability Prediction

This project uses machine learning to predict whether an electrical grid is stable or unstable. It uses UCI Machine Learning Repository dataset 471.

The Streamlit app includes:

- A grid predictor with adjustable operating conditions and an animated status diagram.
- Exploratory charts for class balance, feature correlations, and feature ranges by class.
- A comparison of Logistic Regression, Decision Tree, Random Forest, and SVC.

The prediction target is `stabf` (`stable` or `unstable`). The separate `stab` column is never used as a model input. Model scores are calculated by the app from the evaluation data; they are not entered manually. This is an educational example, not a tool for operating a real power grid.

## Set up on Windows

Open PowerShell in this project folder and run:

```powershell
py -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
python train.py
python -m streamlit run app.py
```

Training creates `svc_grid_model.pkl` in the project folder. Train the model before starting the app. Dataset 471 is fetched from UCI when needed, so an internet connection is required for the initial fetch.

The train/test split uses `test_size=0.2` and `random_state=42`. The model comparison uses the same split settings for all four classifiers.
