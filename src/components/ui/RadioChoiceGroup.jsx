/* Sdileny jednovyberovy radio vzor pro exkluzivni volby vzhledu.
   Roving tabindex necha v Tab poradi jen aktualni volbu, sipky se zalamuji
   pres okraje a vyber nasleduje fokus podle WAI-ARIA radio group patternu.
   UI anglicky, komentare cesky bez diakritiky, pouze ASCII. */
import { useRef } from "react";

function optionValue(option) {
  if (option && typeof option === "object") {
    if ("value" in option) return option.value;
    if ("id" in option) return option.id;
    if ("key" in option) return option.key;
  }
  return option;
}

function joinClasses(...parts) {
  return parts.filter(Boolean).join(" ");
}

export default function RadioChoiceGroup({
  label,
  options,
  value,
  onChange,
  className = "",
  itemClassName = "",
  getItemClassName,
  getItemProps,
  renderItem,
}) {
  const itemRefs = useRef(new Map());
  const selectedIndex = options.findIndex((option) => optionValue(option) === value);
  const tabbableIndex = selectedIndex >= 0 ? selectedIndex : 0;

  function rememberItem(itemValue, node) {
    if (node) {
      itemRefs.current.set(itemValue, node);
    } else {
      itemRefs.current.delete(itemValue);
    }
  }

  function selectIndex(index, moveFocus = false) {
    const nextValue = optionValue(options[index]);
    if (moveFocus) {
      const node = itemRefs.current.get(nextValue);
      if (node && typeof node.focus === "function") {
        node.focus({ preventScroll: true });
      }
    }
    if (nextValue !== value && typeof onChange === "function") {
      onChange(nextValue);
    }
  }

  function handleItemKeyDown(event, index) {
    const count = options.length;
    let nextIndex = null;

    if (event.key === "ArrowRight" || event.key === "ArrowDown") {
      nextIndex = (index + 1) % count;
    } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
      nextIndex = (index - 1 + count) % count;
    } else if (event.key === "Home") {
      nextIndex = 0;
    } else if (event.key === "End") {
      nextIndex = count - 1;
    } else if (event.key === " " || event.key === "Enter") {
      event.preventDefault();
      selectIndex(index);
    }

    if (nextIndex !== null) {
      event.preventDefault();
      selectIndex(nextIndex, true);
    }
  }

  return (
    <div className={className} role="radiogroup" aria-label={label}>
      {options.map((option, index) => {
        const itemValue = optionValue(option);
        const selected = itemValue === value;
        const extraProps = getItemProps ? getItemProps(option, selected) : null;
        const extraClassName = getItemClassName ? getItemClassName(option, selected) : "";
        return (
          <button
            {...extraProps}
            key={String(itemValue)}
            ref={(node) => rememberItem(itemValue, node)}
            type="button"
            role="radio"
            aria-checked={selected}
            tabIndex={index === tabbableIndex ? 0 : -1}
            className={joinClasses(itemClassName, extraClassName)}
            onClick={() => selectIndex(index)}
            onKeyDown={(event) => handleItemKeyDown(event, index)}
          >
            {renderItem(option, selected)}
          </button>
        );
      })}
    </div>
  );
}
