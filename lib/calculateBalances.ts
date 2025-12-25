/**
 * Legacy balance calculation function
 * DEPRECATED: Use BalanceService.applyLeaveImpact() instead
 * Kept for backward compatibility during migration
 */

import { Balances } from "@prisma/client";
import prisma from "./prisma";

export default async function calculateAndUpdateBalances(
  email: string,
  year: string,
  type: string,
  days: number
): Promise<void> {
  const balance = await prisma.balances.findFirst({
    where: {
      email,
      year,
    },
  });

  if (!balance) {
    throw new Error("Balance not found for the specified user and year");
  }

  let balanceUpdate: Partial<Balances> = {};

  // Map old type names to new type names
  const typeMapping: Record<string, string> = {
    "ANNUAL": "PTO",
    "FAMILY": "Bereavement Leave",
    "HEALTH": "Sick Leave",
    "MATERNITY": "Maternity Leave",
    "PATERNITY": "Paternity Leave",
    "STUDY": "Study Leave",
    "UNPAID": "Unpaid"
  };

  const mappedType = typeMapping[type] || type;

  switch (mappedType) {
    case "PTO":
    case "ANNUAL":
      balanceUpdate = {
        annualUsed: (balance.annualUsed as number) + days,
        annualAvailable:
          (balance.annualCredit as number) -
          ((balance.annualUsed as number) + days),
      };
      break;
    case "Bereavement Leave":
    case "FAMILY":
      balanceUpdate = {
        bereavementUsed: (balance.bereavementUsed as number) + days,
        bereavementAvailable:
          (balance.bereavementCredit as number) -
          ((balance.bereavementUsed as number) + days),
      };
      break;
    case "Sick Leave":
    case "HEALTH":
      balanceUpdate = {
        sickUsed: (balance.sickUsed as number) + days,
        sickAvailable:
          (balance.sickCredit as number) -
          ((balance.sickUsed as number) + days),
      };
      break;
    case "Maternity Leave":
    case "MATERNITY":
      balanceUpdate = {
        maternityUsed: (balance.maternityUsed as number) + days,
        maternityAvailable:
          (balance.maternityCredit as number) -
          ((balance.maternityUsed as number) + days),
      };
      break;
    case "Paternity Leave":
    case "PATERNITY":
      balanceUpdate = {
        paternityUsed: (balance.paternityUsed as number) + days,
        paternityAvailable:
          (balance.paternityCredit as number) -
          ((balance.paternityUsed as number) + days),
      };
      break;
    case "Study Leave":
    case "STUDY":
      balanceUpdate = {
        studyUsed: (balance.studyUsed as number) + days,
        studyAvailable:
          (balance.studyCredit as number) -
          ((balance.studyUsed as number) + days),
      };
      break;
    case "Unpaid":
    case "UNPAID":
      balanceUpdate = {
        unpaidUsed: (balance.unpaidUsed as number) + days,
      };
      break;
    default:
      throw new Error(`Unsupported leave type: ${type}`);
  }

  await prisma.balances.update({
    where: { id: balance.id },
    data: balanceUpdate,
  });
}
