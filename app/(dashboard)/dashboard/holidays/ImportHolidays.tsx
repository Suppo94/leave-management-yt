"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import DialogWrapper from "@/components/Common/DialogWrapper";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import toast from "react-hot-toast";
import { useRouter } from "next/navigation";
import { HiArrowDownTray } from "react-icons/hi2";

const ImportHolidays = () => {
  const [open, setOpen] = useState(false);
  const [year, setYear] = useState(new Date().getFullYear().toString());
  const [importing, setImporting] = useState(false);
  const router = useRouter();

  async function handleImport() {
    setImporting(true);
    try {
      const res = await fetch("/api/holiday/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ year: parseInt(year) }),
      });

      const data = await res.json();

      if (res.ok) {
        toast.success(`Imported ${data.imported} holidays successfully`);
        if (data.errors > 0) {
          toast(`Some holidays could not be imported: ${data.errors}`, {
            icon: "⚠️",
          });
        }
        setOpen(false);
        router.refresh();
      } else {
        toast.error(data.error || "Error importing holidays");
      }
    } catch (error) {
      console.error("Error importing holidays:", error);
      toast.error("An error occurred");
    } finally {
      setImporting(false);
    }
  }

  return (
    <DialogWrapper
      btnTitle="Import Holidays"
      title="Import Holidays from API"
      descr="Import public holidays for a specific year"
      isBtn={true}
      open={open}
      setOpen={() => setOpen(!open)}
      icon={HiArrowDownTray}
    >
      <div className="space-y-4">
        <div>
          <Label htmlFor="year">Year</Label>
          <Input
            id="year"
            type="number"
            value={year}
            onChange={(e) => setYear(e.target.value)}
            min="2020"
            max="2030"
          />
        </div>

        <Button onClick={handleImport} disabled={importing}>
          {importing ? "Importing..." : "Import Holidays"}
        </Button>
      </div>
    </DialogWrapper>
  );
};

export default ImportHolidays;

