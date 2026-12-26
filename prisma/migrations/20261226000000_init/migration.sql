-- Prisma does not wrap migrations in a transaction. With this one, a failure
-- leaves the database empty instead of half created.
BEGIN;

-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "MeasurementSystem" AS ENUM ('METRIC', 'IMPERIAL');

-- CreateEnum
CREATE TYPE "DateFormat" AS ENUM ('DMY_DOT', 'DMY_SLASH', 'MDY_SLASH', 'YMD_DASH');

-- CreateEnum
CREATE TYPE "TimeFormat" AS ENUM ('H24', 'H12');

-- CreateTable
CREATE TABLE "User" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "emailVerified" BOOLEAN NOT NULL DEFAULT false,
    "image" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Session" (
    "id" UUID NOT NULL,
    "idUser" UUID NOT NULL,
    "token" TEXT NOT NULL,
    "expiresAt" TIMESTAMPTZ(3) NOT NULL,
    "ipAddress" TEXT,
    "userAgent" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Session_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Account" (
    "id" UUID NOT NULL,
    "idUser" UUID NOT NULL,
    "accountId" TEXT NOT NULL,
    "providerId" TEXT NOT NULL,
    "accessToken" TEXT,
    "refreshToken" TEXT,
    "idToken" TEXT,
    "accessTokenExpiresAt" TIMESTAMPTZ(3),
    "refreshTokenExpiresAt" TIMESTAMPTZ(3),
    "scope" TEXT,
    "password" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Account_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Verification" (
    "id" UUID NOT NULL,
    "identifier" TEXT NOT NULL,
    "value" TEXT NOT NULL,
    "expiresAt" TIMESTAMPTZ(3) NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Verification_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Passkey" (
    "id" UUID NOT NULL,
    "idUser" UUID NOT NULL,
    "name" TEXT,
    "publicKey" TEXT NOT NULL,
    "credentialID" TEXT NOT NULL,
    "counter" INTEGER NOT NULL,
    "deviceType" TEXT NOT NULL,
    "backedUp" BOOLEAN NOT NULL,
    "transports" TEXT,
    "aaguid" TEXT,
    "createdAt" TIMESTAMPTZ(3) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Passkey_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SetupCredential" (
    "id" UUID NOT NULL,
    "idUser" UUID NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "expiresAt" TIMESTAMPTZ(3) NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SetupCredential_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "UserPreferences" (
    "id" UUID NOT NULL,
    "idUser" UUID NOT NULL,
    "measurementSystem" "MeasurementSystem" NOT NULL DEFAULT 'METRIC',
    "dateFormat" "DateFormat" NOT NULL DEFAULT 'DMY_DOT',
    "timeFormat" "TimeFormat" NOT NULL DEFAULT 'H24',
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "UserPreferences_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Sport" (
    "id" UUID NOT NULL,
    "idUser" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "usesDistance" BOOLEAN NOT NULL DEFAULT true,
    "usesExercises" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "Sport_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Exercise" (
    "id" UUID NOT NULL,
    "idUser" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "Exercise_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Location" (
    "id" UUID NOT NULL,
    "idUser" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "address" TEXT,
    "notes" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "Location_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Device" (
    "id" UUID NOT NULL,
    "idUser" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "manufacturer" TEXT,
    "model" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "Device_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Activity" (
    "id" UUID NOT NULL,
    "idUser" UUID NOT NULL,
    "idSport" UUID NOT NULL,
    "idLocation" UUID,
    "name" TEXT,
    "date" DATE NOT NULL,
    "startedAt" TIMESTAMPTZ(3),
    "endedAt" TIMESTAMPTZ(3),
    "timezone" TEXT,
    "duration" INTEGER,
    "distance" DECIMAL(10,2),
    "notes" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "Activity_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ActivityExercise" (
    "id" UUID NOT NULL,
    "idUser" UUID NOT NULL,
    "idActivity" UUID NOT NULL,
    "idExercise" UUID NOT NULL,
    "position" INTEGER NOT NULL,
    "notes" TEXT,

    CONSTRAINT "ActivityExercise_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ActivityExerciseSet" (
    "id" UUID NOT NULL,
    "idActivityExercise" UUID NOT NULL,
    "position" INTEGER NOT NULL,
    "reps" INTEGER NOT NULL,
    "weight" DECIMAL(8,4),

    CONSTRAINT "ActivityExerciseSet_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ActivityRecording" (
    "id" UUID NOT NULL,
    "idUser" UUID NOT NULL,
    "idActivity" UUID NOT NULL,
    "idDevice" UUID NOT NULL,
    "startedAt" TIMESTAMPTZ(3),
    "endedAt" TIMESTAMPTZ(3),
    "duration" INTEGER,
    "calories" INTEGER,
    "averageHeartRate" INTEGER,
    "maximumHeartRate" INTEGER,
    "minimumHeartRate" INTEGER,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "ActivityRecording_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Submission" (
    "id" UUID NOT NULL,
    "idUser" UUID NOT NULL,
    "contentHash" TEXT NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Submission_pkey" PRIMARY KEY ("idUser","id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE UNIQUE INDEX "Session_token_key" ON "Session"("token");

-- CreateIndex
CREATE INDEX "Session_idUser_idx" ON "Session"("idUser");

-- CreateIndex
CREATE INDEX "Account_idUser_idx" ON "Account"("idUser");

-- CreateIndex
CREATE INDEX "Verification_identifier_idx" ON "Verification"("identifier");

-- CreateIndex
CREATE UNIQUE INDEX "Passkey_credentialID_key" ON "Passkey"("credentialID");

-- CreateIndex
CREATE INDEX "Passkey_idUser_idx" ON "Passkey"("idUser");

-- CreateIndex
CREATE UNIQUE INDEX "SetupCredential_idUser_key" ON "SetupCredential"("idUser");

-- CreateIndex
CREATE UNIQUE INDEX "SetupCredential_tokenHash_key" ON "SetupCredential"("tokenHash");

-- CreateIndex
CREATE UNIQUE INDEX "UserPreferences_idUser_key" ON "UserPreferences"("idUser");

-- CreateIndex
CREATE UNIQUE INDEX "Sport_idUser_slug_key" ON "Sport"("idUser", "slug");

-- CreateIndex
CREATE UNIQUE INDEX "Sport_id_idUser_key" ON "Sport"("id", "idUser");

-- CreateIndex
CREATE UNIQUE INDEX "Exercise_idUser_slug_key" ON "Exercise"("idUser", "slug");

-- CreateIndex
CREATE UNIQUE INDEX "Exercise_id_idUser_key" ON "Exercise"("id", "idUser");

-- CreateIndex
CREATE UNIQUE INDEX "Location_idUser_slug_key" ON "Location"("idUser", "slug");

-- CreateIndex
CREATE UNIQUE INDEX "Location_id_idUser_key" ON "Location"("id", "idUser");

-- CreateIndex
CREATE UNIQUE INDEX "Device_idUser_slug_key" ON "Device"("idUser", "slug");

-- CreateIndex
CREATE UNIQUE INDEX "Device_id_idUser_key" ON "Device"("id", "idUser");

-- CreateIndex
CREATE INDEX "Activity_idUser_date_idx" ON "Activity"("idUser", "date" DESC);

-- CreateIndex
CREATE INDEX "Activity_idSport_idx" ON "Activity"("idSport");

-- CreateIndex
CREATE INDEX "Activity_idLocation_idx" ON "Activity"("idLocation");

-- CreateIndex
CREATE UNIQUE INDEX "Activity_id_idUser_key" ON "Activity"("id", "idUser");

-- CreateIndex
CREATE INDEX "ActivityExercise_idExercise_idx" ON "ActivityExercise"("idExercise");

-- CreateIndex
CREATE UNIQUE INDEX "ActivityExercise_idActivity_position_key" ON "ActivityExercise"("idActivity", "position");

-- CreateIndex
CREATE UNIQUE INDEX "ActivityExerciseSet_idActivityExercise_position_key" ON "ActivityExerciseSet"("idActivityExercise", "position");

-- CreateIndex
CREATE INDEX "ActivityRecording_idActivity_idx" ON "ActivityRecording"("idActivity");

-- CreateIndex
CREATE INDEX "ActivityRecording_idDevice_idx" ON "ActivityRecording"("idDevice");

-- AddForeignKey
ALTER TABLE "Session" ADD CONSTRAINT "Session_idUser_fkey" FOREIGN KEY ("idUser") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Account" ADD CONSTRAINT "Account_idUser_fkey" FOREIGN KEY ("idUser") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Passkey" ADD CONSTRAINT "Passkey_idUser_fkey" FOREIGN KEY ("idUser") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SetupCredential" ADD CONSTRAINT "SetupCredential_idUser_fkey" FOREIGN KEY ("idUser") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UserPreferences" ADD CONSTRAINT "UserPreferences_idUser_fkey" FOREIGN KEY ("idUser") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Sport" ADD CONSTRAINT "Sport_idUser_fkey" FOREIGN KEY ("idUser") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Exercise" ADD CONSTRAINT "Exercise_idUser_fkey" FOREIGN KEY ("idUser") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Location" ADD CONSTRAINT "Location_idUser_fkey" FOREIGN KEY ("idUser") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Device" ADD CONSTRAINT "Device_idUser_fkey" FOREIGN KEY ("idUser") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Activity" ADD CONSTRAINT "Activity_idUser_fkey" FOREIGN KEY ("idUser") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Activity" ADD CONSTRAINT "Activity_idSport_idUser_fkey" FOREIGN KEY ("idSport", "idUser") REFERENCES "Sport"("id", "idUser") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Activity" ADD CONSTRAINT "Activity_idLocation_idUser_fkey" FOREIGN KEY ("idLocation", "idUser") REFERENCES "Location"("id", "idUser") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ActivityExercise" ADD CONSTRAINT "ActivityExercise_idActivity_idUser_fkey" FOREIGN KEY ("idActivity", "idUser") REFERENCES "Activity"("id", "idUser") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ActivityExercise" ADD CONSTRAINT "ActivityExercise_idExercise_idUser_fkey" FOREIGN KEY ("idExercise", "idUser") REFERENCES "Exercise"("id", "idUser") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ActivityExerciseSet" ADD CONSTRAINT "ActivityExerciseSet_idActivityExercise_fkey" FOREIGN KEY ("idActivityExercise") REFERENCES "ActivityExercise"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ActivityRecording" ADD CONSTRAINT "ActivityRecording_idActivity_idUser_fkey" FOREIGN KEY ("idActivity", "idUser") REFERENCES "Activity"("id", "idUser") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ActivityRecording" ADD CONSTRAINT "ActivityRecording_idDevice_idUser_fkey" FOREIGN KEY ("idDevice", "idUser") REFERENCES "Device"("id", "idUser") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Submission" ADD CONSTRAINT "Submission_idUser_fkey" FOREIGN KEY ("idUser") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- Constraints that Prisma cannot express. The upper bounds match the
-- application's and also exclude NaN, which PostgreSQL sorts above all numbers.
ALTER TABLE "Activity"
    ADD CONSTRAINT "Activity_duration_check" CHECK ("duration" BETWEEN 1 AND 604800),
    ADD CONSTRAINT "Activity_distance_check" CHECK ("distance" BETWEEN 0.01 AND 10000000),
    ADD CONSTRAINT "Activity_time_order_check" CHECK ("endedAt" > "startedAt"),
    ADD CONSTRAINT "Activity_timezone_check" CHECK (
        "timezone" IS NOT NULL OR ("startedAt" IS NULL AND "endedAt" IS NULL)
    );

ALTER TABLE "ActivityExercise"
    ADD CONSTRAINT "ActivityExercise_position_check" CHECK ("position" >= 0);

ALTER TABLE "ActivityExerciseSet"
    ADD CONSTRAINT "ActivityExerciseSet_position_check" CHECK ("position" >= 0),
    ADD CONSTRAINT "ActivityExerciseSet_reps_check" CHECK ("reps" BETWEEN 1 AND 10000),
    ADD CONSTRAINT "ActivityExerciseSet_weight_check" CHECK ("weight" BETWEEN 0 AND 2000);

ALTER TABLE "ActivityRecording"
    ADD CONSTRAINT "ActivityRecording_duration_check" CHECK ("duration" BETWEEN 1 AND 604800),
    ADD CONSTRAINT "ActivityRecording_time_order_check" CHECK ("endedAt" > "startedAt"),
    ADD CONSTRAINT "ActivityRecording_calories_check" CHECK ("calories" BETWEEN 0 AND 100000),
    ADD CONSTRAINT "ActivityRecording_heart_rate_check" CHECK (
        "minimumHeartRate" BETWEEN 20 AND 260
        AND "averageHeartRate" BETWEEN 20 AND 260
        AND "maximumHeartRate" BETWEEN 20 AND 260
        AND "minimumHeartRate" <= "averageHeartRate"
        AND "averageHeartRate" <= "maximumHeartRate"
        AND "minimumHeartRate" <= "maximumHeartRate"
    );

COMMIT;
