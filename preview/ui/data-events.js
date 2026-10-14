const EVENT_NAME = "papayai:data-changed";
const data = window.Etalon?.data;

if (!data || typeof data.pri !== "function") {
  throw new Error("Papayai data notifications are unavailable");
}

data.pri(() => window.dispatchEvent(new Event(EVENT_NAME)));

export function subscribeDataChanged(listener) {
  window.addEventListener(EVENT_NAME, listener);
  return () => window.removeEventListener(EVENT_NAME, listener);
}
