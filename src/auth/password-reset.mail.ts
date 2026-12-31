import { Injectable } from '@nestjs/common';
import type { PasswordResetLink } from '@nestjs/authentication';
import { html, type Mailable, type MailContent } from '@nestjs/mail';

/** The "reset your password" email: the single-use link and when it expires. */
@Injectable()
export class PasswordResetMail implements Mailable<PasswordResetLink> {
  render({ url, expiresAt }: PasswordResetLink): MailContent {
    const minutes = Math.max(
      1,
      Math.round((expiresAt.getTime() - Date.now()) / 60_000),
    );
    const expiry = `This link works once, within the next ${minutes} minutes.`;
    const ignore =
      "If you didn't ask to reset your password, ignore this email: your password stays as it is.";
    return {
      subject: 'Reset your Playlist Share password',
      text: [
        'Someone asked to reset the password of your Playlist Share account.',
        '',
        `Choose a new password here: ${url}`,
        '',
        expiry,
        ignore,
      ].join('\n'),
      html: html`<p>
          Someone asked to reset the password of your Playlist Share account.
        </p>
        <p><a href="${url}">Choose a new password</a></p>
        <p>${expiry}</p>
        <p>${ignore}</p>`,
    };
  }
}
