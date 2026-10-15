import { useEffect, useState } from "react";
import VuiBox from "components/VuiBox";
import { subscribeDataChanged } from "./data-events.js";
import ActionsContexts from "./ActionsContexts.jsx";
import ActionsPrimary from "./ActionsPrimary.jsx";
import { readActionsModel } from "./actions-model.js";

function actionsApi() {
  const route = window.Etalon?.obrazovky?.ukony;
  if (!route || typeof route.spustUkon !== "function") throw new Error("Papayai Actions actions are unavailable");
  return route;
}

export default function ActionsWorkspace() {
  const [model, setModel] = useState(readActionsModel);
  const refresh = () => setModel(readActionsModel());

  useEffect(() => subscribeDataChanged(refresh), []);

  const runAction = (key, element) => {
    actionsApi().spustUkon(key, element);
    refresh();
  };
  const togglePriority = (priority) => {
    actionsApi().prepnoutPrioritu(priority);
    refresh();
  };
  const clearPriorities = () => {
    actionsApi().vymazatPriority();
    refresh();
  };

  return (
    <VuiBox className="vision-react-surface actions-workspace" data-ui="vision-actions" minWidth={0}>
      <VuiBox py={3}>
        <ActionsPrimary model={model} onRun={runAction} onBack={() => window.Etalon.app?.zpet()} />
        <ActionsContexts
          model={model}
          onTogglePriority={togglePriority}
          onClearPriorities={clearPriorities}
        />
      </VuiBox>
    </VuiBox>
  );
}
