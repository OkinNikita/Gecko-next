import React, { useState } from 'react';
import { Lock, User, UserPlus, LogIn, Shield, Users, CheckCircle, AlertCircle } from 'lucide-react';
import { motion } from 'motion/react';

interface AuthProps {
  onLoginSuccess: (user: { username: string; display_name: string; role: 'annotator' | 'verifier' | 'admin' }) => void;
}

export function Auth({ onLoginSuccess }: AuthProps) {
  const [isLogin, setIsLogin] = useState(true);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [role, setRole] = useState<'annotator' | 'verifier' | 'admin'>('annotator');
  
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    setLoading(true);

    try {
      if (isLogin) {
        const response = await fetch('/api/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username, password })
        });

        const data = await response.json();
        if (!response.ok) {
          throw new Error(data.error || 'Ошибка при авторизации');
        }

        onLoginSuccess(data.user);
      } else {
        const response = await fetch('/api/auth/register', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            username,
            password,
            display_name: displayName,
            role
          })
        });

        const data = await response.json();
        if (!response.ok) {
          throw new Error(data.error || 'Ошибка при регистрации');
        }

        setSuccessMsg('Регистрация успешна! Теперь вы можете войти в систему.');
        setIsLogin(true);
        setPassword(''); // clear password field
      }
    } catch (err: any) {
      setError(err.message || 'Произошла непредвиденная ошибка. Проверьте соединение с сервером.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col justify-center items-center px-4 py-12 selection:bg-emerald-500 selection:text-slate-900">
      {/* Background radial soft light gradient */}
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(16,185,129,0.06)_0%,transparent_60%)] pointer-events-none" />

      <motion.div 
        initial={{ opacity: 0, y: 15 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="w-full max-w-md bg-slate-900/80 backdrop-blur-xl border border-slate-800 rounded-2xl p-8 shadow-2xl relative z-10"
      >
        {/* App Title Header */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center h-12 w-12 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 mb-4">
            <Shield className="h-6 w-6" />
          </div>
          <h2 className="text-2xl font-bold font-sans tracking-tight text-white mb-1.5">gecko-next</h2>
          <p className="text-xs text-slate-400 font-medium">Платформа разметки и верификации аудиозаписей</p>
        </div>

        {/* Tab Selection toggle */}
        <div className="flex bg-slate-950 p-1 rounded-xl border border-slate-800/80 mb-6">
          <button
            onClick={() => {
              setIsLogin(true);
              setError(null);
              setSuccessMsg(null);
            }}
            className={`flex-1 flex items-center justify-center gap-2 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              isLogin 
                ? 'bg-slate-800 text-emerald-400 shadow-sm border border-slate-700/50' 
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <LogIn className="h-3.5 w-3.5" />
            Вход в систему
          </button>
          <button
            onClick={() => {
              setIsLogin(false);
              setError(null);
              setSuccessMsg(null);
            }}
            className={`flex-1 flex items-center justify-center gap-2 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              !isLogin 
                ? 'bg-slate-800 text-emerald-400 shadow-sm border border-slate-700/50' 
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <UserPlus className="h-3.5 w-3.5" />
            Регистрация
          </button>
        </div>

        {/* Informational Hint about default Admin accounts */}
        {isLogin && (
          <div className="bg-emerald-500/5 border border-emerald-500/20 rounded-xl p-3.5 mb-6 text-xs text-emerald-400/90 leading-relaxed flex items-start gap-2.5">
            <CheckCircle className="h-4.5 w-4.5 text-emerald-500 shrink-0 mt-0.5" />
            <div>
              <p className="font-bold mb-0.5 text-emerald-300">Быстрый старт (Аккаунт Администратора):</p>
              <p>Логин: <code className="bg-slate-950 px-1 py-0.5 rounded text-white border border-slate-800">admin</code></p>
              <p className="mt-1">Пароль: <code className="bg-slate-950 px-1 py-0.5 rounded text-white border border-slate-800">admin</code></p>
            </div>
          </div>
        )}

        {/* Feedback Messages */}
        {error && (
          <div className="bg-rose-500/10 border border-rose-500/20 text-rose-400 rounded-xl p-3.5 mb-6 text-xs flex items-start gap-2.5">
            <AlertCircle className="h-4.5 w-4.5 text-rose-500 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {successMsg && (
          <div className="bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 rounded-xl p-3.5 mb-6 text-xs flex items-start gap-2.5">
            <CheckCircle className="h-4.5 w-4.5 text-emerald-500 shrink-0 mt-0.5" />
            <span>{successMsg}</span>
          </div>
        )}

        {/* Input Form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
              Логин / Имя пользователя
            </label>
            <div className="relative">
              <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-slate-500">
                <User className="h-4 w-4" />
              </span>
              <input
                type="text"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Например, admin или ivan99"
                className="w-full bg-slate-950 border border-slate-800 rounded-xl py-2.5 pl-10 pr-4 text-xs text-white placeholder-slate-600 focus:outline-none focus:border-emerald-500 transition-colors"
              />
            </div>
          </div>

          {!isLogin && (
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                Ваше Имя (для логов)
              </label>
              <div className="relative">
                <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-slate-500">
                  <User className="h-4 w-4" />
                </span>
                <input
                  type="text"
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Например, Иван Иванов"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl py-2.5 pl-10 pr-4 text-xs text-white placeholder-slate-600 focus:outline-none focus:border-emerald-500 transition-colors"
                />
              </div>
            </div>
          )}

          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
              Пароль
            </label>
            <div className="relative">
              <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-slate-500">
                <Lock className="h-4 w-4" />
              </span>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Введите пароль"
                className="w-full bg-slate-950 border border-slate-800 rounded-xl py-2.5 pl-10 pr-4 text-xs text-white placeholder-slate-600 focus:outline-none focus:border-emerald-500 transition-colors"
              />
            </div>
          </div>

          {!isLogin && (
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2">
                Ваша роль на проекте
              </label>
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => setRole('annotator')}
                  className={`py-2 px-3 rounded-lg border text-[11px] font-bold transition-all cursor-pointer ${
                    role === 'annotator'
                      ? 'bg-emerald-500/10 border-emerald-500 text-emerald-400'
                      : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-300'
                  }`}
                >
                  Разметчик
                </button>
                <button
                  type="button"
                  onClick={() => setRole('verifier')}
                  className={`py-2 px-3 rounded-lg border text-[11px] font-bold transition-all cursor-pointer ${
                    role === 'verifier'
                      ? 'bg-blue-500/10 border-blue-500 text-blue-400'
                      : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-300'
                  }`}
                >
                  Верификатор
                </button>
                <button
                  type="button"
                  onClick={() => setRole('admin')}
                  className={`py-2 px-3 rounded-lg border text-[11px] font-bold transition-all cursor-pointer ${
                    role === 'admin'
                      ? 'bg-purple-500/10 border-purple-500 text-purple-400'
                      : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-300'
                  }`}
                >
                  Админ
                </button>
              </div>
              <p className="text-[10px] text-slate-500 mt-1.5 leading-snug">
                Роль определяет ваш рабочий интерфейс. Администраторы могут переключаться между всеми интерфейсами свободно.
              </p>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-emerald-500 hover:bg-emerald-400 active:bg-emerald-600 text-slate-950 text-xs font-bold py-3 rounded-xl shadow-lg hover:shadow-emerald-500/10 hover:scale-[1.01] transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:pointer-events-none mt-6"
          >
            {loading ? (
              <div className="h-4 w-4 border-2 border-slate-950 border-t-transparent rounded-full animate-spin" />
            ) : isLogin ? (
              <>
                <LogIn className="h-4 w-4" />
                Войти
              </>
            ) : (
              <>
                <UserPlus className="h-4 w-4" />
                Зарегистрироваться
              </>
            )}
          </button>
        </form>
      </motion.div>
    </div>
  );
}
