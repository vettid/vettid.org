import { mockClient } from 'aws-sdk-client-mock';
import { SESv2Client, SendEmailCommand } from '@aws-sdk/client-sesv2';

process.env.SENDER_EMAIL = 'no-reply@vettid.org';
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { sendMail } = require('../../lambda/shared/mail');

// The Lambda runtime logs the name, message, stack and own properties of an error nobody catches.
test('an SES error leaves sendMail with its name only: SES puts the address in the message', async () => {
  const ses = mockClient(SESv2Client);
  const raw = Object.assign(new Error('Email address is not verified: ada@example.org'), { name: 'MessageRejected', $metadata: { to: 'ada@example.org' } });
  raw.stack = `MessageRejected: ${raw.message}\n at x`;
  ses.on(SendEmailCommand).rejects(raw);
  const e = await sendMail('ada@example.org', 's', 't').catch((x: Error) => x);
  expect(e).toBeInstanceOf(Error);
  expect(e.name).toBe('MessageRejected');
  const all = JSON.stringify([e.message, e.stack, e.cause, Object.getOwnPropertyNames(e).map((k) => e[k])]);
  expect(all).not.toContain('ada@example.org');
});
