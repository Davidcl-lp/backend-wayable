import { EmailMessage } from "./EmailSender.js";

export interface PasswordResetEmailContent {
  readonly to: string;
  readonly displayName: string;
  readonly token: string;
  readonly validForMinutes: number;
}

export class PasswordResetEmailComposer {
  public constructor(private readonly frontendOrigin: string) {}

  public compose(content: PasswordResetEmailContent): EmailMessage {
    const link = `${this.frontendOrigin.replace(/\/$/, "")}/recuperar/nueva#token=${encodeURIComponent(content.token)}`;
    const greeting = `Hola, ${content.displayName}:`;
    const intro = "Hemos recibido una solicitud para restablecer la contraseña de tu cuenta de Wayable.";
    const action = `Abre este enlace para elegir una contraseña nueva. Caduca en ${content.validForMinutes} minutos y solo se puede usar una vez:`;
    const ignore = "Si no lo has pedido tú, ignora este correo: tu contraseña no cambiará.";

    return {
      to: content.to,
      subject: "Restablece tu contraseña de Wayable",
      text: [greeting, "", intro, action, link, "", ignore, "", "Wayable · gowayable.app"].join("\n"),
      html: [
        `<p>${escapeHtml(greeting)}</p>`,
        `<p>${intro}</p>`,
        `<p>${escapeHtml(action)}</p>`,
        `<p><a href="${escapeHtml(link)}">Elegir una contraseña nueva</a></p>`,
        `<p>Si el botón no funciona, copia esta dirección en el navegador:<br>${escapeHtml(link)}</p>`,
        `<p>${ignore}</p>`,
        "<p>Wayable · gowayable.app</p>",
      ].join("\n"),
    };
  }
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}
