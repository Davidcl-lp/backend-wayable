-- A person can combine several accessibility profiles. Existing accounts keep
-- their single profile as a one-element list.
ALTER TABLE "UserProfile" ADD COLUMN "accessibilityProfiles" "AccessibilityProfileType"[];

UPDATE "UserProfile" SET "accessibilityProfiles" = ARRAY["accessibilityProfile"];

ALTER TABLE "UserProfile" ALTER COLUMN "accessibilityProfiles" SET NOT NULL;

ALTER TABLE "UserProfile" DROP COLUMN "accessibilityProfile";
