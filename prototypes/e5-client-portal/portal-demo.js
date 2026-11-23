(function (root) {
  const model = root.PapayaiPortalModel;
  const doc = root.document;
  if (!model || !doc) return;

  const projectPicker = doc.getElementById("demo-project");
  const fieldControls = Array.from(doc.querySelectorAll("[data-share-field]"));
  const clearButton = doc.getElementById("clear-selection");
  const preview = doc.getElementById("client-preview");
  if (!projectPicker || !clearButton || !preview) return;

  function render() {
    const project = projectPicker.value === model.DEMO_PROJECT.id ? model.DEMO_PROJECT : null;
    const selected = fieldControls.filter((control) => control.checked).map((control) => control.value);
    const fields = model.buildClientPreview(project, selected);
    preview.replaceChildren();

    if (fields.length === 0) {
      const empty = doc.createElement("p");
      empty.className = "preview-empty";
      empty.textContent = "Choose one or more fields to build this local preview.";
      preview.append(empty);
      return;
    }

    for (const field of fields) {
      const item = doc.createElement("section");
      item.className = "preview-field";
      const label = doc.createElement("h3");
      label.textContent = field.label;
      item.append(label);

      if (Array.isArray(field.value)) {
        const list = doc.createElement("ul");
        for (const value of field.value) {
          const entry = doc.createElement("li");
          entry.textContent = value;
          list.append(entry);
        }
        item.append(list);
      } else {
        const value = doc.createElement("p");
        value.textContent = field.value;
        item.append(value);
      }
      preview.append(item);
    }
  }

  for (const control of fieldControls) control.addEventListener("change", render);
  projectPicker.addEventListener("change", render);
  clearButton.addEventListener("click", () => {
    for (const control of fieldControls) control.checked = false;
    render();
  });
  render();
})(typeof window === "undefined" ? globalThis : window);
