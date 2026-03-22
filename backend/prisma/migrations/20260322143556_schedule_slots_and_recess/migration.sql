/*
  Warnings:

  - You are about to drop the column `end_time` on the `classes` table. All the data in the column will be lost.
  - You are about to drop the column `room_number` on the `classes` table. All the data in the column will be lost.
  - You are about to drop the column `schedule_days` on the `classes` table. All the data in the column will be lost.
  - You are about to drop the column `start_time` on the `classes` table. All the data in the column will be lost.
  - Made the column `section_id` on table `classes` required. This step will fail if there are existing NULL values in that column.

*/
-- CreateEnum
CREATE TYPE "DayOfWeek" AS ENUM ('Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday');

-- DropForeignKey
ALTER TABLE "classes" DROP CONSTRAINT "classes_section_id_fkey";

-- AlterTable
ALTER TABLE "classes" DROP COLUMN "end_time",
DROP COLUMN "room_number",
DROP COLUMN "schedule_days",
DROP COLUMN "start_time",
ALTER COLUMN "section_id" SET NOT NULL;

-- AlterTable
ALTER TABLE "school_levels" ADD COLUMN     "recess_end_time" VARCHAR(5),
ADD COLUMN     "recess_start_time" VARCHAR(5);

-- CreateTable
CREATE TABLE "schedule_slots" (
    "schedule_slot_id" SERIAL NOT NULL,
    "class_id" INTEGER NOT NULL,
    "day_of_week" "DayOfWeek" NOT NULL,
    "start_time" VARCHAR(5) NOT NULL,
    "end_time" VARCHAR(5) NOT NULL,
    "room_number" VARCHAR(20),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "schedule_slots_pkey" PRIMARY KEY ("schedule_slot_id")
);

-- CreateIndex
CREATE UNIQUE INDEX "schedule_slots_class_id_day_of_week_key" ON "schedule_slots"("class_id", "day_of_week");

-- AddForeignKey
ALTER TABLE "classes" ADD CONSTRAINT "classes_section_id_fkey" FOREIGN KEY ("section_id") REFERENCES "sections"("section_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "schedule_slots" ADD CONSTRAINT "schedule_slots_class_id_fkey" FOREIGN KEY ("class_id") REFERENCES "classes"("class_id") ON DELETE CASCADE ON UPDATE CASCADE;
