import React, { Component, ErrorInfo, ReactNode } from "react";
import { AlertTriangle, RefreshCw, Trash2 } from "lucide-react";

interface Props {
  children: ReactNode;
  fallbackTitle?: string;
  onResetState?: () => void;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null,
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error("Uncaught error caught by ErrorBoundary:", error, errorInfo);
  }

  private handleRetry = () => {
    this.setState({ hasError: false, error: null });
  };

  private handleClearAICoachStorage = () => {
    try {
      localStorage.removeItem("workout_ai_chat_history");
      localStorage.removeItem("workout_ai_coach_preferences");
      localStorage.removeItem("workout_weekly_review");
      localStorage.removeItem("workout_monthly_review");
    } catch (e) {
      console.error("Failed to clear AI Coach storage:", e);
    }
    if (this.props.onResetState) {
      this.props.onResetState();
    }
    this.setState({ hasError: false, error: null });
  };

  public render() {
    if (this.state.hasError) {
      return (
        <div className="p-6 bg-slate-900 text-white rounded-3xl border border-slate-800 shadow-xl max-w-lg mx-auto my-8 space-y-4 text-center">
          <div className="inline-flex p-3 bg-rose-500/10 text-rose-400 rounded-2xl border border-rose-500/20">
            <AlertTriangle className="h-8 w-8" />
          </div>
          <div>
            <h3 className="font-extrabold text-base tracking-tight text-white">
              {this.props.fallbackTitle || "Something went wrong loading this screen"}
            </h3>
            <p className="text-xs text-slate-400 mt-1 leading-relaxed">
              {this.state.error?.message || "An unexpected error occurred while rendering."}
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-2 pt-2">
            <button
              onClick={this.handleRetry}
              className="w-full sm:w-auto px-4 py-2.5 bg-blue-600 hover:bg-blue-500 text-white font-extrabold text-xs rounded-xl shadow transition-all flex items-center justify-center space-x-2 active:scale-95"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Try Again</span>
            </button>

            <button
              onClick={this.handleClearAICoachStorage}
              className="w-full sm:w-auto px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs rounded-xl border border-slate-700 transition-all flex items-center justify-center space-x-2 active:scale-95"
            >
              <Trash2 className="h-3.5 w-3.5 text-rose-400" />
              <span>Reset Screen Data</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
