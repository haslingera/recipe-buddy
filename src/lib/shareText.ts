// Hands text to another app through the system's share sheet (iOS, Android). The web version is shareText.web.ts.
import { Share } from 'react-native';

/** What became of it: handed to the share sheet, copied instead (web without a share sheet), or nothing. */
export type ShareOutcome = 'shared' | 'copied' | 'cancelled';

export async function shareText({ title, text }: { title: string; text: string }): Promise<ShareOutcome> {
  try {
    // `title` names the share on Android and becomes the subject of an email; the text is what apps receive
    const result = await Share.share({ title, message: text }, { subject: title, dialogTitle: title });
    return result.action === Share.dismissedAction ? 'cancelled' : 'shared';
  } catch {
    return 'cancelled';
  }
}
