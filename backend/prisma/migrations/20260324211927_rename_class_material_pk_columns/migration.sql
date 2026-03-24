/*
  Warnings:

  - The primary key for the `class_materials` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - You are about to drop the column `id` on the `class_materials` table. All the data in the column will be lost.
  - The primary key for the `student_material_deliveries` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - You are about to drop the column `id` on the `student_material_deliveries` table. All the data in the column will be lost.

*/
-- DropForeignKey
ALTER TABLE "student_material_deliveries" DROP CONSTRAINT "student_material_deliveries_class_material_id_fkey";

-- AlterTable
ALTER TABLE "class_materials" DROP CONSTRAINT "class_materials_pkey",
DROP COLUMN "id",
ADD COLUMN     "class_material_id" SERIAL NOT NULL,
ADD CONSTRAINT "class_materials_pkey" PRIMARY KEY ("class_material_id");

-- AlterTable
ALTER TABLE "student_material_deliveries" DROP CONSTRAINT "student_material_deliveries_pkey",
DROP COLUMN "id",
ADD COLUMN     "student_material_delivery_id" SERIAL NOT NULL,
ADD CONSTRAINT "student_material_deliveries_pkey" PRIMARY KEY ("student_material_delivery_id");

-- AddForeignKey
ALTER TABLE "student_material_deliveries" ADD CONSTRAINT "student_material_deliveries_class_material_id_fkey" FOREIGN KEY ("class_material_id") REFERENCES "class_materials"("class_material_id") ON DELETE CASCADE ON UPDATE CASCADE;
