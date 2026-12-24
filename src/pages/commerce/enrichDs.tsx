/**
 * Wingify design system sizing for the enrich experience only: the shared shadcn components,
 * at the DS control heights, corners and type. The shared components stay untouched.
 * Buttons 40 / 32 / 48px and fields 40px, 4px corners. Badges 12px, no outline. Titles 16/24 medium.
 */

import { forwardRef, type ComponentPropsWithoutRef, type ComponentRef } from "react";
import { Badge as BaseBadge, type BadgeProps } from "@/components/ui/badge";
import { Button as BaseButton, type ButtonProps } from "@/components/ui/button";
import { DialogTitle as BaseDialogTitle } from "@/components/ui/dialog";
import { Input as BaseInput } from "@/components/ui/input";
import { SelectTrigger as BaseSelectTrigger } from "@/components/ui/select";
import { SheetTitle as BaseSheetTitle } from "@/components/ui/sheet";
import { Textarea as BaseTextarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

const BUTTON_SIZE: Record<string, string> = {
  default: "h-10 px-4",
  sm: "h-8 px-3",
  lg: "h-12 px-6",
  icon: "size-10",
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(({ className, size, ...props }, ref) => (
  <BaseButton ref={ref} size={size} className={cn("rounded-sm", BUTTON_SIZE[size ?? "default"], className)} {...props} />
));
Button.displayName = "EnrichButton";

export const Input = forwardRef<HTMLInputElement, ComponentPropsWithoutRef<"input">>(({ className, ...props }, ref) => (
  <BaseInput ref={ref} className={cn("h-10 rounded-sm text-sm shadow-none", className)} {...props} />
));
Input.displayName = "EnrichInput";

export const Textarea = forwardRef<HTMLTextAreaElement, ComponentPropsWithoutRef<"textarea">>(({ className, ...props }, ref) => (
  <BaseTextarea ref={ref} className={cn("rounded-sm shadow-none", className)} {...props} />
));
Textarea.displayName = "EnrichTextarea";

export const SelectTrigger = forwardRef<
  ComponentRef<typeof BaseSelectTrigger>,
  ComponentPropsWithoutRef<typeof BaseSelectTrigger>
>(({ className, ...props }, ref) => (
  <BaseSelectTrigger ref={ref} className={cn("h-10 rounded-sm text-sm shadow-none", className)} {...props} />
));
SelectTrigger.displayName = "EnrichSelectTrigger";

export const DialogTitle = forwardRef<
  ComponentRef<typeof BaseDialogTitle>,
  ComponentPropsWithoutRef<typeof BaseDialogTitle>
>(({ className, ...props }, ref) => (
  <BaseDialogTitle ref={ref} className={cn("text-base font-medium leading-6 tracking-normal", className)} {...props} />
));
DialogTitle.displayName = "EnrichDialogTitle";

export const SheetTitle = forwardRef<
  ComponentRef<typeof BaseSheetTitle>,
  ComponentPropsWithoutRef<typeof BaseSheetTitle>
>(({ className, ...props }, ref) => (
  <BaseSheetTitle ref={ref} className={cn("text-base font-medium leading-6 tracking-normal", className)} {...props} />
));
SheetTitle.displayName = "EnrichSheetTitle";

export const Badge = ({ className, ...props }: BadgeProps) => (
  <BaseBadge className={cn("border-transparent text-xs leading-none", className)} {...props} />
);
