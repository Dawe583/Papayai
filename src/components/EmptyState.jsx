/* D87 - prazdny stav. Vykresli jen predane props, nic nevymysli.
   UI anglicky, komentare cesky. Zadne zakazane pomlcky ani CJK. */
import { useContext } from "react";
import { ArrowRight } from "lucide-react";
import { CurrentScreenIcon } from "./screenIcons";
import Button from "./ui/Button";

/* Akce je volitelna. Ceka objekt { label, onClick }, zadna vymyslena data. */
export default function EmptyState({ title, detail, icon: Icon, action }) {
  const ScreenIcon = useContext(CurrentScreenIcon);
  const Ikona = Icon || ScreenIcon;

  return (
    <div className="app-empty" role="status">
      <span className="app-empty-badge" aria-hidden="true"><Ikona size={24} /></span>
      {title ? <h3 className="app-empty-title">{title}</h3> : null}
      {detail ? <p className="app-empty-detail">{detail}</p> : null}
      {action ? (
        <Button variant="outlined" onClick={action.onClick} endIcon={<ArrowRight size={16} aria-hidden="true" />}>
          {action.label}
        </Button>
      ) : null}
    </div>
  );
}
