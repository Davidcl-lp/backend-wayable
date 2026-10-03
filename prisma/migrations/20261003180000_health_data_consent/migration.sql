-- Accessibility needs reveal a disability (health data, article 9 GDPR) and
-- may only be stored with explicit, recorded consent.
ALTER TABLE "UserProfile" ADD COLUMN "healthDataConsentAt" TIMESTAMP(3);
ALTER TABLE "UserProfile" ADD COLUMN "healthDataConsentPolicyVersion" TEXT;

-- Needs saved before consent was recorded cannot prove a lawful basis, so
-- they are removed; people can save them again with explicit consent.
UPDATE "UserProfile" SET "accessibilityProfiles" = ARRAY[]::"AccessibilityProfileType"[];
