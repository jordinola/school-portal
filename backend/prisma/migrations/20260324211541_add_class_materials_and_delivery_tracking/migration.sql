-- CreateEnum
CREATE TYPE "MaterialDeliveryStatus" AS ENUM ('Pending', 'PartiallyDelivered', 'Delivered');

-- CreateTable
CREATE TABLE "class_materials" (
    "id" SERIAL NOT NULL,
    "class_id" INTEGER NOT NULL,
    "name" VARCHAR(300) NOT NULL,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "class_materials_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "student_material_deliveries" (
    "id" SERIAL NOT NULL,
    "class_material_id" INTEGER NOT NULL,
    "enrollment_id" INTEGER NOT NULL,
    "status" "MaterialDeliveryStatus" NOT NULL DEFAULT 'Pending',
    "updated_at" TIMESTAMP(3) NOT NULL,
    "updated_by" INTEGER NOT NULL,

    CONSTRAINT "student_material_deliveries_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "student_material_deliveries_class_material_id_enrollment_id_key" ON "student_material_deliveries"("class_material_id", "enrollment_id");

-- AddForeignKey
ALTER TABLE "class_materials" ADD CONSTRAINT "class_materials_class_id_fkey" FOREIGN KEY ("class_id") REFERENCES "classes"("class_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_material_deliveries" ADD CONSTRAINT "student_material_deliveries_class_material_id_fkey" FOREIGN KEY ("class_material_id") REFERENCES "class_materials"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_material_deliveries" ADD CONSTRAINT "student_material_deliveries_enrollment_id_fkey" FOREIGN KEY ("enrollment_id") REFERENCES "enrollments"("enrollment_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_material_deliveries" ADD CONSTRAINT "student_material_deliveries_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "users"("user_id") ON DELETE RESTRICT ON UPDATE CASCADE;
