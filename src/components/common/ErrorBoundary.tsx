/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { AlertTriangle } from 'lucide-react';

interface Props {
  children: React.ReactNode;
  /** با تغییر این کلید (مثلاً صفحه فعال) خطا پاک می‌شود */
  resetKey?: string;
}

interface State {
  hasError: boolean;
}

/** اگر یک صفحه خطا بدهد، به‌جای صفحه سفید پیام قابل‌فهم نمایش می‌دهد. */
export class ErrorBoundary extends React.Component<Props, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(error: unknown) {
    console.error('خطا در نمایش صفحه:', error);
  }

  componentDidUpdate(prev: Props) {
    if (this.state.hasError && prev.resetKey !== this.props.resetKey) {
      this.setState({ hasError: false });
    }
  }

  render() {
    if (!this.state.hasError) return this.props.children;
    return (
      <div className="bg-rose-50 border border-rose-200 text-rose-800 p-8 rounded-2xl text-center max-w-lg mx-auto mt-12 shadow-sm" dir="rtl">
        <AlertTriangle className="w-8 h-8 mx-auto mb-3" />
        <h3 className="text-base font-bold mb-2">در نمایش این صفحه خطایی رخ داد</h3>
        <p className="text-xs leading-relaxed text-rose-700">
          اطلاعات شما از بین نرفته است. صفحه را دوباره بارگذاری کنید یا از منو به بخش دیگری بروید. اگر خطا تکرار شد، آن را به مدیر فنی اطلاع دهید.
        </p>
        <button
          onClick={() => window.location.reload()}
          className="mt-5 px-5 py-2 bg-teal-800 text-white text-xs font-bold rounded-lg hover:bg-teal-900"
        >
          بارگذاری دوباره
        </button>
      </div>
    );
  }
}
