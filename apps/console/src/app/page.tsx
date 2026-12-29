'use client';

import type { AuthTokensResponse, LoginChallenge } from '@sportex/shared';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Problem } from '@/components/ui';
import { api, CLUB_SLUG, homeOf, setSession, useSend, useUser } from '@/lib/api';

export default function Login() {
  const router = useRouter();
  const user = useUser();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [challenge, setChallenge] = useState<string | null>(null);
  const [notStaff, setNotStaff] = useState(false);
  const home = homeOf(user?.role);
  useEffect(() => { if (home) router.replace(home); }, [home, router]);

  const login = useSend(
    () => challenge ? api.post<AuthTokensResponse>('/auth/login/code', { challengeToken: challenge, code }) : api.post<AuthTokensResponse | LoginChallenge>('/auth/login', { email: email.trim(), password, clubSlug: CLUB_SLUG }),
    (out) => {
      if ('otpRequired' in out) { setChallenge(out.challengeToken); return; }
      const ok = !!homeOf(out.user.role);
      setNotStaff(!ok);
      if (ok) setSession(out);
      else void api.post('/auth/logout', { refreshToken: out.refreshToken }).catch(() => {});
    },
  );
  return (
    <div className="center">
      <form className="card narrow" onSubmit={(e) => { e.preventDefault(); login.mutate(undefined); }}>
        <img src="/logo.svg" alt="Sportex" width={160} height={38} />
        <div><h1>Staff log in</h1><p className="muted">For club admins, doctors and gate staff</p></div>
        {challenge ? (
          <label>Enter the 6-digit code we sent to your email<input value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))} inputMode="numeric" autoComplete="one-time-code" required autoFocus /></label>
        ) : (
          <>
            <label>Email<input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="username" required /></label>
            <label>Password<input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required /></label>
          </>
        )}
        {notStaff ? <p className="error" role="alert">Members and coaches use the Sportex mobile app.</p> : <Problem error={login.error} />}
        <button disabled={login.isPending}>Log in</button>
      </form>
    </div>
  );
}
