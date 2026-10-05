import { Prisma, PrismaClient } from "@prisma/client";
import {
  CreatePasswordResetData,
  PasswordResetRepository,
} from "../../application/repositories/PasswordResetRepository.js";

export class PrismaPasswordResetRepository implements PasswordResetRepository {
  public constructor(private readonly prismaClient: PrismaClient) {}

  public async replaceForUser(data: CreatePasswordResetData, now: Date): Promise<void> {
    await this.prismaClient.$transaction(
      async (transaction: Prisma.TransactionClient): Promise<void> => {
        await transaction.passwordResetToken.updateMany({
          where: { userId: data.userId, usedAt: null },
          data: { usedAt: now },
        });
        await transaction.passwordResetToken.create({ data });
      },
    );
  }

  public async findLatestRequestAt(userId: string): Promise<Date | null> {
    const latest = await this.prismaClient.passwordResetToken.findFirst({
      where: { userId },
      orderBy: { createdAt: "desc" },
      select: { createdAt: true },
    });
    return latest?.createdAt ?? null;
  }

  public async consume(tokenHash: string, now: Date): Promise<string | null> {
    return this.prismaClient.$transaction(
      async (transaction: Prisma.TransactionClient): Promise<string | null> => {
        const consumed = await transaction.passwordResetToken.updateMany({
          where: { tokenHash, usedAt: null, expiresAt: { gt: now } },
          data: { usedAt: now },
        });
        if (consumed.count === 0) {
          return null;
        }
        const token = await transaction.passwordResetToken.findUnique({
          where: { tokenHash },
          select: { userId: true },
        });
        return token?.userId ?? null;
      },
    );
  }

  public async deleteExpiredBefore(instant: Date): Promise<number> {
    const result = await this.prismaClient.passwordResetToken.deleteMany({
      where: { expiresAt: { lt: instant } },
    });
    return result.count;
  }
}
