import nodemailer, { type Transporter } from 'nodemailer';
import { env, isProduction } from '../config/env';

/**
 * Outbound email. With `RESEND_API_KEY` or `SMTP_URL` set, mail is sent over
 * SMTP (Resend wins if both are set); without either it is logged instead, which is enough for the password-reset
 * flow to be exercised end to end locally.
 */

export interface Mail {
  to: string;
  subject: string;
  text: string;
}

export interface MailTransport {
  send(mail: Mail): Promise<void>;
}

const consoleTransport: MailTransport = {
  async send(mail) {
    // Refusing to log in production is deliberate: a reset link in a log file is
    // a live credential. Better to fail loudly than to quietly leak one.
    if (isProduction) {
      throw new Error(
        'No mail transport configured. Set one up before running in production — ' +
          'the console transport would write reset links to the logs.',
      );
    }
    console.log('\n──────── email (console transport) ────────');
    console.log(`to:      ${mail.to}`);
    console.log(`subject: ${mail.subject}`);
    console.log(mail.text);
    console.log('───────────────────────────────────────────\n');
  },
};

function smtpTransport(smtp: Transporter): MailTransport {
  return {
    async send(mail) {
      await smtp.sendMail({ from: env.MAIL_FROM, ...mail });
    },
  };
}

function configuredTransport(): MailTransport {
  if (env.RESEND_API_KEY) {
    return smtpTransport(
      nodemailer.createTransport({
        host: 'smtp.resend.com',
        port: 465,
        secure: true,
        auth: { user: 'resend', pass: env.RESEND_API_KEY },
      }),
    );
  }
  if (env.SMTP_URL) return smtpTransport(nodemailer.createTransport(env.SMTP_URL));
  return consoleTransport;
}

let transport: MailTransport = configuredTransport();

/** Swap the transport — used by tests and, later, by the real provider wiring. */
export function setMailTransport(next: MailTransport) {
  transport = next;
}

export function sendMail(mail: Mail): Promise<void> {
  return transport.send(mail);
}
