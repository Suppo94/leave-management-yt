"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import * as z from "zod";
import { PiCaretUpDownBold } from "react-icons/pi";
import { BsCheckLg } from "react-icons/bs";
import { IoCalendarOutline } from "react-icons/io5";
import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { format } from "date-fns";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
} from "@/components/ui/command";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { leaveTypes } from "@/lib/dummy-data";
import { cn } from "@/lib/utils";
import { Textarea } from "@/components/ui/textarea";
import { Calendar } from "@/components/ui/calendar";
import DialogWrapper from "@/components/Common/DialogWrapper";
import { User } from "@prisma/client";
import toast from "react-hot-toast";
import { useState, useEffect } from "react";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";

type Props = {
  user: User;
};

const RequestForm = ({ user }: Props) => {
  const [open, setOpen] = useState(false);
  const [selectedLeaveType, setSelectedLeaveType] = useState<string>("");
  const [validationErrors, setValidationErrors] = useState<string[]>([]);
  const [validationWarnings, setValidationWarnings] = useState<string[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const formSchema = z.object({
    notes: z.string().max(500).optional(),
    leave: z.string({
      required_error: "Please select a leave Type.",
    }),
    startDate: z.date({
      required_error: "A start date is required.",
    }),
    endDate: z.date({
      required_error: "An end date is required.",
    }),
    isPartialDay: z.boolean().optional(),
    partialStartTime: z.string().optional(),
    partialEndTime: z.string().optional(),
    documentUrl: z.string().optional(),
    bereavementReason: z.string().optional(),
    isMultipleBirths: z.boolean().optional(),
    acknowledgmentChecked: z.boolean().optional(),
  });

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      notes: "",
      isPartialDay: false,
      partialStartTime: "08:00",
      partialEndTime: "17:00",
      isMultipleBirths: false,
      acknowledgmentChecked: false,
    },
  });

  // Watch leave type to show/hide relevant fields
  const watchedLeaveType = form.watch("leave");
  const watchedStartDate = form.watch("startDate");
  const watchedEndDate = form.watch("endDate");
  const watchedIsPartialDay = form.watch("isPartialDay");

  useEffect(() => {
    setSelectedLeaveType(watchedLeaveType || "");
  }, [watchedLeaveType]);

  // Validate dates when they change
  useEffect(() => {
    if (watchedStartDate && watchedEndDate) {
      validateDates();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [watchedStartDate, watchedEndDate, watchedLeaveType]);

  const validateDates = async () => {
    if (!watchedStartDate || !watchedEndDate || !watchedLeaveType) return;

    try {
      const response = await fetch("/api/leave/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: watchedLeaveType,
          startDate: watchedStartDate.toISOString(),
          endDate: watchedEndDate.toISOString(),
          isPartialDay: watchedIsPartialDay,
          partialStartTime: form.getValues("partialStartTime"),
          partialEndTime: form.getValues("partialEndTime"),
          user: {
            email: user.email,
          },
        }),
      });

      if (response.ok) {
        const data = await response.json();
        setValidationErrors(data.errors || []);
        setValidationWarnings(data.warnings || []);
      }
    } catch (error) {
      console.error("Validation error:", error);
    }
  };

  async function onSubmit(values: z.infer<typeof formSchema>) {
    setIsSubmitting(true);
    try {
      // Check if there are validation errors
      if (validationErrors.length > 0) {
        toast.error("Please fix validation errors before submitting");
        setIsSubmitting(false);
        return;
      }

      const formattedValues = {
        ...values,
        startDate: values.startDate.toISOString(),
        endDate: values.endDate.toISOString(),
        user,
      };

      const res = await fetch("/api/leave", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formattedValues),
      });

      const data = await res.json();

      if (res.ok) {
        toast.success("Leave Submitted Successfully", { duration: 4000 });
        if (data.warnings && data.warnings.length > 0) {
          data.warnings.forEach((warning: string) => {
            toast(warning, { icon: "⚠️", duration: 6000 });
          });
        }
        setOpen(false);
        form.reset();
        setValidationErrors([]);
        setValidationWarnings([]);
      } else {
        if (data.errors) {
          data.errors.forEach((error: string) => {
            toast.error(error, { duration: 6000 });
          });
        } else {
          toast.error(data.error || "An error occurred", { duration: 6000 });
        }
      }
    } catch (error) {
      console.error("An error occurred:", error);
      toast.error("An unexpected error occurred");
    } finally {
      setIsSubmitting(false);
    }
  }

  const requiresDocument = ["Sick Leave", "Maternity Leave", "Paternity Leave"].includes(
    selectedLeaveType
  );
  const requiresAcknowledgment = ["Maternity Leave", "Paternity Leave"].includes(
    selectedLeaveType
  );
  const showBereavementReason = selectedLeaveType === "Bereavement Leave";
  const showMultipleBirths = selectedLeaveType === "Maternity Leave";
  const showPartialDay = selectedLeaveType !== "Bereavement Leave"; // Bereavement is always full days

  return (
    <DialogWrapper
      btnTitle="Apply for Leave"
      title="Submit your Leave Application"
      descr="Make sure you select the right dates for leave."
      isBtn={true}
      open={open}
      setOpen={() => {
        setOpen(!open);
        if (!open) {
          form.reset();
          setValidationErrors([]);
          setValidationWarnings([]);
        }
      }}
    >
      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
          {/* Validation Errors */}
          {validationErrors.length > 0 && (
            <div className="rounded-md bg-red-50 p-4 border border-red-200">
              <h4 className="text-sm font-medium text-red-800 mb-2">
                Validation Errors:
              </h4>
              <ul className="list-disc list-inside text-sm text-red-700 space-y-1">
                {validationErrors.map((error, idx) => (
                  <li key={idx}>{error}</li>
                ))}
              </ul>
            </div>
          )}

          {/* Validation Warnings */}
          {validationWarnings.length > 0 && (
            <div className="rounded-md bg-yellow-50 p-4 border border-yellow-200">
              <h4 className="text-sm font-medium text-yellow-800 mb-2">
                Warnings:
              </h4>
              <ul className="list-disc list-inside text-sm text-yellow-700 space-y-1">
                {validationWarnings.map((warning, idx) => (
                  <li key={idx}>{warning}</li>
                ))}
              </ul>
            </div>
          )}

          <FormField
            control={form.control}
            name="leave"
            render={({ field }) => (
              <FormItem className="flex flex-col">
                <FormLabel>Leave Type</FormLabel>
                <Popover>
                  <PopoverTrigger asChild>
                    <FormControl>
                      <Button
                        variant="outline"
                        role="combobox"
                        className={cn(
                          "justify-between",
                          !field.value && "text-muted-foreground"
                        )}
                      >
                        {field.value
                          ? leaveTypes.find(
                              (leave) => leave.value === field.value
                            )?.label
                          : "Select a leave"}
                        <PiCaretUpDownBold className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                      </Button>
                    </FormControl>
                  </PopoverTrigger>
                  <PopoverContent className="w-[200px] p-0">
                    <Command>
                      <CommandInput placeholder="Search a leave..." />
                      <CommandEmpty>No leave type found.</CommandEmpty>
                      <CommandGroup>
                        {leaveTypes.map((leave) => (
                          <CommandItem
                            value={leave.label}
                            key={leave.value}
                            onSelect={() => {
                              form.setValue("leave", leave.value);
                              setSelectedLeaveType(leave.value);
                            }}
                          >
                            <BsCheckLg
                              className={cn(
                                "mr-2 h-4 w-4",
                                leave.value === field.value
                                  ? "opacity-100"
                                  : "opacity-0"
                              )}
                            />
                            {leave.label}
                          </CommandItem>
                        ))}
                      </CommandGroup>
                    </Command>
                  </PopoverContent>
                </Popover>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="startDate"
            render={({ field }) => (
              <FormItem className="flex flex-col">
                <FormLabel>Start Date</FormLabel>
                <Popover>
                  <PopoverTrigger asChild>
                    <FormControl>
                      <Button
                        variant={"outline"}
                        className={cn(
                          "inline-flex justify-between",
                          !field.value && "text-muted-foreground"
                        )}
                      >
                        {field.value ? (
                          format(field.value, "PPP")
                        ) : (
                          <span>Pick a date</span>
                        )}
                        <IoCalendarOutline className="h-4 w-4 opacity-50" />
                      </Button>
                    </FormControl>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0" align="start">
                    <Calendar
                      mode="single"
                      selected={field.value}
                      onSelect={(date) => {
                        field.onChange(date);
                        if (date && form.getValues("endDate") && date > form.getValues("endDate")) {
                          form.setValue("endDate", date);
                        }
                      }}
                      disabled={(date: Date) => {
                        const today = new Date();
                        today.setHours(0, 0, 0, 0);
                        return date < today;
                      }}
                      initialFocus
                    />
                  </PopoverContent>
                </Popover>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="endDate"
            render={({ field }) => (
              <FormItem className="flex flex-col">
                <FormLabel>End Date</FormLabel>
                <Popover>
                  <PopoverTrigger asChild>
                    <FormControl>
                      <Button
                        variant={"outline"}
                        className={cn(
                          "inline-flex justify-between",
                          !field.value && "text-muted-foreground"
                        )}
                      >
                        {field.value ? (
                          format(field.value, "PPP")
                        ) : (
                          <span>Pick a date</span>
                        )}
                        <IoCalendarOutline className="h-4 w-4 opacity-50" />
                      </Button>
                    </FormControl>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0" align="start">
                    <Calendar
                      mode="single"
                      selected={field.value}
                      onSelect={field.onChange}
                      disabled={(date: Date) => {
                        const startDate = form.getValues("startDate");
                        if (startDate && date < startDate) return true;
                        const today = new Date();
                        today.setHours(0, 0, 0, 0);
                        return date < today;
                      }}
                      initialFocus
                    />
                  </PopoverContent>
                </Popover>
                <FormMessage />
              </FormItem>
            )}
          />

          {/* Partial Day Option */}
          {showPartialDay && (
            <FormField
              control={form.control}
              name="isPartialDay"
              render={({ field }) => (
                <FormItem className="flex flex-row items-start space-x-3 space-y-0">
                  <FormControl>
                    <Checkbox
                      checked={field.value}
                      onCheckedChange={field.onChange}
                    />
                  </FormControl>
                  <div className="space-y-1 leading-none">
                    <FormLabel>Partial Day</FormLabel>
                    <FormDescription>
                      Check if this is a partial day leave
                    </FormDescription>
                  </div>
                </FormItem>
              )}
            />
          )}

          {/* Partial Day Time Fields */}
          {showPartialDay && watchedIsPartialDay && (
            <div className="grid grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="partialStartTime"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Start Time</FormLabel>
                    <FormControl>
                      <Input type="time" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="partialEndTime"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>End Time</FormLabel>
                    <FormControl>
                      <Input type="time" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
          )}

          {/* Bereavement Reason */}
          {showBereavementReason && (
            <FormField
              control={form.control}
              name="bereavementReason"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Reason (Required)</FormLabel>
                  <FormControl>
                    <Textarea
                      placeholder="Please provide details about the bereavement..."
                      {...field}
                    />
                  </FormControl>
                  <FormDescription>
                    Please provide details about the bereavement event.
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
          )}

          {/* Multiple Births */}
          {showMultipleBirths && (
            <FormField
              control={form.control}
              name="isMultipleBirths"
              render={({ field }) => (
                <FormItem className="flex flex-row items-start space-x-3 space-y-0">
                  <FormControl>
                    <Checkbox
                      checked={field.value}
                      onCheckedChange={field.onChange}
                    />
                  </FormControl>
                  <div className="space-y-1 leading-none">
                    <FormLabel>Multiple Births</FormLabel>
                    <FormDescription>
                      Check if this is for multiple births (twins, triplets, etc.)
                    </FormDescription>
                  </div>
                </FormItem>
              )}
            />
          )}

          {/* Document Upload */}
          {requiresDocument && (
            <FormField
              control={form.control}
              name="documentUrl"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>
                    Document {selectedLeaveType === "Sick Leave" ? "(Medical Report - Required)" : "(Birth Certificate)"}
                  </FormLabel>
                  <FormControl>
                    <Input
                      type="file"
                      accept=".pdf,.jpg,.jpeg,.png"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) {
                          // TODO: Upload to S3/Cloudinary and get URL
                          // For now, just store filename
                          field.onChange(file.name);
                        }
                      }}
                    />
                  </FormControl>
                  <FormDescription>
                    {selectedLeaveType === "Sick Leave"
                      ? "Medical report is required for sick leave."
                      : "Birth certificate or acknowledgment is required."}
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
          )}

          {/* Acknowledgment Checkbox */}
          {requiresAcknowledgment && (
            <FormField
              control={form.control}
              name="acknowledgmentChecked"
              render={({ field }) => (
                <FormItem className="flex flex-row items-start space-x-3 space-y-0 rounded-md border p-4">
                  <FormControl>
                    <Checkbox
                      checked={field.value}
                      onCheckedChange={field.onChange}
                    />
                  </FormControl>
                  <div className="space-y-1 leading-none">
                    <FormLabel className="text-yellow-800">
                      Acknowledgment Required
                    </FormLabel>
                    <FormDescription className="text-yellow-700">
                      I acknowledge that I will provide the required document
                      (birth certificate or acknowledgment) and understand that
                      a constant warning will be displayed until the document is
                      provided and marked by HR.
                    </FormDescription>
                  </div>
                </FormItem>
              )}
            />
          )}

          <FormField
            control={form.control}
            name="notes"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Notes</FormLabel>
                <FormControl>
                  <Textarea
                    placeholder="Add extra notes to support your request..."
                    {...field}
                  />
                </FormControl>
                <FormDescription>
                  Add extra notes to support your request.
                </FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />

          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? "Submitting..." : "Submit"}
          </Button>
        </form>
      </Form>
    </DialogWrapper>
  );
};

export default RequestForm;
