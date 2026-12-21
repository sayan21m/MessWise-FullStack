-- AlterTable
ALTER TABLE "MessMembership" ALTER COLUMN "updated_at" DROP DEFAULT;

-- CreateTable
CREATE TABLE "MealRecord" (
    "meal_id" SERIAL NOT NULL,
    "mess_id" TEXT NOT NULL,
    "user_id" INTEGER NOT NULL,
    "meal_count" INTEGER NOT NULL,
    "record_date" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MealRecord_pkey" PRIMARY KEY ("meal_id")
);

-- CreateIndex
CREATE INDEX "MealRecord_mess_id_idx" ON "MealRecord"("mess_id");

-- CreateIndex
CREATE INDEX "MealRecord_user_id_idx" ON "MealRecord"("user_id");

-- CreateIndex
CREATE INDEX "MealRecord_mess_id_meal_id_idx" ON "MealRecord"("mess_id", "meal_id");

-- AddForeignKey
ALTER TABLE "MealRecord" ADD CONSTRAINT "MealRecord_mess_id_fkey" FOREIGN KEY ("mess_id") REFERENCES "Mess"("mess_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MealRecord" ADD CONSTRAINT "MealRecord_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "User"("user_id") ON DELETE CASCADE ON UPDATE CASCADE;
