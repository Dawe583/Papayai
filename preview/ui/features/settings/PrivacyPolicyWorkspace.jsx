import React from "react";
import { Grid } from "@mui/material";
import VuiBox from "../../vendor/vision-ui/src/components/VuiBox";
import VuiButton from "../../vendor/vision-ui/src/components/VuiButton";
import VuiTypography from "../../vendor/vision-ui/src/components/VuiTypography";

const POLICY_SECTIONS = [
  {
    id: "privacy-what-leaves",
    title: "What leaves this device",
    paragraphs: [
      "Signing in sends account data and session tokens to Supabase. The GitHub token follows a separate authenticated path: the app copies an owner-bound version to the signed-in person's Supabase Vault. The app sends the token to GitHub only for API requests that person authorizes. Signing in takes an e-mail address (or a nickname) and a password. There is no sign-up inside the app.",
      "Your e-mail address and your account id, both handed back by Supabase when you sign in, and the two tokens of that session. The password itself is held for the length of one request and is never stored, never written to a log and never carried into a backup.",
      "The team's working records, written into eleven tables: clients, jobs, payments, promises, notes, proposals, costs, decisions, checklists, company settings and your own profile row, which holds your nickname, your display name and your GitHub handle. Whatever you type into a client, a note or a proposal goes up with it, including names, addresses and free text about people outside the team.",
      "The GitHub token follows a separate path from working records. An authenticated RPC copies it to the signed-in person's Vault. It is never included in business data or exports. The Automation views use the signed-in Papayai Supabase session to read and write Papayai's own li_* records. The Papayai session token accompanies those authenticated requests. No separate Automation URL or key is stored in Settings. The skin stays on this device.",
      "Everything you type goes up. There is no draft that waits on the device for a better moment: the app holds a change in memory for a few seconds, sends it, and forgets it. Close the tab in those few seconds and the change is gone, because there is nowhere on the device it could have waited."
    ]
  },
  {
    id: "privacy-what-stays",
    title: "What stays on this device",
    paragraphs: [
      "No client, no job, no note and no amount. The records are not copied to the disk of this device at all: they are read from the database when the app starts and they are written back to it as you work. Clear the site data and you lose nothing, because there was nothing to lose.",
      "Four things stay behind, and none of them is your work: the sign in session, the GitHub token, how often each command is used, and the skin together with the flag that says you have seen the tour.",
      "The GitHub token is stored per person in a local vault and copied through an authenticated request to that person's Supabase Vault, bound to the signed-in account. The token is not part of business data or exports. It is sent to GitHub only for authorized API requests, and is never written back out to the screen, not even shortened. The Automation views use the signed-in Papayai Supabase session. Its session token accompanies requests to the Papayai project; it is not the GitHub token described above. There is no separate Automation URL or key stored in Settings. The skin stays on this device.",
      "Signing out deletes the session from this device before it even asks the server, so the promise holds with a dead network. It does not touch the records in Supabase."
    ]
  },
  {
    id: "privacy-servers",
    title: "The two servers this app can reach",
    paragraphs: [
      "Supabase holds the account and the team's records. It is the only place the app writes to, and it only lets in an address that is on the team's list. The Automation views use this same Papayai project and signed-in session to read and write the app's own li_* records. They do not use a separate project URL or key in Settings.",
      "The GitHub API receives the personal token only for API requests the signed-in person authorizes. The app reads GitHub data and writes nothing there.",
      "That is the whole list. There is no analytics, no advertising, no crash reporter and no content delivery network. The app is one file that ships inside the app, so no screen needs a third party to draw itself. Location, contacts, camera, photos and push notifications are not used at all and the app asks for none of them."
    ]
  },
  {
    id: "privacy-microphone",
    title: "Microphone and dictation",
    paragraphs: [
      "Holding the medallion records a note. The microphone is used for two things while you hold it: the level meter that shows the app is listening, and, where the browser offers it, turning speech into text. The stream is closed the moment you let go.",
      "Speech to text is the browser's own service, not ours. In Safari and in Chrome that means what you say is handled by Apple's or Google's recognition service under their own terms. Papayai gets back the text, saves the text, and never records the audio to a file."
    ]
  },
  {
    id: "privacy-retention",
    title: "How long it is kept",
    paragraphs: [
      "The session lasts until you sign out or until the server refuses it. The short-lived half of it is capped at one day and is renewed five minutes before it runs out.",
      "Deleting a record inside the app is a soft delete: the row stays in Supabase with a deleted flag, so that the other devices learn the record is gone. It is not erased on its own and it stays until someone erases it in the database.",
      "Nothing else expires by itself. The records stay for as long as the workspace does. Clearing the site data, or deleting the app, takes the session and the skin with it and leaves the records in Supabase untouched."
    ]
  },
  {
    id: "privacy-deletion",
    title: "How to have it deleted",
    paragraphs: [
      "Write to david@dsak.tech from the address the account uses and ask for it. Deleted are the account itself, that is the e-mail address and the id behind it, the profile row that carries your name, and the session.",
      "The working records are the firm's books and belong to the team, not to one person, so they are not deleted with one account. They go when the whole workspace goes, and that can be asked for at the same address.",
      "Papayai is run by David and david@dsak.tech is the address to write to about anything on this page."
    ]
  }
];

