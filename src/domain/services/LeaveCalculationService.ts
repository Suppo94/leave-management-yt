/**
 * Leave Calculation Service
 * Replaces: NETWORKDAYS.INTL formulas and date calculations in Google Sheets
 * 
 * Handles:
 * - Working days calculation (excluding weekends and holidays)
 * - Partial day calculations
 * - Ramadan period adjustments
 * - Return date calculation
 */

import { User, Holiday, RamadanPeriod } from "@prisma/client";
import prisma from "@/lib/prisma";

export interface WorkingDaysResult {
  workingDays: number;
  calendarDays: number;
  weekendsExcluded: number;
  holidaysExcluded: number;
}

export class LeaveCalculationService {
  /**
   * Calculates working days between two dates
   * Replaces: NETWORKDAYS.INTL(start, end, 7, Holidays!$J$2:$J$300)
   * 
   * @param startDate Start date of leave
   * @param endDate End date of leave
   * @param employee User making the request
   * @param holidays Array of holidays to exclude
   * @param isPartialDay Whether this is a partial day request
   * @param partialStartTime Start time for partial day (format: "HH:mm")
   * @param partialEndTime End time for partial day (format: "HH:mm")
   * @returns Working days calculation result
   */
  async calculateWorkingDays(
    startDate: Date,
    endDate: Date,
    employee: User,
    holidays: Holiday[],
    isPartialDay: boolean = false,
    partialStartTime?: string,
    partialEndTime?: string
  ): Promise<WorkingDaysResult> {
    // 1. Get employee's weekend configuration (default: Friday=5, Saturday=6)
    const weekendDays = employee.weekendDays && employee.weekendDays.length > 0
      ? employee.weekendDays
      : [5, 6]; // Default: Friday and Saturday
    
    // 2. Filter holidays for employee's country
    const countryHolidays = holidays.filter(h => h.country === employee.country);
    const holidayDates = countryHolidays.map(h => {
      const date = new Date(h.date);
      return new Date(date.getFullYear(), date.getMonth(), date.getDate());
    });
    
    // 3. Calculate calendar days
    const calendarDays = Math.floor(
      (endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24)
    ) + 1;
    
    // 4. Calculate working days (excluding weekends and holidays)
    let workingDays = 0;
    let weekendsExcluded = 0;
    let holidaysExcluded = 0;
    
    const current = new Date(startDate);
    current.setHours(0, 0, 0, 0);
    const end = new Date(endDate);
    end.setHours(23, 59, 59, 999);
    
    while (current <= end) {
      const dayOfWeek = current.getDay();
      const currentDateOnly = new Date(
        current.getFullYear(),
        current.getMonth(),
        current.getDate()
      );
      
      // Check if weekend
      if (weekendDays.includes(dayOfWeek)) {
        weekendsExcluded++;
      } else {
        // Check if holiday
        const isHoliday = holidayDates.some(h => {
          const hDateOnly = new Date(h.getFullYear(), h.getMonth(), h.getDate());
          return hDateOnly.getTime() === currentDateOnly.getTime();
        });
        
        if (isHoliday) {
          holidaysExcluded++;
        } else {
          workingDays++;
        }
      }
      
      current.setDate(current.getDate() + 1);
    }
    
    // 5. Handle partial day
    if (isPartialDay && partialStartTime && partialEndTime) {
      const timeDivisor = await this.getTimeDivisor(endDate, employee.country);
      const hours = this.calculateHours(partialStartTime, partialEndTime);
      const partialDayFraction = hours / (timeDivisor * 24);
      
      // Replace last full day with partial day fraction
      workingDays = workingDays - 1 + partialDayFraction;
    }
    
    // 6. Adjustment for requests <14 days (subtract 1 day)
    if (workingDays < 14) {
      workingDays = workingDays - 1;
    }
    
    // Round to 2 decimal places
    workingDays = Math.round(workingDays * 100) / 100;
    
    return {
      workingDays: Math.max(0, workingDays), // Ensure non-negative
      calendarDays,
      weekendsExcluded,
      holidaysExcluded
    };
  }
  
  /**
   * Gets time divisor based on Ramadan period
   * Replaces: if((datevalue(end_date) > datevalue(date(2025,2,28))) * ...)
   * 
   * Normal period: 0.333333 (8 hours)
   * Ramadan period: 0.270833 (6.5 hours)
   */
  private async getTimeDivisor(date: Date, country: string): Promise<number> {
    const year = date.getFullYear();
    
    // Get Ramadan period for this year
    const ramadanPeriod = await prisma.ramadanPeriod.findUnique({
      where: { year }
    });
    
    if (ramadanPeriod) {
      const ramadanStart = new Date(ramadanPeriod.startDate);
      const ramadanEnd = new Date(ramadanPeriod.endDate);
      
      // Check if date falls within Ramadan period
      if (date >= ramadanStart && date <= ramadanEnd) {
        return 0.270833333333333; // 6.5 hours (Ramadan)
      }
    }
    
    return 0.333333333333333; // 8 hours (Normal)
  }
  
  /**
   * Calculates hours between two times
   * @param startTime Format: "HH:mm" (e.g., "08:00")
   * @param endTime Format: "HH:mm" (e.g., "17:00")
   * @returns Hours as decimal (e.g., 9.0 for 8:00 to 17:00)
   */
  private calculateHours(startTime: string, endTime: string): number {
    const [startHour, startMin] = startTime.split(':').map(Number);
    const [endHour, endMin] = endTime.split(':').map(Number);
    
    const startMinutes = startHour * 60 + startMin;
    const endMinutes = endHour * 60 + endMin;
    
    const diffMinutes = endMinutes - startMinutes;
    return diffMinutes / 60; // Convert to hours
  }
  
  /**
   * Calculates next working day after end date
   * Replaces: autoReturnDate.js
   * 
   * @param endDate End date of leave
   * @param employee User making the request
   * @param holidays Array of holidays
   * @returns Next working day date
   */
  async calculateReturnDate(
    endDate: Date,
    employee: User,
    holidays: Holiday[]
  ): Promise<Date> {
    const weekendDays = employee.weekendDays && employee.weekendDays.length > 0
      ? employee.weekendDays
      : [5, 6];
    
    const countryHolidays = holidays.filter(h => h.country === employee.country);
    const holidayDates = countryHolidays.map(h => {
      const date = new Date(h.date);
      return new Date(date.getFullYear(), date.getMonth(), date.getDate());
    });
    
    let returnDate = new Date(endDate);
    returnDate.setDate(returnDate.getDate() + 1);
    returnDate.setHours(9, 0, 0, 0); // Default return time: 9:00 AM
    
    // Find next working day
    while (true) {
      const dayOfWeek = returnDate.getDay();
      const dateOnly = new Date(
        returnDate.getFullYear(),
        returnDate.getMonth(),
        returnDate.getDate()
      );
      
      const isHoliday = holidayDates.some(h => {
        const hDateOnly = new Date(h.getFullYear(), h.getMonth(), h.getDate());
        return hDateOnly.getTime() === dateOnly.getTime();
      });
      
      if (!weekendDays.includes(dayOfWeek) && !isHoliday) {
        return returnDate;
      }
      
      returnDate.setDate(returnDate.getDate() + 1);
    }
  }
}

