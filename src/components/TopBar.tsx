interface TopBarProps {
  onPredictClick: () => void;
  isAnalyzing: boolean;
}

export function TopBar({ onPredictClick, isAnalyzing }: TopBarProps) {
  return (
    <header className="sticky top-0 z-30 bg-[#221242]/95 backdrop-blur-xs border-b border-[#43277A]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        <a
          href="#analyzer"
          className="text-lg font-bold tracking-tight text-purple-50 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-purple-400 rounded-xs"
        >
          VisageLab
        </a>

        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-6 text-sm font-medium text-purple-200/85"
        >
          <a
            href="#analyzer"
            className="hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            Analyzer
          </a>
          <a
            href="#samples"
            className="hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            Samples
          </a>
          <a
            href="#history"
            className="hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            History
          </a>
          <a
            href="#guide"
            className="hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            Emotion Guide
          </a>
        </nav>

        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onPredictClick}
            disabled={isAnalyzing}
            className="px-4 py-2 text-sm font-semibold text-white bg-purple-600 rounded-lg hover:bg-purple-500 active:scale-[0.99] disabled:opacity-60 disabled:cursor-not-allowed transition-all whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-purple-300 cursor-pointer"
          >
            {isAnalyzing ? "Predicting..." : "Predict Emotion"}
          </button>
        </div>
      </div>
    </header>
  );
}
