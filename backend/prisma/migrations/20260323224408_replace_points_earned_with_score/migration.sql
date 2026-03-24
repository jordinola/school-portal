/*
  Warnings:

  - You are about to drop the column `points_earned` on the `grades` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "grades" DROP COLUMN "points_earned",
ADD COLUMN     "score" TEXT;
