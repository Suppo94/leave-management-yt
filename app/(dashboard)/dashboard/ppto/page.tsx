import { getCurrentUser } from "@/lib/session";
import { redirect } from "next/navigation";
import prisma from "@/lib/prisma";
import PPTOTable from "./PPTOTable";
import AddPPTO from "./AddPPTO";

export default async function PTOPPage() {
  const loggedInUser = await getCurrentUser();
  
  if (!loggedInUser || !loggedInUser.role || !["ADMIN", "HR_MANAGER", "SUPER_ADMIN"].includes(loggedInUser.role)) {
    redirect("/portal");
  }

  // Get all users with PPTO enabled
  const users = await prisma.user.findMany({
    where: {
      pptoEnabled: true
    },
    include: {
      balances: {
        where: {
          year: new Date().getFullYear().toString()
        }
      }
    }
  });

  return (
    <div className="container mx-auto py-8">
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-3xl font-bold">PPTO Management</h1>
        <AddPPTO />
      </div>
      
      <PPTOTable users={users} />
    </div>
  );
}

