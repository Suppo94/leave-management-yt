"use client";

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { format } from "date-fns";
import { Holiday } from "@prisma/client";
import { Button } from "@/components/ui/button";
import { HiTrash } from "react-icons/hi2";
import toast from "react-hot-toast";
import { useRouter } from "next/navigation";
import { useState } from "react";

type Props = {
  holidays: Holiday[];
};

const HolidaysTable = ({ holidays }: Props) => {
  const router = useRouter();
  const [deleting, setDeleting] = useState<string | null>(null);

  const handleDelete = async (id: string) => {
    if (!confirm("Are you sure you want to delete this holiday?")) {
      return;
    }

    setDeleting(id);
    try {
      const res = await fetch(`/api/holiday/${id}`, {
        method: "DELETE",
      });

      if (res.ok) {
        toast.success("Holiday deleted successfully");
        router.refresh();
      } else {
        const error = await res.text();
        toast.error(`Error: ${error}`);
      }
    } catch (error) {
      console.error("Error deleting holiday:", error);
      toast.error("An error occurred");
    } finally {
      setDeleting(null);
    }
  };

  return (
    <div className="rounded-md border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Date</TableHead>
            <TableHead>Name</TableHead>
            <TableHead>Country</TableHead>
            <TableHead>Recurring</TableHead>
            <TableHead className="text-right">Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {holidays.length === 0 ? (
            <TableRow>
              <TableCell colSpan={5} className="text-center text-muted-foreground">
                No holidays found
              </TableCell>
            </TableRow>
          ) : (
            holidays.map((holiday) => (
              <TableRow key={holiday.id}>
                <TableCell>{format(new Date(holiday.date), "PPP")}</TableCell>
                <TableCell className="font-medium">{holiday.name}</TableCell>
                <TableCell>{holiday.country}</TableCell>
                <TableCell>{holiday.isRecurring ? "Yes" : "No"}</TableCell>
                <TableCell className="text-right">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => handleDelete(holiday.id)}
                    disabled={deleting === holiday.id}
                  >
                    <HiTrash className="h-4 w-4 text-red-500" />
                  </Button>
                </TableCell>
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>
    </div>
  );
};

export default HolidaysTable;

