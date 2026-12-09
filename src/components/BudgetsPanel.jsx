/* GAP1 - nastaveni vlastnich rozpoctu kategorii nakladu v Settings.
   Mesicni obalky se ukladaji sparse (jen prepsane kategorie) do per-user
   localStorage a merged rozpocty spotrebovava prehled v Insights.
   UI anglicky, komentare cesky bez diakritiky, pouze ASCII. */
import { useEffect, useState } from "react";
import Button from "./ui/Button";
import TextField from "./ui/TextField";
import { Check, PiggyBank, RotateCcw } from "lucide-react";
import Card from "./Card";
import { useStore } from "../data/store";
import {
  BUDGETS_EVENT,
  DEFAULT_BUDGETS,
  MAX_BUDGET_LIMIT,
  normalizeBudgetValue,
  readBudgetOverrides,
  readBudgets,
  writeBudgetOverride,
  writeBudgetOverrides,
} from "../data/budgets";
import { money } from "../data/format";

/* Titulky kategorii - klice domeny jsou lowercase, UI je anglicke. */
const CATEGORY_LABELS = {
  software: "Software",
  hardware: "Hardware",
  travel: "Travel",
  meals: "Meals",
  other: "Other",
};

function toFormState(merged) {
  const out = {};
  for (const key of Object.keys(DEFAULT_BUDGETS)) {
    out[key] = String(merged[key]);
  }
  return out;
}

export default function BudgetsPanel() {
  const { user } = useStore();
  const userId = user?.id ?? null;
  /* Remount per ucet - formular se nacte ze spravneho scoped storage. */
  return (
    <BudgetsPanelForUser
      key={userId === null ? "guest" : "user:" + userId}
      userId={userId}
    />
  );
}

