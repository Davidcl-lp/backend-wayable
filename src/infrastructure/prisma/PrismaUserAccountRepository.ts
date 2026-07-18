import { Prisma, PrismaClient, User as PrismaUser } from "@prisma/client";
import {
  CreateUserAccountData,
  UserAccountRepository,
} from "../../application/repositories/UserAccountRepository.js";
import { UserAccount } from "../../domain/models/UserAccount.js";

export class PrismaUserAccountRepository implements UserAccountRepository {
  public constructor(private readonly prismaClient: PrismaClient) {}

  public async findById(userId: string): Promise<UserAccount | null> {
    const user = await this.prismaClient.user.findUnique({
      where: { id: userId },
    });
    return user === null ? null : this.toDomain(user);
  }

  public async findByEmail(email: string): Promise<UserAccount | null> {
    const user = await this.prismaClient.user.findUnique({
      where: { email },
    });
    return user === null ? null : this.toDomain(user);
  }

  public async create(
    data: CreateUserAccountData,
  ): Promise<UserAccount | null> {
    try {
      const user = await this.prismaClient.user.create({
        data: {
          email: data.email,
          displayName: data.displayName,
          passwordHash: data.passwordHash,
        },
      });
      return this.toDomain(user);
    } catch (error: unknown) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002"
      ) {
        return null;
      }

      throw error;
    }
  }

  private toDomain(user: PrismaUser): UserAccount {
    return new UserAccount({
      id: user.id,
      email: user.email,
      displayName: user.displayName,
      passwordHash: user.passwordHash,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    });
  }
}
