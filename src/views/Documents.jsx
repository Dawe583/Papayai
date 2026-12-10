/* M1-VAULT - Documents view: centralni dokumentove centrum mimo Settings.
   Renderuje VaultCenter (prilohy napric entitami: filtry, search, nahled,
   stazeni, uklid osirelych) jako samostatny view - freelancer hleda doklad
   v "Documents", ne v nastaveni. UI anglicky, komentare cesky ASCII. */
import { useMemo } from "react";
import { FolderArchive } from "lucide-react";
import { useStore } from "../data/store";
import VaultCenter from "../components/VaultCenter";
import EmptyState from "../components/EmptyState";

export default function Documents({ onNavigate }) {
  const { data, user, notify } = useStore();
  const userId = user?.id ?? null;

  const hasAnyEntities = useMemo(() => {
    const d = data || {};
    return ["payments", "jobs", "clients", "invoices"].some(
      (key) => Array.isArray(d[key]) && d[key].some((row) => row && !row.smazano)
    );
  }, [data]);

  return (
    <div className="documents-view">
      <header className="app-view-header">
        <p className="app-kicker">Workspace</p>
        <h1>Documents</h1>
        <p className="app-subtitle">
          Every receipt, contract and attachment in one place - filter, search, preview, download.
        </p>
      </header>

      {hasAnyEntities ? (
        <section className="app-section" aria-label="Document vault">
          <VaultCenter data={data} userId={userId} notify={notify} />
        </section>
      ) : (
        <EmptyState
          icon={FolderArchive}
          title="Nothing to attach documents to yet"
          detail="Once you have jobs, invoices or payments, their attachments will be stored and searchable here."
          actionLabel="Open Cash"
          onAction={() => typeof onNavigate === "function" && onNavigate("cash")}
        />
      )}
    </div>
  );
}
