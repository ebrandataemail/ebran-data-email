import { Text as RNText, type TextProps as RNTextProps } from "react-native";

import { cn } from "@/lib/utils";

interface TextProps extends RNTextProps {
  variant?: "default" | "title" | "subtitle" | "caption";
}

const variantStyles = {
  default: "font-sans text-base text-foreground",
  title: "font-sans text-2xl font-bold text-foreground",
  subtitle: "font-sans text-lg font-semibold text-foreground",
  caption: "font-sans text-sm text-muted-foreground",
};

export function Text({ variant = "default", className, ...props }: TextProps) {
  return <RNText className={cn(variantStyles[variant], className)} {...props} />;
}
