/* DOM test harness pro smoke testy komponent.
 *
 * PROC. Do prosince 2026 existovaly jen unit testy ciste logiky - regrese
 * typu "dialog formular se neodesila" (MUI teardown, PaperProps) prosly,
 * protoze zadny test nikdy neklikl na submit v realnem DOM. Tento harness
 * renderuje zkompilovane komponenty (test-compiled/, viz scripts/
 * compile-test-components.mjs) do happy-dom a nabizi fill/click helpery.
 *
 * Pravidla: testy jsou deterministicke, zadne site, zadny cas mimo
 * React.act. Kazdy test dostane cisty document.
 */
import { Window } from "happy-dom";

export function installDom() {
  const window = new Window();
  globalThis.window = window;
  globalThis.document = window.document;
  Object.defineProperty(globalThis, "navigator", { value: window.navigator, configurable: true });
  for (const key of [
    "HTMLElement", "HTMLInputElement", "HTMLSelectElement", "HTMLTextAreaElement",
    "Event", "KeyboardEvent", "CustomEvent", "MouseEvent", "Node", "Element",
    "DocumentFragment", "requestAnimationFrame", "cancelAnimationFrame",
  ]) {
    if (window[key]) globalThis[key] = window[key];
  }
  globalThis.getComputedStyle = window.getComputedStyle.bind(window);
  globalThis.requestAnimationFrame = (cb) => setTimeout(cb, 0);
  globalThis.cancelAnimationFrame = (id) => clearTimeout(id);
  /* React 18 act environment - bez toho act varuje a flushe nesynchronne. */
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  window.IS_REACT_ACT_ENVIRONMENT = true;
  /* Vypne supabase auto-refresh timer, ktery jinak drzi test proces 30 s
     po dobehnuti - viz test seam v data/client.js createActiveClient. */
  globalThis.__PAPAYAI_TEST_NO_AUTH_REFRESH__ = true;
  return window;
}

const mounted = [];

export async function renderInto(Component, props, React, createRoot, act) {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  await act(async () => {
    root.render(React.createElement(Component, props));
  });
  mounted.push({ container, root });
  return { container, root };
}

/* Mezi testy povinne - bez unmountu zustanou stare dialogy v document
   a querySelector chyta prvni (cizi) scrim/input. Ziva zkusenost z prvniho
   behu: scrim test klikal na dialog z jineho testu. */
export async function cleanupDom(act) {
  /* Unmount bez act() wrapperu: act ve verzi pro cleanup zadrzujici se
     promise z produkcniho scheduleru drzi node --test runner otevreny
     (realny hang z prvniho behu). root.unmount() je synchronni, efekty
     se zavolou hned. act varovani v testu ignorujeme - cleanup neni
     user-facing krok. */
  for (const { container, root } of mounted.splice(0)) {
    try {
      root.unmount();
    } catch { /* uz unmountnute */ }
    container.remove();
  }
}

/* Napln input/textarea/select v kontejneru podle name a odpal input+change
   eventy - stejna cesta jako realny uzivatel v prohlizeci. */
export async function fillField(container, name, value, act) {
  const el = container.querySelector(`[name="${name}"]`);
  if (!el) throw new Error(`fillField: [name="${name}"] nenalezen`);
  const proto = el.tagName === "TEXTAREA" ? HTMLTextAreaElement
    : el.tagName === "SELECT" ? HTMLSelectElement : HTMLInputElement;
  const setter = Object.getOwnPropertyDescriptor(proto.prototype, "value").set;
  await act(async () => {
    setter.call(el, value);
    el.dispatchEvent(new Event("input", { bubbles: true }));
    el.dispatchEvent(new Event("change", { bubbles: true }));
  });
}

export async function clickButton(container, matcher, act) {
  const buttons = [...container.querySelectorAll("button")];
  const btn = buttons.find((b) => matcher.test((b.textContent || "").trim()));
  if (!btn) {
    throw new Error("clickButton: " + matcher + " nenalezeno, dostupne: " +
      buttons.map((b) => (b.textContent || "").trim()).filter(Boolean).join(" | "));
  }
  await act(async () => { btn.click(); });
  return btn;
}

export function dialogsInDoc() {
  return [...document.querySelectorAll("[role=dialog]")];
}
