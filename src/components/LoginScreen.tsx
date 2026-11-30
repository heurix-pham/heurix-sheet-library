import React, { useState } from 'react';
import { Lock, Music2, Server, User } from 'lucide-react';
import { loginWorker, type AuthSession } from '../utils/api';

interface Props {
  lang: 'vi' | 'en';
  onSuccess: (session: AuthSession) => void;
}

const DEFAULT_API = (import.meta.env.VITE_API_BASE_URL as string | undefined) || '';

export const LoginScreen: React.FC<Props> = ({ lang, onSuccess }) => {
  const [baseUrl, setBaseUrl] = useState(DEFAULT_API || localStorage.getItem('heurix_worker_url') || '');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!baseUrl.trim()) {
      setError(lang === 'vi' ? 'Vui lòng nhập Worker URL' : 'Please enter Worker URL');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      localStorage.setItem('heurix_worker_url', baseUrl.trim());
      const session = await loginWorker(baseUrl, username, password);
      onSuccess(session);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-[#1E1F29] via-[#282A36] to-[#21222C] p-4">
      <div className="w-full max-w-md rounded-3xl border border-[#44475A] bg-[#282A36]/95 backdrop-blur-xl p-7 shadow-2xl">
        <div className="flex items-center gap-3 mb-6">
          <div className="h-12 w-12 rounded-2xl bg-[#BD93F9]/15 border border-[#BD93F9]/40 flex items-center justify-center text-[#BD93F9]">
            <Music2 className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-[#F8F8F2]">HEURIX Sheet Library</h1>
            <p className="text-xs text-[#6272A4]">
              {lang === 'vi' ? 'Kho 117.803+ sheet Sky COTL · Dracula Edition' : '117,803+ Sky COTL sheets · Dracula Edition'}
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {!DEFAULT_API && (
            <div>
              <label className="block text-xs font-medium text-[#BD93F9] mb-1.5">
                Cloudflare Worker URL
              </label>
              <div className="relative">
                <Server className="absolute left-3.5 top-3 h-4 w-4 text-[#6272A4]" />
                <input
                  type="url"
                  required
                  placeholder="https://heurix-sheet-proxy.<subdomain>.workers.dev"
                  value={baseUrl}
                  onChange={(e) => setBaseUrl(e.target.value)}
                  className="w-full rounded-xl border border-[#44475A] bg-[#21222C] pl-10 pr-4 py-2.5 text-sm text-[#F8F8F2] placeholder-[#6272A4] focus:border-[#BD93F9] focus:outline-none"
                />
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-[#8BE9FD] mb-1.5">
              {lang === 'vi' ? 'Tên đăng nhập' : 'Username'}
            </label>
            <div className="relative">
              <User className="absolute left-3.5 top-3 h-4 w-4 text-[#6272A4]" />
              <input
                type="text"
                required
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full rounded-xl border border-[#44475A] bg-[#21222C] pl-10 pr-4 py-2.5 text-sm text-[#F8F8F2] placeholder-[#6272A4] focus:border-[#BD93F9] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#FF79C6] mb-1.5">
              {lang === 'vi' ? 'Mật khẩu' : 'Password'}
            </label>
            <div className="relative">
              <Lock className="absolute left-3.5 top-3 h-4 w-4 text-[#6272A4]" />
              <input
                type="password"
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-xl border border-[#44475A] bg-[#21222C] pl-10 pr-4 py-2.5 text-sm text-[#F8F8F2] placeholder-[#6272A4] focus:border-[#BD93F9] focus:outline-none"
              />
            </div>
          </div>

          {error && (
            <div className="rounded-xl border border-[#FF5555]/40 bg-[#FF5555]/15 px-3.5 py-2.5 text-xs text-[#FF5555]">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-[#BD93F9] hover:bg-[#CAA9FA] disabled:opacity-50 py-2.5 text-sm font-bold text-[#282A36] transition cursor-pointer"
          >
            {loading
              ? lang === 'vi' ? 'Đang xác thực...' : 'Signing in...'
              : lang === 'vi' ? 'Đăng nhập vào Kho Sheet' : 'Sign In'}
          </button>

          <p className="text-[11px] text-center text-[#6272A4] pt-1">
            {lang === 'vi'
              ? 'Hệ thống ghi nhận IP và ID thiết bị khi truy cập để bảo vệ bản quyền.'
              : 'IP address and device ID are logged on login for copyright protection.'}
          </p>
        </form>
      </div>
    </div>
  );
};
