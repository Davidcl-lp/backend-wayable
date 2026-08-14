import {
  AccessibilityProfileType as PrismaAccessibilityProfileType,
  Prisma,
  PrismaClient,
} from "@prisma/client";
import {
  CreateUserAccountData,
  UserAccountRepository,
} from "../../application/repositories/UserAccountRepository.js";
import { AccessibilityProfileType } from "../../domain/models/AccessibilityProfileType.js";
import { UserAccount } from "../../domain/models/UserAccount.js";

type UserWithProfile = Prisma.UserGetPayload<{
  include: { profile: true };
}>;

export class PrismaUserAccountRepository implements UserAccountRepository {
  public constructor(private readonly prismaClient: PrismaClient) {}

  public async findById(userId: string): Promise<UserAccount | null> {
    const user = await this.prismaClient.user.findUnique({
      where: { id: userId },
      include: { profile: true },
    });
    return user === null ? null : this.toDomain(user);
  }

  public async findByEmail(email: string): Promise<UserAccount | null> {
    const user = await this.prismaClient.user.findUnique({
      where: { email },
      include: { profile: true },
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
          ...(data.accessibilityProfile === null
            ? {}
            : {
              profile: {
                create: {
                  accessibilityProfile: this.toPrismaProfile(data.accessibilityProfile),
                },
              },
            }),
        },
        include: { profile: true },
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

  public async updateAccessibilityProfile(
    userId: string,
    accessibilityProfile: AccessibilityProfileType | null,
  ): Promise<UserAccount | null> {
    try {
      if (accessibilityProfile === null) {
        await this.prismaClient.userProfile.deleteMany({ where: { userId } });
        return await this.findById(userId);
      }

      const profile = this.toPrismaProfile(accessibilityProfile);
      const user = await this.prismaClient.user.update({
        where: { id: userId },
        data: {
          profile: {
            upsert: {
              create: { accessibilityProfile: profile },
              update: { accessibilityProfile: profile },
            },
          },
        },
        include: { profile: true },
      });
      return this.toDomain(user);
    } catch (error: unknown) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2025"
      ) {
        return null;
      }

      throw error;
    }
  }

  private toDomain(user: UserWithProfile): UserAccount {
    return new UserAccount({
      id: user.id,
      email: user.email,
      displayName: user.displayName,
      passwordHash: user.passwordHash,
      accessibilityProfile:
        user.profile === null
          ? null
          : this.toDomainProfile(user.profile.accessibilityProfile),
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    });
  }

  private toPrismaProfile(
    profile: AccessibilityProfileType,
  ): PrismaAccessibilityProfileType {
    const profileMapping: Readonly<
      Record<AccessibilityProfileType, PrismaAccessibilityProfileType>
    > = {
      wheelchair: "WHEELCHAIR",
      reduced_mobility: "REDUCED_MOBILITY",
      visual_impairment: "VISUAL_IMPAIRMENT",
      hearing_impairment: "HEARING_IMPAIRMENT",
      cognitive_disability: "COGNITIVE_DISABILITY",
    };
    return profileMapping[profile];
  }

  private toDomainProfile(
    profile: PrismaAccessibilityProfileType,
  ): AccessibilityProfileType {
    const profileMapping: Readonly<
      Record<PrismaAccessibilityProfileType, AccessibilityProfileType>
    > = {
      WHEELCHAIR: "wheelchair",
      REDUCED_MOBILITY: "reduced_mobility",
      VISUAL_IMPAIRMENT: "visual_impairment",
      HEARING_IMPAIRMENT: "hearing_impairment",
      COGNITIVE_DISABILITY: "cognitive_disability",
    };
    return profileMapping[profile];
  }
}
