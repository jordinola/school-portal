-- AlterTable
ALTER TABLE "assignments" ADD COLUMN     "class_session_id" INTEGER;

-- AlterTable
ALTER TABLE "course_materials" ADD COLUMN     "class_session_id" INTEGER;

-- CreateTable
CREATE TABLE "class_sessions" (
    "class_session_id" SERIAL NOT NULL,
    "schedule_slot_id" INTEGER NOT NULL,
    "date" DATE NOT NULL,
    "topic" VARCHAR(300),
    "notes" TEXT,
    "created_by" INTEGER NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "class_sessions_pkey" PRIMARY KEY ("class_session_id")
);

-- CreateIndex
CREATE UNIQUE INDEX "class_sessions_schedule_slot_id_date_key" ON "class_sessions"("schedule_slot_id", "date");

-- AddForeignKey
ALTER TABLE "class_sessions" ADD CONSTRAINT "class_sessions_schedule_slot_id_fkey" FOREIGN KEY ("schedule_slot_id") REFERENCES "schedule_slots"("schedule_slot_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "class_sessions" ADD CONSTRAINT "class_sessions_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("user_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "assignments" ADD CONSTRAINT "assignments_class_session_id_fkey" FOREIGN KEY ("class_session_id") REFERENCES "class_sessions"("class_session_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "course_materials" ADD CONSTRAINT "course_materials_class_session_id_fkey" FOREIGN KEY ("class_session_id") REFERENCES "class_sessions"("class_session_id") ON DELETE SET NULL ON UPDATE CASCADE;
