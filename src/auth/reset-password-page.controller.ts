import { Controller, Get, Header } from '@nestjs/common';
import { Public } from '@nestjs/authentication';
import { createHash } from 'node:crypto';

const STYLE = `body{font-family:system-ui,sans-serif;max-width:24rem;margin:3rem auto;padding:0 1rem}
label,input,button{display:block;width:100%;box-sizing:border-box}
input,button{margin:.25rem 0 1rem;padding:.5rem;font-size:1rem}`;

// Reads the token from `?token=…`, then drops it from the address bar (and
// the history). Posts it with the new password to the JSON endpoint, which is
// relative so that a PUBLIC_URL with a path prefix works.
const SCRIPT = `const token = new URLSearchParams(location.search).get('token') || '';
history.replaceState(null, '', location.pathname);
const form = document.getElementById('form');
const status = document.getElementById('status');
if (!token) {
  form.hidden = true;
  status.textContent = 'This link is incomplete. Ask for a new reset link.';
}
form.addEventListener('submit', async (event) => {
  event.preventDefault();
  const password = form.password.value;
  if (password !== form.confirm.value) {
    status.textContent = 'The two passwords differ.';
    return;
  }
  form.submit.disabled = true;
  status.textContent = 'Saving…';
  try {
    const res = await fetch('auth/password-reset/confirm', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token, password }),
    });
    if (res.ok) {
      form.hidden = true;
      status.textContent = 'Your password has been changed. Sign in with it.';
      return;
    }
    const body = await res.json().catch(() => ({}));
    const message = [].concat(body.message || 'Something went wrong.');
    status.textContent = message.join(' ');
  } catch {
    status.textContent = 'Could not reach the server. Try again.';
  }
  form.submit.disabled = false;
});`;

const sha256 = (source: string) =>
  `'sha256-${createHash('sha256').update(source).digest('base64')}'`;

const PAGE = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>Reset your password · Playlist Share</title>
<style>${STYLE}</style>
</head>
<body>
<h1>Reset your password</h1>
<form id="form">
<label for="password">New password (8 to 128 characters)</label>
<input id="password" name="password" type="password" autocomplete="new-password" minlength="8" maxlength="128" required>
<label for="confirm">Type it again</label>
<input id="confirm" name="confirm" type="password" autocomplete="new-password" minlength="8" maxlength="128" required>
<button name="submit" type="submit">Set new password</button>
</form>
<p id="status" role="status"></p>
<script>${SCRIPT}</script>
</body>
</html>
`;

/** Allows this page's own inline style and script, and nothing else. */
const CONTENT_SECURITY_POLICY = [
  "default-src 'none'",
  `style-src ${sha256(STYLE)}`,
  `script-src ${sha256(SCRIPT)}`,
  "connect-src 'self'",
  "form-action 'none'",
  "frame-ancestors 'none'",
  "base-uri 'none'",
].join('; ');

/**
 * The page a password reset email links to (`<PUBLIC_URL>/reset-password
 * ?token=…`). Opening it changes nothing, so mail scanners and link previews
 * that follow the link don't spend it: the form POSTs the token and the new
 * password to `POST /auth/password-reset/confirm`. Static, so the token
 * never reaches the HTML, and never cached or sent on as a referrer.
 */
@Public()
@Controller('reset-password')
export class ResetPasswordPageController {
  @Get()
  @Header('Content-Type', 'text/html; charset=utf-8')
  @Header('Cache-Control', 'no-store')
  @Header('Referrer-Policy', 'no-referrer')
  @Header('Content-Security-Policy', CONTENT_SECURITY_POLICY)
  page(): string {
    return PAGE;
  }
}
