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
  FormDescription,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import toast from "react-hot-toast";
import { useRouter } from "next/navigation";
import { HiPlus } from "react-icons/hi2";

const formSchema = z.object({
  email: z.string().email("Invalid email address"),
  days: z.number().min(1).max(5, "PPTO cannot exceed 5 days"),
  reason: z.string().optional(),
});

const AddPPTO = () => {
  const [open, setOpen] = useState(false);
  const router = useRouter();
  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      email: "",
      days: 1,
      reason: "",
    },
  });

  async function onSubmit(values: z.infer<typeof formSchema>) {
    try {
      const res = await fetch("/api/balance/ppto", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: values.email,
          days: values.days,
          year: new Date().getFullYear().toString(),
          reason: values.reason,
        }),
      });

      if (res.ok) {
        toast.success(`Added ${values.days} PPTO day(s) successfully`);
        setOpen(false);
        form.reset();
        router.refresh();
      } else {
        const error = await res.json();
        toast.error(error.error || "Error adding PPTO");
      }
    } catch (error) {
      console.error("Error adding PPTO:", error);
      toast.error("An error occurred");
    }
  }

  return (
    <DialogWrapper
      btnTitle="Add PPTO"
      title="Add PPTO Days"
      descr="Add PPTO (Positive Paid Time Off) days to an employee's balance"
      isBtn={true}
      open={open}
      setOpen={() => setOpen(!open)}
      icon={HiPlus}
    >
      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
          <FormField
            control={form.control}
            name="email"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Employee Email</FormLabel>
                <FormControl>
                  <Input type="email" placeholder="employee@example.com" {...field} />
                </FormControl>
                <FormDescription>
                  Employee must have PPTO enabled
                </FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="days"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Days to Add (Max 5)</FormLabel>
                <FormControl>
                  <Input
                    type="number"
                    min="1"
                    max="5"
                    {...field}
                    onChange={(e) => field.onChange(parseInt(e.target.value))}
                  />
                </FormControl>
                <FormDescription>
                  Maximum 5 PPTO days per year per employee
                </FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="reason"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Reason (Optional)</FormLabel>
                <FormControl>
                  <Input placeholder="Reason for adding PPTO..." {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <Button type="submit">Add PPTO</Button>
        </form>
      </Form>
    </DialogWrapper>
  );
};

export default AddPPTO;

