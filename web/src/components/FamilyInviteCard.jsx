import { useState } from 'react';
import { useAuth } from '../contexts/AuthContext';

// Shows the family's unique FID code and shareable invite link. Visible to all
// members (any member can pass the code along — joining is still gated by
// Matriarch approval, so sharing the FID never bypasses the walled garden).
export default function FamilyInviteCard({ family }) {
  const { profile } = useAuth();
  const [copied, setCopied] = useState(false);

  // Use FID from family doc, fallback to profile's familyFid if family data hasn't loaded
  const fid = family?.fid || profile?.familyFid;
  const familyName = family?.name || profile?.familyName;

  if (!fid) return null;

  const inviteLink = `${window.location.origin}/join?fid=${fid}`;
  const inviteMessage =
    `You're invited to join ${familyName} on WI-FAM — our family's private board, chat, and global family tree.\n\n` +
    `Join here: ${inviteLink}\n` +
    `Or sign in at ${window.location.origin} and enter our Family ID code: ${fid}`;

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(inviteLink);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt('Copy your invite link:', inviteLink);
    }
  }

  async function shareInvite() {
    if (navigator.share) {
      try {
        await navigator.share({ title: `Join ${family.name} on WI-FAM`, text: inviteMessage });
      } catch {
        // user cancelled the share sheet — nothing to do
      }
    }
  }

  const mailto =
    `mailto:?subject=${encodeURIComponent(`Join ${family.name} on WI-FAM`)}` +
    `&body=${encodeURIComponent(inviteMessage)}`;

  return (
    <div className="card">
      <h3 style={{ marginTop: 0 }}>Invite your family</h3>
      <p className="muted" style={{ marginBottom: 8 }}>
        Your Family ID code: <span className="fid-code">{fid}</span>
      </p>
      <p className="muted">
        Share the link or code with relatives — they'll sign in with Google and request to join,
        and the Head of Family approves each one.
      </p>
      <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
        <input
          readOnly
          value={inviteLink}
          onFocus={(e) => e.target.select()}
          style={{ flex: 1, minWidth: 220 }}
        />
        <button className="btn btn-primary" type="button" onClick={copyLink}>
          {copied ? '✓ Copied!' : 'Copy link'}
        </button>
        <a className="btn btn-ghost" href={mailto}>
          ✉️ Email invite
        </a>
        {typeof navigator !== 'undefined' && navigator.share && (
          <button className="btn btn-ghost" type="button" onClick={shareInvite}>
            📤 Share
          </button>
        )}
      </div>
    </div>
  );
}
