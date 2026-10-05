import {
  AccessibilityProfileType as PrismaAccessibilityProfileType,
  Prisma,
  PrismaClient,
} from "@prisma/client";
import {
  CreateUserAccountData,
  DeletedAccountData,
  UserAccountRepository,
} from "../../application/repositories/UserAccountRepository.js";
import { AccessibilityNeeds } from "../../domain/models/AccessibilityNeeds.js";
import {
  StoredAccessibilityNeeds,
  UserAccessibilityProfileType,
  UserAccount,
} from "../../domain/models/UserAccount.js";

type UserWithProfile = Prisma.UserGetPayload<{
  include: { profile: true };
}>;

interface StoredNeedsColumns {
  readonly accessibilityProfiles: PrismaAccessibilityProfileType[];
  readonly healthDataConsentAt: Date | null;
  readonly healthDataConsentPolicyVersion: string | null;
}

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
          profile: { create: this.toStoredNeedsColumns(data.storedNeeds) },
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

  public async updateStoredNeeds(
    userId: string,
    storedNeeds: StoredAccessibilityNeeds | null,
  ): Promise<UserAccount | null> {
    const columns = this.toStoredNeedsColumns(storedNeeds);
    try {
      const user = await this.prismaClient.user.update({
        where: { id: userId },
        data: { profile: { upsert: { create: columns, update: columns } } },
        include: { profile: true },
      });
      return this.toDomain(user);
    } catch (error: unknown) {
      if (this.isMissingRecord(error)) {
        return null;
      }

      throw error;
    }
  }

  public async updatePasswordHash(userId: string, passwordHash: string): Promise<boolean> {
    const result = await this.prismaClient.user.updateMany({
      where: { id: userId },
      data: { passwordHash },
    });
    return result.count > 0;
  }

  public async delete(userId: string): Promise<DeletedAccountData | null> {
    return this.prismaClient.$transaction(
      async (transaction: Prisma.TransactionClient): Promise<DeletedAccountData | null> => {
        const evidence = await transaction.obstacleEvidence.findMany({
          where: { obstacle: { authorId: userId } },
          select: { imageUrl: true },
        });
        const result = await transaction.user.deleteMany({ where: { id: userId } });
        if (result.count === 0) {
          return null;
        }
        return {
          evidenceImageUrls: evidence.map(
            (item: { readonly imageUrl: string }): string => item.imageUrl,
          ),
        };
      },
    );
  }

  private toStoredNeedsColumns(
    storedNeeds: StoredAccessibilityNeeds | null,
  ): StoredNeedsColumns {
    if (storedNeeds === null) {
      return {
        accessibilityProfiles: [],
        healthDataConsentAt: null,
        healthDataConsentPolicyVersion: null,
      };
    }

    return {
      accessibilityProfiles: storedNeeds.needs.profiles.map(
        (profile: UserAccessibilityProfileType): PrismaAccessibilityProfileType =>
          this.toPrismaProfile(profile),
      ),
      healthDataConsentAt: storedNeeds.consent.grantedAt,
      healthDataConsentPolicyVersion: storedNeeds.consent.policyVersion,
    };
  }

  private toDomain(user: UserWithProfile): UserAccount {
    return new UserAccount({
      id: user.id,
      email: user.email,
      displayName: user.displayName,
      passwordHash: user.passwordHash,
      storedNeeds: user.profile === null ? null : this.toStoredNeeds(user.profile),
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    });
  }

  private toStoredNeeds(columns: StoredNeedsColumns): StoredAccessibilityNeeds | null {
    if (
      columns.accessibilityProfiles.length === 0 ||
      columns.healthDataConsentAt === null ||
      columns.healthDataConsentPolicyVersion === null
    ) {
      return null;
    }

    return {
      needs: AccessibilityNeeds.of(
        columns.accessibilityProfiles.map(
          (profile: PrismaAccessibilityProfileType): UserAccessibilityProfileType =>
            this.toDomainProfile(profile),
        ),
      ),
      consent: {
        grantedAt: columns.healthDataConsentAt,
        policyVersion: columns.healthDataConsentPolicyVersion,
      },
    };
  }

  private isMissingRecord(error: unknown): boolean {
    return (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2025"
    );
  }

  private toPrismaProfile(
    profile: UserAccessibilityProfileType,
  ): PrismaAccessibilityProfileType {
    const profileMapping: Readonly<
      Record<UserAccessibilityProfileType, PrismaAccessibilityProfileType>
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
  ): UserAccessibilityProfileType {
    const profileMapping: Readonly<
      Record<PrismaAccessibilityProfileType, UserAccessibilityProfileType>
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
