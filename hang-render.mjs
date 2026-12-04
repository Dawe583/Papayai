import { Window } from "happy-dom";
const w = new Window();
globalThis.window = w;
globalThis.document = w.document;
Object.defineProperty(globalThis, "navigator", { value: w.navigator, configurable: true });
for (const key of ["HTMLElement","HTMLInputElement","HTMLSelectElement","HTMLTextAreaElement","Event","KeyboardEvent","CustomEvent","Node","Element","MouseEvent","DocumentFragment"]) {
  if (w[key]) globalThis[key] = w[key];
}
globalThis.getComputedStyle = w.getComputedStyle.bind(w);
globalThis.requestAnimationFrame = (cb) => setTimeout(cb, 0);
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
w.IS_REACT_ACT_ENVIRONMENT = true;

const React = (await import("react")).default;
const { createRoot } = await import("react-dom/client");
const act = React.act;
const { StoreContext } = await import("./test-compiled/data/store.js");
const mod = process.argv[2];
const Form = (await import("./test-compiled/components/" + mod)).default;

const propsMap = {
  "JobForm.js": { job: null, clients: [], phases: ["Inquiry","Call"], onSave: () => {}, onClose: () => {} },
  "ClientForm.js": { client: null, onSave: () => {}, onClose: () => {} },
  "InvoiceForm.js": { invoice: null, invoices: [], clients: [], jobs: [], onSave: () => {}, onClose: () => {} },
  "PaymentForm.js": { payment: null, jobs: [], invoices: [], payments: [], onSave: () => {}, onClose: () => {} },
  "TaskForm.js": { task: null, jobs: [], clients: [], onSave: () => {}, onClose: () => {} },
  "MileageForm.js": { onSave: () => {}, onClose: () => {} },
  "PromiseForm.js": { promise: null, onSave: () => {}, onClose: () => {} },
  "SubscriptionForm.js": { subscription: null, onSave: () => {}, onClose: () => {} },
};

const container = w.document.createElement("div");
w.document.body.appendChild(container);
const root = createRoot(container);
await act(async () => {
  root.render(React.createElement(StoreContext.Provider, { value: { addRecord: () => ({}), data: {}, notify: () => {} } }, React.createElement(Form, propsMap[mod])));
});
console.log("rendered", mod);
await act(async () => { root.unmount(); });
setTimeout(() => {
  const handles = process._getActiveHandles().map((h) => h.constructor.name);
  console.log("handles:", JSON.stringify(handles));
  process.exit(0);
}, 1200);
