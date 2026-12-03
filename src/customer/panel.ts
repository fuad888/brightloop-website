// State shared by every account-area page: unread notification badge and the 2FA reminder banner.
import type { CCtx } from "./security";
import { tfaReminderDismissed } from "./security";
import { getMfa, mfaEnabled } from "./model/mfa";
import { unreadCount } from "./notifications/store";

export interface PanelState {
  /** Unread notifications (badge in the navigation). */
  unread: number;
  /** Show the "turn on two-step verification" reminder (2FA off, email verified, not dismissed in this session). */
  tfaBanner: boolean;
}

/** Call after requireCustomer. Two small indexed reads, both scoped by the session's account id. */
export async function panelState(c: CCtx): Promise<PanelState> {
  const a = c.get("acct");
  const s = c.get("cs");
  const [unread, mfa] = await Promise.all([unreadCount(c.env.DB, a.id), getMfa(c.env.DB, a.id)]);
  // An unverified account cannot turn 2FA on (see requireVerified), so it gets the verification banner instead.
  return { unread, tfaBanner: a.verified && !mfaEnabled(mfa) && !tfaReminderDismissed(c, s.publicId) };
}
