from pathlib import Path

import altair as alt
import joblib
import pandas as pd
import streamlit as st
from sklearn.ensemble import RandomForestClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, f1_score, precision_score, recall_score
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler
from sklearn.svm import SVC
from sklearn.tree import DecisionTreeClassifier

from grid_data import load_grid_data, split_grid_data

st.set_page_config(page_title="Smart Grid Stability", page_icon="⚡", layout="wide")

STABLE_COLOR = "#16855b"
UNSTABLE_COLOR = "#d1495b"
CLASS_COLORS = alt.Scale(
    domain=["Stable", "Unstable"],
    range=[STABLE_COLOR, UNSTABLE_COLOR],
)

st.markdown(
    """
    <style>
    .block-container {padding-top: 2rem; padding-bottom: 3rem; max-width: 1280px;}
    .hero {
        padding: 1.6rem 2rem;
        margin-bottom: 1.3rem;
        border-radius: 18px;
        color: white;
        background: linear-gradient(115deg, #10243b 0%, #1d4960 62%, #16855b 120%);
        box-shadow: 0 12px 32px rgba(16, 36, 59, .15);
    }
    .hero-kicker {font-size: .82rem; letter-spacing: .14em; text-transform: uppercase; opacity: .8;}
    .hero h1 {margin: .35rem 0 .45rem; color: white; font-size: 2.3rem;}
    .hero p {margin: 0; max-width: 800px; color: #e7f2f4; font-size: 1.05rem;}
    [data-testid="stMetric"] {
        padding: 1rem;
        border: 1px solid rgba(29, 53, 87, .12);
        border-radius: 14px;
        background: rgba(255, 255, 255, .72);
    }
    </style>
    <div class="hero">
      <div class="hero-kicker">Machine learning · UCI dataset 471</div>
      <h1>⚡ Smart Grid Stability Predictor</h1>
      <p>Explore how grid operating conditions relate to stability, compare common classifiers,
      and test a sample grid with the trained SVC model.</p>
    </div>
    """,
    unsafe_allow_html=True,
)


@st.cache_resource
def load_model():
    model_path = Path(__file__).with_name("svc_grid_model.pkl")
    if not model_path.exists():
        raise FileNotFoundError("Model file is missing. Run `python train.py` before starting the app.")
    return joblib.load(model_path)


@st.cache_data
def get_dataset():
    return load_grid_data()


@st.cache_data
def compare_models(features, target):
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
                "Model": name,
                "Accuracy": accuracy_score(y_test, predictions),
                "Unstable precision": precision_score(
                    y_test, predictions, pos_label=1, zero_division=0
                ),
                "Unstable recall": recall_score(
                    y_test, predictions, pos_label=1, zero_division=0
                ),
                "Unstable F1": f1_score(
                    y_test, predictions, pos_label=1, zero_division=0
                ),
            }
        )
    return pd.DataFrame(scores)


def grid_svg(color):
    """One producer feeding three consumers; the lines animate like current."""
    lines, nodes = "", ""
    for i, (x, y) in enumerate([(90, 210), (300, 240), (510, 210)], start=2):
        lines += f'<line x1="300" y1="60" x2="{x}" y2="{y}" stroke="{color}" stroke-width="5" class="flow"/>'
        nodes += (
            f'<circle cx="{x}" cy="{y}" r="32" fill="#1d3557"/>'
            f'<text x="{x}" y="{y + 6}" fill="white" text-anchor="middle">C{i - 1}</text>'
        )
    return f"""
    <style>.flow{{stroke-dasharray:12 10;animation:flow 1s linear infinite}}
    @keyframes flow{{to{{stroke-dashoffset:-22}}}}
    @media (prefers-reduced-motion:reduce){{.flow{{animation:none}}}}</style>
    <svg viewBox="0 0 600 290" width="100%">{lines}{nodes}
    <circle cx="300" cy="60" r="44" fill="{color}"/>
    <text x="300" y="66" fill="white" text-anchor="middle">Source</text></svg>"""


features, target = get_dataset()
predictor_tab, eda_tab, comparison_tab = st.tabs(
    ["Grid predictor", "Explore the data", "Compare models"]
)

with predictor_tab:
    st.subheader("Try a grid configuration")
    st.write("Adjust the controls to see the SVC model's stability prediction.")
    controls, result = st.columns([1, 1], gap="large")
    row = {}

    with controls:
        t1, t2, t3 = st.tabs(["Reaction time", "Power use", "Price elasticity"])
        with t1:
            for i, default in zip(range(1, 5), [3.0, 3.1, 8.4, 9.8]):
                name = "Source" if i == 1 else f"Consumer {i - 1}"
                row[f"tau{i}"] = st.slider(f"{name} (tau{i})", 0.5, 10.0, default, 0.1)
        with t2:
            for i, default in zip(range(2, 5), [0.8, 1.3, 1.7]):
                row[f"p{i}"] = -st.slider(
                    f"Consumer {i - 1} uses (p{i})", 0.5, 2.0, default, 0.05
                )
            row["p1"] = -(row["p2"] + row["p3"] + row["p4"])
            st.metric("Source supplies (p1)", f"{row['p1']:.2f}")
        with t3:
            for i, default in zip(range(1, 5), [0.65, 0.86, 0.89, 0.96]):
                name = "Source" if i == 1 else f"Consumer {i - 1}"
                row[f"g{i}"] = st.slider(
                    f"{name} (g{i})", 0.05, 1.0, default, 0.01
                )

    prediction = load_model().predict(pd.DataFrame([row])[features.columns])[0]
    unstable = prediction == 1
    with result:
        if unstable:
            st.error("Unstable grid")
        else:
            st.success("Stable grid")
        st.html(grid_svg(UNSTABLE_COLOR if unstable else STABLE_COLOR))
        st.caption("Prediction from the SVC model. For learning only; not for operating a real grid.")

