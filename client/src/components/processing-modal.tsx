import { useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Progress } from "@/components/ui/progress";
import { RefreshCw } from "lucide-react";

interface ProcessingModalProps {
  isOpen: boolean;
  filename: string;
  onComplete: () => void;
}

export function ProcessingModal({ isOpen, filename, onComplete }: ProcessingModalProps) {
  useEffect(() => {
    if (isOpen) {
      // Auto-close after 3 seconds to simulate processing completion
      const timer = setTimeout(() => {
        onComplete();
      }, 3000);

      return () => clearTimeout(timer);
    }
  }, [isOpen, onComplete]);

  return (
    <Dialog open={isOpen} onOpenChange={() => {}}>
      <DialogContent className="max-w-sm">
        <DialogHeader className="sr-only">
          <DialogTitle>Processing Document</DialogTitle>
        </DialogHeader>
        <div className="text-center p-2">
          <div className="w-16 h-16 bg-blue-600 bg-opacity-10 rounded-full flex items-center justify-center mx-auto mb-4">
            <RefreshCw className="w-8 h-8 text-blue-600 animate-spin" />
          </div>
          <h3 className="text-lg font-semibold text-gray-900 mb-2">Processing Document</h3>
          <p className="text-sm text-gray-600 mb-4">
            AI is analyzing and categorizing <span className="font-medium">{filename}</span>...
          </p>
          <Progress value={70} className="w-full h-2" />
        </div>
      </DialogContent>
    </Dialog>
  );
}
