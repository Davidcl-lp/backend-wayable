import { EmailMessage, EmailSender } from "../../application/email/EmailSender.js";

export class UnconfiguredEmailSender implements EmailSender {
  public constructor(private readonly isProduction: boolean) {}

  public async send(message: EmailMessage): Promise<void> {
    if (this.isProduction) {
      throw new Error("SMTP is not configured; set SMTP_HOST, SMTP_USER, SMTP_PASSWORD and EMAIL_FROM.");
    }
    console.log(`Email to ${message.to}: ${message.subject}\n${message.text}`);
  }
}
