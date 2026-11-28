/* D110 C3 - tymova spoluprace v Settings. Owner: seznam clenu, invite flow
   (rucni odeslani linku), odebrani clena. Kdokoliv: prijeti pozvanky z linku
   nebo tokenu. Server autorita jsou workspace_* RPC; panel zadne zabezpeceni
   neresi sam - jen vola RPC a zobrazuje stav. */
import { useCallback, useEffect, useState } from "react";
import { Copy, UserPlus, Users } from "lucide-react";
import { getSupabase } from "../data/client";
import { buildInviteLink, parseInviteToken } from "../data/teamWorkspace";

function text(value) {
  return value === null || value === undefined ? "" : String(value);
}

export default function TeamPanel({ userId, notify }) {
  const [members, setMembers] = useState(null);
  const [isMember, setIsMember] = useState(null);
  const [isOwner, setIsOwner] = useState(false);
  const [inviteEmail, setInviteEmail] = useState("");
  const [lastInvite, setLastInvite] = useState(null);
  const [acceptInput, setAcceptInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const say = typeof notify === "function" ? notify : () => {};

  const reload = useCallback(async () => {
    const sb = userId ? getSupabase() : null;
    if (!sb) return;
    try {
      const { data, error: selError } = await sb.rpc("workspace_members_list");
      if (selError) {
        setIsMember(false);
        setMembers([]);
        return;
      }
      const rows = Array.isArray(data) ? data : [];
      setMembers(rows);
      const me = rows.find((m) => m.user_id === userId);
      setIsMember(Boolean(me));
      setIsOwner(Boolean(me && me.role === "owner"));
    } catch {
      /* offline */
    }
  }, [userId]);

  useEffect(() => {
    reload();
  }, [reload]);

  if (!userId) {
    return <p className="app-kpi-hint">Sign in to manage workspace sharing.</p>;
  }

  const bootstrap = async () => {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const { error: rpcError } = await getSupabase().rpc("workspace_bootstrap");
      if (rpcError) {
        setError(rpcError.message || "Bootstrap failed.");
      } else {
        say("Workspace owner created.", "success");
        await reload();
      }
    } catch {
      setError("Bootstrap failed.");
    } finally {
      setBusy(false);
    }
  };

  const invite = async () => {
    if (busy || !inviteEmail.trim()) return;
    setBusy(true);
    setError("");
    try {
      const { data, error: rpcError } = await getSupabase().rpc("workspace_invite", {
        invite_email: inviteEmail.trim(),
        invite_role: "member",
      });
      if (rpcError) {
        setError(rpcError.message || "Invite failed.");
      } else {
        const link = buildInviteLink(window.location.origin + window.location.pathname, data && data.token);
        setLastInvite({ email: data && data.email, link });
        setInviteEmail("");
        say("Invite created - send the link manually.", "success");
      }
    } catch {
      setError("Invite failed.");
    } finally {
      setBusy(false);
    }
  };

  const accept = async () => {
    const token = parseInviteToken(acceptInput);
    if (!token || busy) return;
    setBusy(true);
    setError("");
    try {
      const { error: rpcError } = await getSupabase().rpc("workspace_accept_invite", {
        invite_token: token,
      });
      if (rpcError) {
        setError(rpcError.message || "Accept failed.");
      } else {
        setAcceptInput("");
        say("You joined the shared workspace.", "success");
        await reload();
      }
    } catch {
      setError("Accept failed.");
    } finally {
      setBusy(false);
    }
  };

  const removeMember = async (memberUserId) => {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const { error: rpcError } = await getSupabase().rpc("workspace_remove_member", {
        member_user_id: memberUserId,
      });
      if (rpcError) {
        setError(text(rpcError.message) || "Remove failed.");
      } else {
        say("Member removed.", "success");
        await reload();
      }
    } catch {
      setError("Remove failed - offline or server error.");
    }
    setBusy(false);
  };

  const copyLink = async () => {
    if (!lastInvite || !lastInvite.link) return;
    try {
      await navigator.clipboard.writeText(lastInvite.link);
      say("Invite link copied.", "success");
    } catch {
      say("Copy failed - select the link manually.", "error");
    }
  };

  return (
    <div className="form-stack" data-testid="team-panel">
      <p className="app-kpi-hint">
        <Users size={14} aria-hidden="true" style={{ verticalAlign: "-2px", marginRight: 4 }} />
        Team mode shares one workspace across signed-in accounts. The owner invites members by
        sending them a one-time link. All data tables then sync across members.
      </p>

      {isMember === false ? (
        <div className="record-form">
          <span className="form-stat__label">You are not a workspace member yet.</span>
          <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
            <button type="button" className="record-action" disabled={busy} onClick={bootstrap}>
              Become workspace owner
            </button>
          </div>
          <span className="app-kpi-hint">
            Or paste an invite link/token someone sent you:
          </span>
        </div>
      ) : null}

      <div className="record-form">
        <label htmlFor="team-accept-input" className="form-stat__label">Accept an invite</label>
        <input
          id="team-accept-input"
          type="text"
          autoComplete="off"
          placeholder="Paste invite link or token"
          value={acceptInput}
          onChange={(event) => setAcceptInput(event.target.value)}
          style={{ width: "100%", padding: "0.4rem 0.6rem" }}
        />
        <button
          type="button"
          className="record-action"
          disabled={busy || !parseInviteToken(acceptInput)}
          onClick={accept}
        >
          Join workspace
        </button>
      </div>

      {isOwner ? (
        <div className="record-form">
          <label htmlFor="team-invite-email" className="form-stat__label">Invite a member</label>
          <input
            id="team-invite-email"
            type="email"
            autoComplete="off"
            placeholder="teammate@example.com"
            value={inviteEmail}
            onChange={(event) => setInviteEmail(event.target.value)}
            style={{ width: "100%", padding: "0.4rem 0.6rem" }}
          />
          <button
            type="button"
            className="record-action"
            disabled={busy || !inviteEmail.includes("@")}
            onClick={invite}
          >
            <UserPlus size={13} aria-hidden="true" /> Create invite link
          </button>
          {lastInvite && lastInvite.link ? (
            <div style={{ display: "flex", gap: "0.5rem", alignItems: "center", flexWrap: "wrap" }}>
              <code style={{ fontSize: "0.8rem", wordBreak: "break-all" }}>{lastInvite.link}</code>
              <button type="button" className="record-action" onClick={copyLink}>
                <Copy size={13} aria-hidden="true" /> Copy
              </button>
            </div>
          ) : null}
        </div>
      ) : null}

      {members && members.length > 0 ? (
        <div className="form-stats" aria-label="Workspace members">
          <div className="form-stat">
            <span className="form-stat__label">Members</span>
            <span className="form-stat__value">
              {members.length} ({members.filter((m) => m.role === "owner").length} owner)
            </span>
          </div>
        </div>
      ) : null}

      {members && members.length > 0 ? (
        <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: "0.35rem" }}>
          {members.map((member) => (
            <li
              key={member.user_id}
              style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "0.5rem" }}
            >
              <span className="form-stat__label">
                {member.email || member.user_id.slice(0, 8)}
                {member.role === "owner" ? " · owner" : ""}
                {member.user_id === userId ? " (you)" : ""}
              </span>
              {isOwner && member.user_id !== userId ? (
                <button
                  type="button"
                  className="record-action"
                  disabled={busy}
                  onClick={() => removeMember(member.user_id)}
                >
                  Remove
                </button>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}

      {error ? <span style={{ color: "var(--error)" }}>{error}</span> : null}
    </div>
  );
}