function BudgetsPanelForUser({ userId }) {
  const { notify } = useStore();
  const [merged, setMerged] = useState(() => readBudgets(userId));
  const [form, setForm] = useState(() => toFormState(readBudgets(userId)));
  const [overrides, setOverrides] = useState(() => readBudgetOverrides(userId));
  const [errors, setErrors] = useState({});
  const [savedFlag, setSavedFlag] = useState(false);

  /* Jedna aktualizace stavu po kazde persist zmene - formular, merged
     i priznaky prepisu drzi konzistentne. */
  const applyMerged = (nextMerged) => {
    setMerged(nextMerged);
    setForm(toFormState(nextMerged));
    setOverrides(readBudgetOverrides(userId));
  };

  /* Cross-tab synchronizace a reakce na externi reset (napr. obnovu
     zalohy): storage udalost obnovi formular i priznaky prepisu. */
  useEffect(() => {
    const sync = () => {
      applyMerged(readBudgets(userId));
      setErrors({});
    };
    window.addEventListener(BUDGETS_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(BUDGETS_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  /* applyMerged cte jen setState funkce, ktere jsou stabilni - deps
     proto staci userId. */
  }, [userId]);

  const updateField = (key, value) => {
    setSavedFlag(false);
    setForm((prev) => ({ ...prev, [key]: value }));
    if (errors[key]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }
  };

  /* Reset jedne kategorie je okamzita transakcni zmena - stejny pattern
     jako "Clear profile" u firemniho profilu; transakcni zapis nemaze
     prepisy ostatnich kategorii z jinych tabu. */
  const handleResetCategory = (key) => {
    const nextMerged = writeBudgetOverride(key, null, userId);
    /* Formular se patchuje jen v resetovane kategorii - rozpracovane
       upravy ostatnich poli se nemazou. */
    setMerged(nextMerged);
    setOverrides(readBudgetOverrides(userId));
    setForm((prev) => ({ ...prev, [key]: String(DEFAULT_BUDGETS[key]) }));
    setErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
    if (typeof notify === "function") {
      notify(CATEGORY_LABELS[key] + " budget reset to " + money(DEFAULT_BUDGETS[key]) + ".", "info");
    }
  };

  const handleResetAll = () => {
    const nextMerged = writeBudgetOverrides({}, userId);
    applyMerged(nextMerged);
    setErrors({});
    setSavedFlag(false);
    if (typeof notify === "function") {
      notify("All category budgets reset to defaults.", "info");
    }
  };

  const handleSave = (event) => {
    event.preventDefault();
    const validationErrors = {};
    const parsed = {};
    for (const key of Object.keys(DEFAULT_BUDGETS)) {
      const value = normalizeBudgetValue(form[key]);
      if (value === null) {
        validationErrors[key] =
          "Enter a whole amount in CZK between 0 and " + money(MAX_BUDGET_LIMIT) + ".";
      } else {
        parsed[key] = value;
      }
    }
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      if (typeof notify === "function") {
        notify("Please fix the highlighted budget fields", "error");
      }
      return;
    }
    /* Sparse zapis: writeBudgetOverrides sam zahodi hodnoty shodne
       s defaultem a nevalidni vstupy. */
    const nextMerged = writeBudgetOverrides(parsed, userId);
    applyMerged(nextMerged);
    setErrors({});
    setSavedFlag(true);
    window.setTimeout(() => setSavedFlag(false), 2200);
    if (typeof notify === "function") {
      notify("Category budgets saved", "success");
    }
  };

  const categories = Object.keys(DEFAULT_BUDGETS);
  const customizedCount = Object.keys(overrides).length;
  /* Save je aktivni jen pri odchylce formulare od ulozeneho stavu -
     prazdny submit by jen zbytecne notifikoval. */
  const dirty = categories.some((key) => form[key] !== String(merged[key]));

  return (
    <section className="app-section" aria-labelledby="category-budgets-heading">
      <div className="app-section-head">
        <h2 id="category-budgets-heading">
          <PiggyBank size={20} aria-hidden="true" /> Category Budgets
        </h2>
        <span className="app-kpi-hint">
          {customizedCount > 0
            ? customizedCount + " customized"
            : "Default limits"}
        </span>
      </div>

      <Card subtitle="Monthly spending envelopes per expense category. Insights flags categories approaching or exceeding these limits.">
        <form className="form-stack" onSubmit={handleSave} noValidate>
          {categories.map((key) => {
            const overridden = key in overrides;
            return (
              <div className="budget-row" key={key}>
                <TextField
                  label={CATEGORY_LABELS[key] + " (CZK / month)"}
                  type="number"
                  inputProps={{ min: 0, max: MAX_BUDGET_LIMIT, step: 100, inputMode: "numeric" }}
                  placeholder={String(DEFAULT_BUDGETS[key])}
                  value={form[key]}
                  onChange={(e) => updateField(key, e.target.value)}
                  error={Boolean(errors[key])}
                  helperText={
                    errors[key] ||
                    (overridden
                      ? "Custom limit - default is " + money(DEFAULT_BUDGETS[key])
                      : "Default limit")
                  }
                />
                <Button
                  type="button"
                  variant="outlined"
                  className="budget-row__reset"
                  disabled={!overridden}
                  aria-label={"Reset " + CATEGORY_LABELS[key] + " budget to default"}
                  title="Reset to default"
                  onClick={() => handleResetCategory(key)}
                >
                  <RotateCcw size={16} aria-hidden="true" />
                </Button>
              </div>
            );
          })}

          <div className="form-actions-bar">
            <Button
              type="submit"
              variant="contained"
              disabled={!dirty}
              startIcon={savedFlag ? <Check size={16} aria-hidden="true" /> : null}
            >
              {savedFlag ? "Saved" : "Save budgets"}
            </Button>
            <Button
              type="button"
              variant="outlined"
              disabled={customizedCount === 0}
              startIcon={<RotateCcw size={16} aria-hidden="true" />}
              onClick={handleResetAll}
            >
              Reset all to defaults
            </Button>
          </div>
        </form>
      </Card>
    </section>
  );
}
