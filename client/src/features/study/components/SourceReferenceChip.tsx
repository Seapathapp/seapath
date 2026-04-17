import { Badge } from "@/components/ui/badge";
import { BookOpen } from "lucide-react";

interface SourceReferenceChipProps {
  reference: string;
}

export function SourceReferenceChip({ reference }: SourceReferenceChipProps) {
  return (
    <Badge variant="outline" className="text-[11px] font-normal gap-1">
      <BookOpen className="w-3 h-3" />
      {reference}
    </Badge>
  );
}