const TOC_LINK_SX = {
  minHeight: 44,
  minWidth: 0,
  justifyContent: "flex-start",
  px: 1,
  textAlign: "left",
  textTransform: "none",
  whiteSpace: "normal"
};

function Surface({ id, title, titleId, children }) {
  return (
    <VuiBox component="section" id={id} aria-labelledby={titleId} variant="gradient" bgColor="dark" borderRadius="lg" shadow="md" p={{ xs: 2, sm: 3 }} minWidth={0}>
      <VuiTypography id={titleId} component="h2" variant="button" color="white" fontWeight="bold" display="block" mb={1.5}>
        {title}
      </VuiTypography>
      {children}
    </VuiBox>
  );
}

function PolicySection({ section }) {
  const titleId = `${section.id}-title`;
  return (
    <Surface id={section.id} title={section.title} titleId={titleId}>
      <VuiBox display="grid" gap={1.5}>
        {section.paragraphs.map(paragraph => (
          <VuiTypography key={paragraph} component="p" variant="body2" color="text" sx={{ m: 0, lineHeight: 1.7, overflowWrap: "anywhere" }}>
            {paragraph}
          </VuiTypography>
        ))}
      </VuiBox>
    </Surface>
  );
}

export default function PrivacyPolicyWorkspace() {
  return (
    <VuiBox component="section" role="region" aria-label="Privacy policy workspace" display="grid" gap={2} minWidth={0}>
      <VuiBox component="header" display="grid" gap={0.75} minWidth={0}>
        <VuiTypography component="h1" variant="h4" color="white" fontWeight="bold">Privacy Policy</VuiTypography>
        <VuiTypography component="p" variant="caption" color="text" sx={{ m: 0 }}>Last updated October 12, 2026.</VuiTypography>
        <VuiTypography component="p" variant="body2" color="text" sx={{ m: 0, maxWidth: "64rem", lineHeight: 1.7, overflowWrap: "anywhere" }}>
          Papayai is a workbench for one small team. The team's records live in one Supabase project and nowhere else: the app draws them, it does not keep them. This page says what leaves the device, what stays behind, how long it is kept and how to have it deleted.
        </VuiTypography>
      </VuiBox>

      <Grid container spacing={2} alignItems="flex-start">
        <Grid item xs={12} md={4} lg={3}>
          <VuiBox component="aside" aria-label="Privacy summary and contents" display="grid" gap={2} minWidth={0}>
            <Surface id="privacy-summary" title="Summary" titleId="privacy-summary-title">
              <VuiTypography component="p" variant="body2" color="text" sx={{ m: 0, lineHeight: 1.7, overflowWrap: "anywhere" }}>
                <strong>In short.</strong> To Supabase: the account, the team's records, and the owner-bound GitHub token in Supabase Vault. On this device: the skin and local tokens. Tracking: none. Deletion: david@dsak.tech.
              </VuiTypography>
            </Surface>
            <Surface id="privacy-contents" title="On this page" titleId="privacy-contents-title">
              <VuiBox component="nav" aria-label="On this page" display="grid" gap={0.5}>
                {POLICY_SECTIONS.map(section => (
                  <VuiButton key={section.id} component="a" href={`#${section.id}`} variant="text" color="white" sx={TOC_LINK_SX}>
                    {section.title}
                  </VuiButton>
                ))}
              </VuiBox>
            </Surface>
          </VuiBox>
        </Grid>
        <Grid item xs={12} md={8} lg={9}>
          <VuiBox component="article" aria-label="Privacy policy text" display="grid" gap={2} minWidth={0}>
            {POLICY_SECTIONS.map(section => <PolicySection key={section.id} section={section} />)}
          </VuiBox>
        </Grid>
      </Grid>
    </VuiBox>
  );
}
