import React, { useState } from 'react';
import { Delete, Lock } from 'lucide-react';
import { api, ApiError, savePasscode } from '../lib/api';

interface PasscodeGateProps {
  onAuthenticated: () => void;
}

export const PasscodeGate: React.FC<PasscodeGateProps> = ({ onAuthenticated }) => {
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const submitCode = async (targetCode: string) => {
    if (targetCode.length !== 4 || loading) return;
    setLoading(true);
    setError('');
    try {
      await api.verifyPasscode(targetCode);
      savePasscode(targetCode);
      onAuthenticated();
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError('通信エラーが発生しました。');
      }
      setCode('');
    } finally {
      setLoading(false);
    }
  };

  const handleDigit = (digit: string) => {
    if (loading || code.length >= 4) return;
    const next = code + digit;
    setCode(next);
    setError('');
    if (next.length === 4) {
      void submitCode(next);
    }
  };

  const handleBackspace = () => {
    if (loading) return;
    setCode((prev) => prev.slice(0, -1));
    setError('');
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const cleaned = e.target.value.replace(/\D/g, '').slice(0, 4);
    setCode(cleaned);
    setError('');
    if (cleaned.length === 4) {
      void submitCode(cleaned);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-b from-rose-50 to-stone-100 p-4">
      <div className="w-full max-w-sm bg-white rounded-2xl shadow-lg border border-stone-200 p-6">
        <div className="flex flex-col items-center text-center mb-6">
          <div className="w-12 h-12 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center mb-3">
            <Lock className="w-6 h-6" />
          </div>
          <h1 className="text-lg font-bold text-stone-800">ネイルチップ制作費 計算ツール</h1>
          <p className="text-xs text-stone-500 mt-1">4桁のパスコードを入力してください</p>
        </div>

        {/* ドット表示 */}
        <div className="flex justify-center gap-4 mb-4">
          {[0, 1, 2, 3].map((idx) => (
            <div
              key={idx}
              className={`w-4 h-4 rounded-full border-2 transition-all ${
                idx < code.length
                  ? 'bg-rose-500 border-rose-500 scale-110'
                  : 'bg-white border-stone-300'
              }`}
            />
          ))}
        </div>

        {/* キーボード入力用 */}
        <div className="mb-4">
          <input
            type="password"
            inputMode="numeric"
            pattern="[0-9]*"
            maxLength={4}
            value={code}
            onChange={handleInputChange}
            disabled={loading}
            placeholder="キーボード入力も可（4桁）"
            className="w-full text-center tracking-widest text-sm py-2 px-3 rounded-lg border border-stone-200 focus:outline-none focus:ring-2 focus:ring-rose-300"
            autoFocus
          />
        </div>

        {error && (
          <p className="text-xs text-red-600 text-center bg-red-50 border border-red-200 rounded-lg py-2 px-3 mb-4">
            {error}
          </p>
        )}

        {/* テンキー */}
        <div className="grid grid-cols-3 gap-2.5">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
            <button
              key={digit}
              type="button"
              disabled={loading}
              onClick={() => handleDigit(digit)}
              className="h-12 rounded-xl bg-stone-50 hover:bg-rose-50 active:bg-rose-100 border border-stone-200 text-lg font-semibold text-stone-800 transition disabled:opacity-50"
            >
              {digit}
            </button>
          ))}
          <div />
          <button
            type="button"
            disabled={loading}
            onClick={() => handleDigit('0')}
            className="h-12 rounded-xl bg-stone-50 hover:bg-rose-50 active:bg-rose-100 border border-stone-200 text-lg font-semibold text-stone-800 transition disabled:opacity-50"
          >
            0
          </button>
          <button
            type="button"
            disabled={loading || code.length === 0}
            onClick={handleBackspace}
            aria-label="1文字削除"
            className="h-12 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-600 flex items-center justify-center transition disabled:opacity-40"
          >
            <Delete className="w-5 h-5" />
          </button>
        </div>

        {loading && (
          <p className="text-xs text-stone-500 text-center mt-4">認証中...</p>
        )}
      </div>
    </div>
  );
};
