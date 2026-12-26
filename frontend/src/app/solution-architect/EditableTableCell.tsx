"use client";

import { useState, useEffect } from "react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Maximize2 } from "lucide-react";

interface EditableTableCellProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  title?: string;
}

export function EditableTableCell({
  value,
  onChange,
  placeholder,
  title,
}: EditableTableCellProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [localValue, setLocalValue] = useState(value);

  useEffect(() => {
    setLocalValue(value);
  }, [value]);

  const handleBlur = () => {
    onChange(localValue);
  };

  const handleOpen = () => {
    setIsOpen(true);
  };

  const handleSave = () => {
    onChange(localValue);
    setIsOpen(false);
  };

  return (
    <div className="relative group flex items-center gap-1 w-full">
      <Input
        value={localValue}
        onChange={(e) => setLocalValue(e.target.value)}
        onBlur={handleBlur}
        onDoubleClick={handleOpen}
        placeholder={placeholder}
        className="h-8 text-xs flex-1 pr-7"
      />
      <Button
        variant="ghost"
        size="icon"
        className="h-6 w-6 absolute right-1 opacity-0 group-hover:opacity-100 transition-opacity"
        onClick={handleOpen}
      >
        <Maximize2 className="h-3 w-3" />
      </Button>

      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <DialogContent className="vetro-forte max-w-2xl">
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
          </DialogHeader>
          <div className="py-4">
            <Textarea
              value={localValue}
              onChange={(e) => setLocalValue(e.target.value)}
              placeholder={placeholder}
              className="min-h-[200px] text-sm"
              autoFocus
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setIsOpen(false)}>
              Annulla
            </Button>
            <Button onClick={handleSave}>Salva</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
