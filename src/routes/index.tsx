import { createFileRoute } from "@tanstack/react-router";
import { PracticeApp } from "@/components/practice/PracticeApp";

export const Route = createFileRoute("/")({
  component: PracticeApp,
});
