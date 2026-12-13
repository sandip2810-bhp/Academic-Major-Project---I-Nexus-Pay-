import React from 'react';

const hide = (e) => { e.currentTarget.style.display = 'none'; };
const field = 'w-full rounded-xl border border-stone-300 bg-white px-4 py-3 text-sm focus:outline-2 focus:outline-emerald-700';
const steps = [['Funds locked', 'Client deposits the budget'], ['Work submitted', 'Freelancer shares the link'], ['Work verified', 'AI checks it against the brief'], ['Payment released', 'Freelancer gets paid']];

function Phone() {
  return (
    <div className="hidden lg:block mx-auto w-72 rounded-[3rem] border-[10px] border-neutral-900 bg-[#FBF3E8] p-5 pb-8 shadow-2xl">
      <div className="mx-auto mb-6 h-6 w-24 rounded-full bg-neutral-900" />
      <p className="text-xs text-stone-500">Example project</p>
      <p className="mb-5 text-lg font-extrabold">How escrow works</p>
      <ol className="space-y-3">
        {steps.map(([title, text], i) => (
          <li key={title} className="flex gap-3 rounded-2xl bg-white p-3">
            <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-emerald-700 text-xs font-bold text-white">{i + 1}</span>
            <span><b className="block text-sm">{title}</b><span className="text-xs text-stone-500">{text}</span></span>
          </li>
        ))}
      </ol>
    </div>
  );
}

export default function LoginPage({ form, setForm, isRegister, setIsRegister, error, onSubmit }) {
  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });
  const signUpAs = (role) => { setForm({ ...form, role }); setIsRegister(true); };

  return (
    <div className="relative flex min-h-screen flex-col bg-[#F5EDE3] text-neutral-900">
      <header className="px-6 py-5 text-lg font-extrabold">TrustPay Nexus</header>

      <main className="relative z-10 mx-auto grid w-full max-w-5xl flex-1 items-center gap-12 px-6 pb-10 lg:grid-cols-2">
        <Phone />
        <section>
          <h1 className="text-4xl font-black leading-[1.05] tracking-tight sm:text-5xl">
            Freelance{' '}
            <img src="/images/team.png" alt="" onError={hide} className="inline-block h-10 w-24 rounded-full object-cover align-middle" />{' '}
            work that gets paid safely.
          </h1>

          <form onSubmit={onSubmit} className="mt-6 space-y-3 rounded-3xl bg-white/90 p-6 shadow-lg">
            <h2 className="text-xl font-bold">{isRegister ? 'Create your account' : 'Log in'}</h2>
            {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
            {isRegister && (
              <>
                <input aria-label="Full name" placeholder="Full name" required className={field} value={form.name} onChange={set('name')} />
                <select aria-label="Account role" className={field} value={form.role} onChange={set('role')}>
                  <option value="CLIENT">Client (post projects)</option>
                  <option value="FREELANCER">Freelancer (deliver work)</option>
                  <option value="ADMIN">Admin (Dispute Arbitration & Audit)</option>
                </select>
              </>
            )}
            <input type="email" aria-label="Email" placeholder="Email" required className={field} value={form.email} onChange={set('email')} />
            <input type="password" aria-label="Password" placeholder="Password" required className={field} value={form.password} onChange={set('password')} />
            <button type="submit" className="w-full cursor-pointer rounded-xl bg-emerald-700 py-3 font-semibold text-white hover:bg-emerald-800">
              {isRegister ? 'Create account' : 'Log in'}
            </button>
            {isRegister ? (
              <button type="button" onClick={() => setIsRegister(false)} className="w-full cursor-pointer text-sm font-semibold text-emerald-800">I already have an account</button>
            ) : (
              <div className="grid gap-2 sm:grid-cols-2">
                {[['FREELANCER', 'freelancer'], ['CLIENT', 'client']].map(([role, label]) => (
                  <button key={role} type="button" onClick={() => signUpAs(role)} className="cursor-pointer rounded-xl border-2 border-emerald-700 py-2 text-sm font-semibold text-emerald-800 hover:bg-emerald-50">Sign up as {label}</button>
                ))}
              </div>
            )}
          </form>
        </section>
      </main>

      <img src="/images/crowd.png" alt="" onError={hide} className="pointer-events-none mt-auto h-52 w-full object-cover object-top mix-blend-multiply" />
    </div>
  );
}