"""Модель: обычное движение + сравнение с собой + логистическая регрессия."""
import numpy as np
from sklearn.linear_model import LogisticRegression
from features import describe, fit_usual

FIRST = 3      # с каким числом первых хороших повторов сравниваем человека


def own_reps(wrong, people):
    """Для каждого повтора: номера хороших повторов этого же человека, которые были раньше (не больше трёх).
    Первый хороший повтор человека сам служит образцом, его не оцениваем (список пустой)."""
    result = []
    for i, person in enumerate(people):
        good = np.flatnonzero((people == person) & (wrong == 0))
        before = [g for g in good if g < i][:FIRST]
        result.append(before if before or (len(good) and good[0] == i) else list(good[:1]))
    return result


def compare_with_self(X, own):
    return np.array([x - X[good].mean(0) if len(good) else np.full(len(x), np.nan) for x, good in zip(X, own)])


def balance(wrong, people):
    """Каждый человек весит одинаково, а верных и неверных повторов вместе поровну."""
    weight = np.array([1 / ((people == p) & (wrong == w)).sum() for p, w in zip(people, wrong)])
    for w in (0, 1):
        weight[wrong == w] /= weight[wrong == w].sum()
    return weight * len(wrong) / 2


class SquatModel:
    def __init__(self, strength=0.1, depth=False):
        self.strength, self.depth = strength, depth          # depth: учитывать ли, насколько глубоко присел человек

    def numbers(self, data):
        """data: словарь с reps, parts, wrong, people, own."""
        X = np.array([describe(p, self.coef) for p in data["parts"]])
        if self.depth:
            X = np.c_[X, [rep["main"].max() for rep in data["reps"]]]
        return compare_with_self(X, data["own"])

    def fit(self, data, use):
        good = [i for i in use if data["wrong"][i] == 0]
        self.coef = fit_usual([data["reps"][i] for i in good], data["people"][good])
        X = self.numbers(data)
        use = np.array([i for i in use if len(data["own"][i])])
        self.scale = np.sqrt(np.average(X[use] ** 2, axis=0, weights=balance(data["wrong"][use], data["people"][use])))
        self.line = LogisticRegression(C=self.strength, max_iter=2000).fit(
            X[use] / self.scale, data["wrong"][use], sample_weight=balance(data["wrong"][use], data["people"][use]))
        return self

    def score(self, data, use):
        return self.line.predict_proba(self.numbers(data)[use] / self.scale)[:, 1]
