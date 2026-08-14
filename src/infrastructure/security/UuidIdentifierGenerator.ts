import { randomUUID } from "node:crypto";
import { IdentifierGenerator } from "../../application/security/IdentifierGenerator.js";

export class UuidIdentifierGenerator implements IdentifierGenerator {
  public generate(): string {
    return randomUUID();
  }
}
