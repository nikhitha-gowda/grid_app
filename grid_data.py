from ucimlrepo import fetch_ucirepo
from sklearn.model_selection import train_test_split


def load_grid_data():
    dataset = fetch_ucirepo(id=471).data
    features = dataset.features.drop(columns=["stab", "stabf"], errors="ignore").copy()
    targets = dataset.targets

    if "stabf" not in targets.columns:
        raise ValueError("UCI dataset 471 does not include the required 'stabf' target.")

    labels = targets["stabf"].astype(str).str.strip().str.lower()
    unexpected_labels = set(labels.unique()) - {"stable", "unstable"}
    if unexpected_labels:
        raise ValueError(f"Unexpected stabf labels in UCI dataset 471: {unexpected_labels}")

    target = labels.eq("unstable").astype(int)
    return features, target


def split_grid_data(features, target):
    return train_test_split(features, target, test_size=0.2, random_state=42)
