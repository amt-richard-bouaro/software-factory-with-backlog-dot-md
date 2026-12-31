import type { ConfigService } from '@nestjs/config';
import {
  LogMailTransport,
  SmtpTransport,
  type MailModuleOptions,
} from '@nestjs/mail';
import type { Env } from '../config/env.schema.js';

/**
 * `MailModule`'s options from the environment: SMTP to `MAIL_URL`, or, when
 * it is unset (never in production: `envSchema` requires it there), the log,
 * so development needs no mail server. Mail bodies hold reset links, so the
 * log transport must stay out of anywhere logs are shipped.
 */
export function mailOptions(
  config: ConfigService<Env, true>,
): MailModuleOptions {
  const url = config.get('MAIL_URL', { infer: true });
  return {
    transport: url
      ? new SmtpTransport({ url, pool: true })
      : new LogMailTransport(),
    from: config.get('MAIL_FROM', { infer: true }),
  };
}
