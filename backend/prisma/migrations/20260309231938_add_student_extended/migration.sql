-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "StudentStatus" ADD VALUE 'Inactive';
ALTER TYPE "StudentStatus" ADD VALUE 'Suspended';

-- AlterTable
ALTER TABLE "students" ADD COLUMN     "academic_year_id" INTEGER,
ADD COLUMN     "created_by" INTEGER;

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "nationality" VARCHAR(50);

-- CreateTable
CREATE TABLE "emergency_contacts" (
    "contact_id" SERIAL NOT NULL,
    "student_id" INTEGER NOT NULL,
    "full_name" VARCHAR(100) NOT NULL,
    "relationship" VARCHAR(50) NOT NULL,
    "phone" VARCHAR(20) NOT NULL,
    "email" VARCHAR(100),
    "address" TEXT,
    "is_primary" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "emergency_contacts_pkey" PRIMARY KEY ("contact_id")
);

-- CreateTable
CREATE TABLE "student_health" (
    "health_id" SERIAL NOT NULL,
    "student_id" INTEGER NOT NULL,
    "blood_type" VARCHAR(5),
    "allergies" TEXT,
    "medical_conditions" TEXT,
    "medications" JSONB,
    "doctor_name" VARCHAR(100),
    "doctor_phone" VARCHAR(20),
    "insurance_provider" VARCHAR(100),
    "insurance_policy_number" VARCHAR(50),
    "activity_restrictions" TEXT,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "student_health_pkey" PRIMARY KEY ("health_id")
);

-- CreateIndex
CREATE UNIQUE INDEX "student_health_student_id_key" ON "student_health"("student_id");

-- AddForeignKey
ALTER TABLE "students" ADD CONSTRAINT "students_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("user_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "students" ADD CONSTRAINT "students_academic_year_id_fkey" FOREIGN KEY ("academic_year_id") REFERENCES "academic_years"("academic_year_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "emergency_contacts" ADD CONSTRAINT "emergency_contacts_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "students"("student_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_health" ADD CONSTRAINT "student_health_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "students"("student_id") ON DELETE CASCADE ON UPDATE CASCADE;
