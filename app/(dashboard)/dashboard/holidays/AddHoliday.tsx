"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import DialogWrapper from "@/components/Common/DialogWrapper";
import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import toast from "react-hot-toast";
import { useRouter } from "next/navigation";
import { HiPlus } from "react-icons/hi2";

const formSchema = z.object({
  name: z.string().min(1, "Name is required"),
  date: z.string().min(1, "Date is required"),
  country: z.string().default("Egypt"),
  isRecurring: z.boolean().default(false),
});

const AddHoliday = () => {
  const [open, setOpen] = useState(false);
  const router = useRouter();
  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      name: "",
      date: "",
      country: "Egypt",
      isRecurring: false,
    },
  });

  async function onSubmit(values: z.infer<typeof formSchema>) {
    try {
      const res = await fetch("/api/holiday", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });

      if (res.ok) {
        toast.success("Holiday added successfully");
        setOpen(false);
        form.reset();
        router.refresh();
      } else {
        const error = await res.text();
        toast.error(`Error: ${error}`);
      }
    } catch (error) {
      console.error("Error adding holiday:", error);
      toast.error("An error occurred");
    }
  }

  return (
    <DialogWrapper
      btnTitle="Add Holiday"
      title="Add New Holiday"
      descr="Add a new holiday to the calendar"
      isBtn={true}
      open={open}
      setOpen={() => setOpen(!open)}
      icon={HiPlus}
    >
      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
          <FormField
            control={form.control}
            name="name"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Holiday Name</FormLabel>
                <FormControl>
                  <Input placeholder="Eid al-Fitr" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="date"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Date</FormLabel>
                <FormControl>
                  <Input type="date" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="country"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Country</FormLabel>
                <FormControl>
                  <Input {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="isRecurring"
            render={({ field }) => (
              <FormItem className="flex flex-row items-start space-x-3 space-y-0">
                <FormControl>
                  <Checkbox
                    checked={field.value}
                    onCheckedChange={field.onChange}
                  />
                </FormControl>
                <div className="space-y-1 leading-none">
                  <FormLabel>Recurring Holiday</FormLabel>
                </div>
              </FormItem>
            )}
          />

          <Button type="submit">Add Holiday</Button>
        </form>
      </Form>
    </DialogWrapper>
  );
};

export default AddHoliday;

