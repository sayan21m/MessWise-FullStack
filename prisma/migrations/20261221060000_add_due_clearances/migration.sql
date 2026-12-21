-- CreateTable
CREATE TABLE "DueClearance" (
    "clearance_id" SERIAL NOT NULL,
    "mess_id" TEXT NOT NULL,
    "user_id" INTEGER NOT NULL,
    "cleared_by" INTEGER NOT NULL,
    "month" TEXT NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DueClearance_pkey" PRIMARY KEY ("clearance_id")
);

-- CreateIndex
CREATE INDEX "DueClearance_mess_id_user_id_month_idx" ON "DueClearance"("mess_id", "user_id", "month");

-- AddForeignKey
ALTER TABLE "DueClearance" ADD CONSTRAINT "DueClearance_mess_id_fkey" FOREIGN KEY ("mess_id") REFERENCES "Mess"("mess_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DueClearance" ADD CONSTRAINT "DueClearance_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "User"("user_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DueClearance" ADD CONSTRAINT "DueClearance_cleared_by_fkey" FOREIGN KEY ("cleared_by") REFERENCES "User"("user_id") ON DELETE RESTRICT ON UPDATE CASCADE;
