import { cn } from "@/lib/utils";

interface ProgressBarProps {
  isVisible: boolean;
  className?: string;
}

export function ProgressBar({ isVisible, className }: ProgressBarProps) {
  if (!isVisible) return null;

  return (
    <div className={cn("fixed top-0 left-0 right-0 z-50 h-1 bg-blue-100", className)}>
      <div className="h-full bg-blue-600 animate-pulse" style={{
        background: 'linear-gradient(90deg, #2563eb 0%, #3b82f6 50%, #2563eb 100%)',
        animation: 'progress-loading 2s infinite ease-in-out'
      }}>
      </div>
      <style>{`
        @keyframes progress-loading {
          0% { transform: translateX(-100%); }
          50% { transform: translateX(0%); }
          100% { transform: translateX(100%); }
        }
      `}</style>
    </div>
  );
}