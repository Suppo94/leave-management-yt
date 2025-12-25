import { getCurrentUser } from "@/lib/session";
import { redirect } from "next/navigation";
import prisma from "@/lib/prisma";
import HolidaysTable from "./HolidaysTable";
import AddHoliday from "./AddHoliday";
import ImportHolidays from "./ImportHolidays";

export default async function HolidaysPage() {
  const loggedInUser = await getCurrentUser();
  
  if (!loggedInUser || !loggedInUser.role || !["ADMIN", "HR_MANAGER", "SUPER_ADMIN"].includes(loggedInUser.role)) {
    redirect("/portal");
  }

  const currentYear = new Date().getFullYear();
  const holidays = await prisma.holiday.findMany({
    where: {
      country: "Egypt",
      date: {
        gte: new Date(`${currentYear}-01-01`),
        lte: new Date(`${currentYear}-12-31`)
      }
    },
    orderBy: { date: "asc" }
  });

  return (
    <div className="container mx-auto py-8">
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-3xl font-bold">Holiday Management</h1>
        <div className="flex gap-2">
          <ImportHolidays />
          <AddHoliday />
        </div>
      </div>
      
      <HolidaysTable holidays={holidays} />
    </div>
  );
}