with eda_tab:
    st.subheader("Exploratory data analysis")
    st.caption(
        f"UCI dataset 471 · {len(features):,} samples · target: stabf "
        "(stable = 0, unstable = 1). The separate `stab` target is never used as an input."
    )

    class_names = target.map({0: "Stable", 1: "Unstable"}).rename("Class")
    class_counts = (
        class_names.value_counts()
        .reindex(["Stable", "Unstable"], fill_value=0)
        .rename_axis("Class")
        .reset_index(name="Samples")
    )
    class_chart = (
        alt.Chart(class_counts)
        .mark_bar(cornerRadiusTopLeft=5, cornerRadiusTopRight=5)
        .encode(
            x=alt.X("Class:N", sort=["Stable", "Unstable"], title=None),
            y=alt.Y("Samples:Q", title="Number of samples"),
            color=alt.Color("Class:N", scale=CLASS_COLORS, legend=None),
            tooltip=["Class:N", "Samples:Q"],
        )
        .properties(title="Class balance", height=300)
    )
    st.altair_chart(class_chart, width="stretch")

    st.markdown("#### Feature correlation")
    st.caption("The heatmap uses numeric features and stabf encoded as unstable = 1.")
    correlation_data = features.assign(stabf=target).corr().rename(
        columns={"stabf": "stabf (unstable=1)"},
        index={"stabf": "stabf (unstable=1)"},
    )
    heatmap_data = correlation_data.rename_axis("Feature").reset_index().melt(
        id_vars="Feature", var_name="Compared with", value_name="Correlation"
    )
    heatmap = (
        alt.Chart(heatmap_data)
        .mark_rect()
        .encode(
            x=alt.X("Compared with:N", title=None, axis=alt.Axis(labelAngle=-45)),
            y=alt.Y("Feature:N", title=None, sort=list(correlation_data.index)),
            color=alt.Color(
                "Correlation:Q",
                scale=alt.Scale(
                    domain=[-1, 0, 1], range=["#d1495b", "#f7f8fa", "#16855b"]
                ),
            ),
            tooltip=[
                "Feature:N",
                "Compared with:N",
                alt.Tooltip("Correlation:Q", format=".2f"),
            ],
        )
        .properties(height=460)
    )
    st.altair_chart(heatmap, width="stretch")

    st.markdown("#### Feature ranges by class")
    selected_feature = st.selectbox("Choose a feature", options=list(features.columns))
    box_data = features[[selected_feature]].copy()
    box_data["Class"] = class_names
    box_plot = (
        alt.Chart(box_data)
        .mark_boxplot(extent="min-max")
        .encode(
            x=alt.X("Class:N", sort=["Stable", "Unstable"], title=None),
            y=alt.Y(f"{selected_feature}:Q", title=selected_feature),
            color=alt.Color("Class:N", scale=CLASS_COLORS, legend=None),
            tooltip=["Class:N"],
        )
        .properties(height=330)
    )
    st.altair_chart(box_plot, width="stretch")

with comparison_tab:
    st.subheader("Compare four classifiers")
    st.caption(
        "Each model uses the same 80/20 train/test split (random_state=42). "
        "Precision, recall, and F1 treat unstable as the positive class."
    )
    scores = compare_models(features, target)
    score_columns = [
        "Accuracy",
        "Unstable precision",
        "Unstable recall",
        "Unstable F1",
    ]
    st.dataframe(
        scores.style.format({column: "{:.3f}" for column in score_columns}),
        hide_index=True,
        width="stretch",
    )
    chart_data = scores.melt(
        id_vars="Model", var_name="Metric", value_name="Score"
    )
    score_chart = (
        alt.Chart(chart_data)
        .mark_bar()
        .encode(
            x=alt.X("Model:N", title=None, axis=alt.Axis(labelAngle=-15)),
            y=alt.Y("Score:Q", scale=alt.Scale(domain=[0, 1]), title="Score"),
            color=alt.Color("Metric:N", title="Metric"),
            xOffset="Metric:N",
            tooltip=["Model:N", "Metric:N", alt.Tooltip("Score:Q", format=".3f")],
        )
        .properties(height=380)
    )
    st.altair_chart(score_chart, width="stretch")
    st.caption("All displayed metric values are computed from this evaluation run.")

st.divider()
st.caption("Educational demonstration · UCI Machine Learning Repository dataset 471")
def new_data_form():
    import joblib
    import pandas as pd

    st.header("Enter new data")
    with st.form("new_data"):
        c1, c2, c3 = st.columns(3)
        row = {}
        for i in range(1, 5):
            row[f"tau{i}"] = c1.number_input(f"tau{i}", 0.5, 10.0, 5.0)
        for i in range(2, 5):
            row[f"p{i}"] = c2.number_input(f"p{i} (consumer, negative)", -2.0, -0.5, -1.25)
        for i in range(1, 5):
            row[f"g{i}"] = c3.number_input(f"g{i}", 0.05, 1.0, 0.5)
        submitted = st.form_submit_button("Predict")

    if submitted:
        row["p1"] = -(row["p2"] + row["p3"] + row["p4"])
        cols = [f"{c}{i}" for c in ["tau", "p", "g"] for i in range(1, 5)]
        model = joblib.load("svc_grid_model.pkl")
        pred = model.predict(pd.DataFrame([row])[cols])[0]
        st.write(f"Calculated p1: {row['p1']:.2f}")
        if pred in (1, "unstable"):
            st.error("Unstable grid")
        else:
            st.success("Stable grid")


new_data_form()