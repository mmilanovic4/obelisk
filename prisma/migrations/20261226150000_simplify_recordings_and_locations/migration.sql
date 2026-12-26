BEGIN;

-- Dropping the columns would silently drop this constraint as well.
ALTER TABLE "ActivityRecording" DROP CONSTRAINT "ActivityRecording_heart_rate_check";

-- AlterTable
ALTER TABLE "ActivityRecording" DROP COLUMN "maximumHeartRate",
DROP COLUMN "minimumHeartRate";

ALTER TABLE "ActivityRecording"
    ADD CONSTRAINT "ActivityRecording_heart_rate_check" CHECK ("averageHeartRate" BETWEEN 20 AND 260);

-- AlterTable
ALTER TABLE "Location" DROP COLUMN "address",
DROP COLUMN "notes";

COMMIT;
