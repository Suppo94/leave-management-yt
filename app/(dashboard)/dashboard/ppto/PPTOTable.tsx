"use client";

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { User } from "@prisma/client";

type Props = {
  users: (User & {
    balances: Array<{
      pptoAdded: number | null;
    }>;
  })[];
};

const PPTOTable = ({ users }: Props) => {
  return (
    <div className="rounded-md border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Name</TableHead>
            <TableHead>Email</TableHead>
            <TableHead>PPTO Added (Current Year)</TableHead>
            <TableHead>Status</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {users.length === 0 ? (
            <TableRow>
              <TableCell colSpan={4} className="text-center text-muted-foreground">
                No users with PPTO enabled
              </TableCell>
            </TableRow>
          ) : (
            users.map((user) => {
              const currentYearBalance = user.balances[0];
              const pptoAdded = currentYearBalance?.pptoAdded || 0;
              const isMaxReached = pptoAdded >= 5;

              return (
                <TableRow key={user.id}>
                  <TableCell className="font-medium">{user.name}</TableCell>
                  <TableCell>{user.email}</TableCell>
                  <TableCell>
                    <span className={isMaxReached ? "text-red-500 font-bold" : ""}>
                      {pptoAdded} / 5 days
                    </span>
                  </TableCell>
                  <TableCell>
                    {isMaxReached ? (
                      <span className="text-red-500">Max Reached</span>
                    ) : (
                      <span className="text-green-500">Available</span>
                    )}
                  </TableCell>
                </TableRow>
              );
            })
          )}
        </TableBody>
      </Table>
    </div>
  );
};

export default PPTOTable;

