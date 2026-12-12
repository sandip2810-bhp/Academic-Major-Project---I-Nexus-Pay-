import React, { useState, useEffect } from 'react';
import api from './api';
import {
  ShieldCheck,
  Lock,
  Unlock,
  Sparkles,
  PlusCircle,
  CheckCircle2,
  AlertTriangle,
  LogOut,
  Award,
  ExternalLink,
  Briefcase,
  BadgeCheck,
  History,
  Gavel,
  X,
} from 'lucide-react';

export default function App() {
  const [user, setUser] = useState(null);
  const [isRegister, setIsRegister] = useState(false);
  const [authForm, setAuthForm] = useState({ name: '', email: '', password: '', role: 'CLIENT' });
  const [authError, setAuthError] = useState('');

  const [projects, setProjects] = useState([]);
  const [trustLogs, setTrustLogs] = useState([]);
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState(null);

  // Modals
  const [showNewProject, setShowNewProject] = useState(false);
  const [showKycModal, setShowKycModal] = useState(false);
  const [showLedgerModal, setShowLedgerModal] = useState(false);

  const [kycForm, setKycForm] = useState({ documentType: 'Aadhaar / National ID', documentNumber: '' });
  const [projectForm, setProjectForm] = useState({
    title: '',
    description: '',
    acceptanceCriteria: '',
    budget: '',
  });

  // Freelancer Submission State
  const [activeSubmitId, setActiveSubmitId] = useState(null);
  const [submitForm, setSubmitForm] = useState({ workSummary: '', deliverableUrl: '' });
  const [aiVerifying, setAiVerifying] = useState(false);

  const notify = (msg, type = 'success') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 5000);
  };

  const fetchUserAndProjects = async () => {
    try {
      const token = localStorage.getItem('trustpay_token');
      if (!token) return;
      const [meRes, projRes, logsRes] = await Promise.all([
        api.get('/auth/me'),
        api.get('/projects'),
        api.get('/auth/trust-logs'),
      ]);
      setUser(meRes.data);
      setProjects(projRes.data);
      setTrustLogs(logsRes.data);
    } catch {
      localStorage.removeItem('trustpay_token');
      setUser(null);
    }
  };

  useEffect(() => {
    fetchUserAndProjects();
  }, []);

  const handleAuth = async (e) => {
    e.preventDefault();
    setAuthError('');
    try {
      const endpoint = isRegister ? '/auth/register' : '/auth/login';
      const res = await api.post(endpoint, authForm);
      localStorage.setItem('trustpay_token', res.data.token);
      setUser(res.data.user);
      fetchUserAndProjects();
      notify(`Welcome, ${res.data.user.name}!`);
    } catch (err) {
      setAuthError(err.response?.data?.message || 'Authentication failed');
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('trustpay_token');
    setUser(null);
    setProjects([]);
    setTrustLogs([]);
  };

  const handleVerifyKyc = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await api.post('/auth/verify-kyc', kycForm);
      setShowKycModal(false);
      setKycForm({ documentType: 'Aadhaar / National ID', documentNumber: '' });
      await fetchUserAndProjects();
      notify(res.data.message);
    } catch (err) {
      notify(err.response?.data?.message || 'KYC verification failed', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleCreateProject = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await api.post('/projects', projectForm);
      setProjectForm({ title: '', description: '', acceptanceCriteria: '', budget: '' });
      setShowNewProject(false);
      await fetchUserAndProjects();
      notify('Project brief posted! Lock escrow funds next.');
    } catch (err) {
      notify(err.response?.data?.message || 'Error creating project', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleFundEscrow = async (projectId) => {
    setLoading(true);
    try {
      const res = await api.post(`/projects/${projectId}/fund`, {});
      await fetchUserAndProjects();
      notify(res.data.message);
    } catch (err) {
      notify(err.response?.data?.message || 'Escrow funding failed', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleAcceptProject = async (projectId) => {
    setLoading(true);
    try {
      const res = await api.post(`/projects/${projectId}/accept`);
      await fetchUserAndProjects();
      notify(res.data.message);
    } catch (err) {
      notify(err.response?.data?.message || 'Failed to accept project', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmitWork = async (e, projectId) => {
    e.preventDefault();
    setAiVerifying(true);
    try {
      const res = await api.post(`/projects/${projectId}/submit`, submitForm);
      setActiveSubmitId(null);
      setSubmitForm({ workSummary: '', deliverableUrl: '' });
      await fetchUserAndProjects();
      notify(res.data.message, res.data.approved ? 'success' : 'error');
    } catch (err) {
      notify(err.response?.data?.message || 'Submission failed', 'error');
    } finally {
      setAiVerifying(false);
    }
  };

  const handleRaiseDispute = async (projectId) => {
    const reason = window.prompt('Enter dispute reason (e.g., Incomplete deliverable or scope mismatch):');
    if (reason === null) return;
    setLoading(true);
    try {
      const res = await api.post(`/projects/${projectId}/dispute`, { reason });
      await fetchUserAndProjects();
      notify(res.data.message, 'error');
    } catch (err) {
      notify(err.response?.data?.message || 'Failed to raise dispute', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleResolveDispute = async (projectId, decision) => {
    setLoading(true);
    try {
      const res = await api.post(`/projects/${projectId}/resolve`, { decision });
      await fetchUserAndProjects();
      notify(res.data.message);
    } catch (err) {
      notify(err.response?.data?.message || 'Failed to resolve dispute', 'error');
    } finally {
      setLoading(false);
    }
  };

  // ---------------- LOGIN / REGISTER VIEW ----------------
  if (!user) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-slate-900 border border-slate-800 rounded-2xl p-8 shadow-2xl">
          <div className="flex items-center gap-3 mb-2">
            <div className="p-2.5 bg-indigo-600/20 border border-indigo-500/40 rounded-xl">
              <ShieldCheck className="w-7 h-7 text-indigo-400" />
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight">TrustPay Nexus</h1>
              <p className="text-xs text-slate-400">AI-Verified Smart Escrow Marketplace</p>
            </div>
          </div>

          <p className="text-sm text-slate-400 mt-4 mb-6">
            {isRegister
              ? 'Create an account to post projects, deliver verified work, or arbitrate disputes.'
              : 'Sign in to access your escrow dashboard and trust ledger.'}
          </p>

          {authError && (
            <div className="mb-4 p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-red-400 text-sm">
              {authError}
            </div>
          )}

          <form onSubmit={handleAuth} className="space-y-4">
            {isRegister && (
              <>
                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">Full Name</label>
                  <input
                    type="text"
                    required
                    placeholder="Sandip Mandal"
                    className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-lg text-sm focus:outline-none focus:border-indigo-500"
                    value={authForm.name}
                    onChange={(e) => setAuthForm({ ...authForm, name: e.target.value })}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">Account Role</label>
                  <select
                    className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-lg text-sm focus:outline-none focus:border-indigo-500"
                    value={authForm.role}
                    onChange={(e) => setAuthForm({ ...authForm, role: e.target.value })}
                  >
                    <option value="CLIENT">Client (Post Projects & Lock Escrow)</option>
                    <option value="FREELANCER">Freelancer (Deliver Work & Earn)</option>
                    <option value="ADMIN">Admin (Dispute Arbitration & Audit)</option>
                  </select>
                </div>
              </>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">Email</label>
              <input
                type="email"
                required
                placeholder="you@example.com"
                className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-lg text-sm focus:outline-none focus:border-indigo-500"
                value={authForm.email}
                onChange={(e) => setAuthForm({ ...authForm, email: e.target.value })}
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">Password</label>
              <input
                type="password"
                required
                placeholder="••••••••"
                className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-lg text-sm focus:outline-none focus:border-indigo-500"
                value={authForm.password}
                onChange={(e) => setAuthForm({ ...authForm, password: e.target.value })}
              />
            </div>

            <button
              type="submit"
              className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-500 rounded-lg font-medium text-sm transition cursor-pointer"
            >
              {isRegister ? 'Create Account' : 'Sign In'}
            </button>
          </form>

          <div className="mt-6 text-center text-sm text-slate-400">
            {isRegister ? 'Already have an account?' : "Don't have an account?"}{' '}
            <button
              onClick={() => setIsRegister(!isRegister)}
              className="text-indigo-400 hover:underline font-medium cursor-pointer"
            >
              {isRegister ? 'Sign In' : 'Register'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ---------------- MAIN DASHBOARD VIEW ----------------
  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      {/* Toast */}
      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-50 px-4 py-3 rounded-xl border shadow-lg flex items-center gap-2.5 text-sm ${
            toast.type === 'error'
              ? 'bg-red-950/90 border-red-500/40 text-red-200'
              : 'bg-emerald-950/90 border-emerald-500/40 text-emerald-200'
          }`}
        >
          {toast.type === 'error' ? <AlertTriangle className="w-4 h-4" /> : <CheckCircle2 className="w-4 h-4" />}
          <span>{toast.msg}</span>
        </div>
      )}

      {/* KYC Modal */}
      {showKycModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-lg flex items-center gap-2">
                <BadgeCheck className="w-5 h-5 text-sky-400" />
                Identity KYC Verification
              </h3>
              <button onClick={() => setShowKycModal(false)} className="text-slate-400 hover:text-white cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-slate-400">
              Verify your government ID to earn the Verified Badge and +10 Trust Score points.
            </p>
            <form onSubmit={handleVerifyKyc} className="space-y-4">
              <div>
                <label className="block text-xs text-slate-400 mb-1">ID Document Type</label>
                <select
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-sm"
                  value={kycForm.documentType}
                  onChange={(e) => setKycForm({ ...kycForm, documentType: e.target.value })}
                >
                  <option>Aadhaar / National ID</option>
                  <option>PAN Card</option>
                  <option>Passport</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Document Number</label>
                <input
                  type="text"
                  required
                  minLength={6}
                  placeholder="Enter ID number"
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-sm"
                  value={kycForm.documentNumber}
                  onChange={(e) => setKycForm({ ...kycForm, documentNumber: e.target.value })}
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 bg-sky-600 hover:bg-sky-500 rounded-lg text-sm font-semibold cursor-pointer"
              >
                {loading ? 'Verifying...' : 'Complete KYC Verification (+10 Trust)'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Trust & Audit Ledger Modal */}
      {showLedgerModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-lg w-full p-6 space-y-4 max-h-[80vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-lg flex items-center gap-2">
                <History className="w-5 h-5 text-amber-400" />
                Trust Score & Audit Ledger
              </h3>
              <button
                onClick={() => setShowLedgerModal(false)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {trustLogs.length === 0 ? (
              <p className="text-sm text-slate-400 py-6 text-center">
                Initial Trust Score: 50. Complete KYC or AI-verified deliveries to log events.
              </p>
            ) : (
              <div className="space-y-2.5">
                {trustLogs.map((log) => (
                  <div
                    key={log.id}
                    className="p-3 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between gap-3 text-xs"
                  >
                    <div>
                      <p className="text-slate-200 font-medium">{log.reason}</p>
                      <p className="text-slate-500 mt-0.5">{new Date(log.createdAt).toLocaleString()}</p>
                    </div>
                    <span
                      className={`font-bold px-2.5 py-1 rounded-lg ${
                        log.change >= 0 ? 'bg-emerald-500/15 text-emerald-400' : 'bg-red-500/15 text-red-400'
                      }`}
                    >
                      {log.change >= 0 ? `+${log.change}` : log.change}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Navbar */}
      <header className="border-b border-slate-800 bg-slate-900/70 backdrop-blur sticky top-0 z-40">
        <div className="max-w-6xl mx-auto px-4 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="w-7 h-7 text-indigo-400" />
            <span className="font-bold text-lg tracking-tight">TrustPay Nexus</span>
            <span className="text-xs px-2 py-0.5 rounded-full bg-indigo-500/15 text-indigo-300 border border-indigo-500/30">
              {user.role}
            </span>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3">
            {user.verified ? (
              <span className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-sky-500/10 border border-sky-500/30 text-sky-300 text-xs font-medium">
                <BadgeCheck className="w-4 h-4" />
                Verified
              </span>
            ) : (
              <button
                onClick={() => setShowKycModal(true)}
                className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 text-xs cursor-pointer"
              >
                Verify KYC
              </button>
            )}

            <button
              onClick={() => setShowLedgerModal(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 text-amber-300 text-xs font-semibold cursor-pointer"
              title="View Trust Score Audit History"
            >
              <Award className="w-4 h-4" />
              <span>Trust: {user.trustScore}</span>
            </button>

            <span className="text-sm text-slate-300 hidden md:inline">{user.name}</span>
            <button
              onClick={handleLogout}
              className="p-2 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 cursor-pointer"
              title="Logout"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-6xl mx-auto px-4 py-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
          <div>
            <h2 className="text-2xl font-bold">
              {user.role === 'ADMIN' ? 'Admin Arbitration & Escrow Audit' : 'Escrow Marketplace'}
            </h2>
            <p className="text-sm text-slate-400">
              Verify the User • Secure the Payment • Trust the Delivery
            </p>
          </div>

          {user.role === 'CLIENT' && (
            <button
              onClick={() => setShowNewProject(!showNewProject)}
              className="flex items-center gap-2 px-4 py-2.5 bg-indigo-600 hover:bg-indigo-500 rounded-xl text-sm font-medium transition cursor-pointer"
            >
              <PlusCircle className="w-4 h-4" />
              <span>Post New Project</span>
            </button>
          )}
        </div>

        {/* Create Project Form */}
        {showNewProject && user.role === 'CLIENT' && (
          <form
            onSubmit={handleCreateProject}
            className="mb-8 bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-4"
          >
            <h3 className="font-semibold text-lg flex items-center gap-2">
              <Briefcase className="w-5 h-5 text-indigo-400" />
              Create Smart Escrow Project Brief
            </h3>
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs text-slate-400 mb-1">Project Title</label>
                <input
                  type="text"
                  required
                  placeholder="e.g., E-Commerce REST API with JWT Auth"
                  className="w-full px-3.5 py-2 bg-slate-950 border border-slate-800 rounded-lg text-sm"
                  value={projectForm.title}
                  onChange={(e) => setProjectForm({ ...projectForm, title: e.target.value })}
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Escrow Budget (INR ₹)</label>
                <input
                  type="number"
                  required
                  min="100"
                  placeholder="5000"
                  className="w-full px-3.5 py-2 bg-slate-950 border border-slate-800 rounded-lg text-sm"
                  value={projectForm.budget}
                  onChange={(e) => setProjectForm({ ...projectForm, budget: e.target.value })}
                />
              </div>
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1">Project Description</label>
              <textarea
                required
                rows="2"
                placeholder="Describe what needs to be built..."
                className="w-full px-3.5 py-2 bg-slate-950 border border-slate-800 rounded-lg text-sm"
                value={projectForm.description}
                onChange={(e) => setProjectForm({ ...projectForm, description: e.target.value })}
              />
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1">
                AI Acceptance Criteria (Gemini will verify deliveries against this)
              </label>
              <textarea
                required
                rows="2"
                placeholder="e.g., Must include Express routes, bcrypt password hashing, PostgreSQL schema, and GitHub repo link."
                className="w-full px-3.5 py-2 bg-slate-950 border border-slate-800 rounded-lg text-sm"
                value={projectForm.acceptanceCriteria}
                onChange={(e) => setProjectForm({ ...projectForm, acceptanceCriteria: e.target.value })}
              />
            </div>

            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setShowNewProject(false)}
                className="px-4 py-2 text-sm text-slate-400 hover:text-white cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={loading}
                className="px-5 py-2 bg-indigo-600 hover:bg-indigo-500 rounded-lg text-sm font-medium cursor-pointer"
              >
                {loading ? 'Posting...' : 'Publish Brief'}
              </button>
            </div>
          </form>
        )}

        {/* Projects Grid */}
        {projects.length === 0 ? (
          <div className="text-center py-16 bg-slate-900/50 border border-slate-800 rounded-2xl text-slate-400">
            No projects yet. {user.role === 'CLIENT' ? 'Click "Post New Project" to begin!' : 'Wait for a client to post a brief.'}
          </div>
        ) : (
          <div className="grid md:grid-cols-2 gap-6">
            {projects.map((project) => {
              const latestSub = project.submissions?.[0];
              return (
                <div
                  key={project.id}
                  className="bg-slate-900 border border-slate-800 rounded-2xl p-6 flex flex-col justify-between space-y-5"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="font-bold text-lg text-white">{project.title}</h3>
                      <span className="text-base font-bold text-emerald-400 shrink-0">
                        ₹{project.budget.toLocaleString()}
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-2 text-xs">
                      <span
                        className={`px-2.5 py-1 rounded-full border font-medium flex items-center gap-1 ${
                          project.escrowStatus === 'LOCKED'
                            ? 'bg-amber-500/10 border-amber-500/30 text-amber-300'
                            : project.escrowStatus === 'RELEASED'
                            ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                            : project.escrowStatus === 'REFUNDED'
                            ? 'bg-rose-500/10 border-rose-500/30 text-rose-300'
                            : 'bg-slate-800 border-slate-700 text-slate-300'
                        }`}
                      >
                        {project.escrowStatus === 'LOCKED' && <Lock className="w-3 h-3" />}
                        {project.escrowStatus === 'RELEASED' && <Unlock className="w-3 h-3" />}
                        Escrow: {project.escrowStatus}
                      </span>

                      <span
                        className={`px-2.5 py-1 rounded-full border ${
                          project.status === 'DISPUTED'
                            ? 'bg-red-500/15 border-red-500/40 text-red-300 font-semibold'
                            : 'bg-slate-800 border-slate-700 text-slate-300'
                        }`}
                      >
                        Status: {project.status}
                      </span>
                    </div>

                    <p className="text-sm text-slate-300">{project.description}</p>

                    <div className="p-3 rounded-xl bg-slate-950 border border-slate-800/80 text-xs space-y-1">
                      <span className="text-indigo-400 font-semibold uppercase tracking-wider">
                        Acceptance Criteria
                      </span>
                      <p className="text-slate-300">{project.acceptanceCriteria}</p>
                    </div>

                    {/* Transaction Audit Trail */}
                    {project.transactions?.length > 0 && (
                      <div className="p-2.5 rounded-xl bg-slate-950/70 border border-slate-800/60 text-[11px] font-mono space-y-1 text-slate-400">
                        {project.transactions.map((tx) => (
                          <div key={tx.id} className="flex justify-between gap-2 truncate">
                            <span className="text-slate-300">{tx.type}</span>
                            <span className="truncate">{tx.gatewayRef}</span>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Parties Info */}
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400 pt-1">
                      <span className="flex items-center gap-1">
                        Client: <strong className="text-slate-200">{project.client?.name}</strong>
                        {project.client?.verified && <BadgeCheck className="w-3.5 h-3.5 text-sky-400" />}
                        (Trust: {project.client?.trustScore})
                      </span>
                      {project.freelancer && (
                        <span className="flex items-center gap-1">
                          Freelancer: <strong className="text-slate-200">{project.freelancer.name}</strong>
                          {project.freelancer?.verified && <BadgeCheck className="w-3.5 h-3.5 text-sky-400" />}
                          (Trust: {project.freelancer.trustScore})
                        </span>
                      )}
                    </div>

                    {/* Latest AI Verification Result */}
                    {latestSub && (
                      <div
                        className={`p-3.5 rounded-xl border text-xs space-y-1.5 ${
                          latestSub.isApproved
                            ? 'bg-emerald-950/30 border-emerald-500/30'
                            : 'bg-red-950/30 border-red-500/30'
                        }`}
                      >
                        <div className="flex items-center justify-between font-semibold">
                          <span className="flex items-center gap-1.5 text-indigo-300">
                            <Sparkles className="w-4 h-4" />
                            Gemini AI Verification
                          </span>
                          <span
                            className={
                              latestSub.isApproved ? 'text-emerald-400 text-sm' : 'text-red-400 text-sm'
                            }
                          >
                            Match Score: {latestSub.aiMatchScore}%
                          </span>
                        </div>
                        <p className="text-slate-300">{latestSub.aiFeedback}</p>
                        {latestSub.deliverableUrl && (
                          <a
                            href={latestSub.deliverableUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-indigo-400 hover:underline pt-1"
                          >
                            View Deliverable <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Role-Based Actions */}
                  <div className="pt-2 border-t border-slate-800 space-y-2">
                    {/* CLIENT: Fund Escrow */}
                    {user.role === 'CLIENT' &&
                      project.clientId === user.id &&
                      project.escrowStatus === 'UNFUNDED' && (
                        <button
                          onClick={() => handleFundEscrow(project.id)}
                          disabled={loading}
                          className="w-full py-2.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold rounded-xl text-sm flex items-center justify-center gap-2 transition cursor-pointer"
                        >
                          <Lock className="w-4 h-4" />
                          Lock ₹{project.budget.toLocaleString()} in Smart Escrow
                        </button>
                      )}

                    {/* FREELANCER: Accept Funded Project */}
                    {user.role === 'FREELANCER' &&
                      project.escrowStatus === 'LOCKED' &&
                      !project.freelancerId && (
                        <button
                          onClick={() => handleAcceptProject(project.id)}
                          disabled={loading}
                          className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white font-medium rounded-xl text-sm transition cursor-pointer"
                        >
                          Accept & Start Work
                        </button>
                      )}

                    {/* FREELANCER: Submit Deliverable */}
                    {user.role === 'FREELANCER' &&
                      project.freelancerId === user.id &&
                      project.escrowStatus === 'LOCKED' && (
                        <>
                          {activeSubmitId === project.id ? (
                            <form onSubmit={(e) => handleSubmitWork(e, project.id)} className="space-y-3">
                              <textarea
                                required
                                rows="3"
                                placeholder="Describe completed implementation in detail so Gemini AI can verify against acceptance criteria..."
                                className="w-full p-2.5 bg-slate-950 border border-slate-800 rounded-lg text-xs"
                                value={submitForm.workSummary}
                                onChange={(e) =>
                                  setSubmitForm({ ...submitForm, workSummary: e.target.value })
                                }
                              />
                              <input
                                type="url"
                                placeholder="GitHub / Live Demo / Drive Link (optional)"
                                className="w-full p-2.5 bg-slate-950 border border-slate-800 rounded-lg text-xs"
                                value={submitForm.deliverableUrl}
                                onChange={(e) =>
                                  setSubmitForm({ ...submitForm, deliverableUrl: e.target.value })
                                }
                              />
                              <div className="flex gap-2">
                                <button
                                  type="button"
                                  onClick={() => setActiveSubmitId(null)}
                                  className="flex-1 py-2 bg-slate-800 rounded-lg text-xs cursor-pointer"
                                >
                                  Cancel
                                </button>
                                <button
                                  type="submit"
                                  disabled={aiVerifying}
                                  className="flex-2 py-2 bg-emerald-600 hover:bg-emerald-500 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                                >
                                  <Sparkles className="w-3.5 h-3.5" />
                                  {aiVerifying ? 'Gemini AI Verifying...' : 'Submit & Verify with AI'}
                                </button>
                              </div>
                            </form>
                          ) : (
                            <button
                              onClick={() => setActiveSubmitId(project.id)}
                              className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold rounded-xl text-sm flex items-center justify-center gap-2 transition cursor-pointer"
                            >
                              <Sparkles className="w-4 h-4" />
                              Submit Deliverable for AI Check
                            </button>
                          )}
                        </>
                      )}

                    {/* CLIENT / FREELANCER: Raise Dispute while Locked */}
                    {(project.clientId === user.id || project.freelancerId === user.id) &&
                      project.escrowStatus === 'LOCKED' &&
                      project.status !== 'DISPUTED' && (
                        <button
                          onClick={() => handleRaiseDispute(project.id)}
                          className="w-full py-2 bg-slate-800 hover:bg-red-950/60 border border-slate-700 hover:border-red-500/40 text-slate-300 hover:text-red-300 rounded-xl text-xs flex items-center justify-center gap-1.5 transition cursor-pointer"
                        >
                          <Gavel className="w-3.5 h-3.5" />
                          Raise Dispute to Admin
                        </button>
                      )}

                    {/* ADMIN: Arbitrate Locked / Disputed Escrow */}
                    {user.role === 'ADMIN' && project.escrowStatus === 'LOCKED' && (
                      <div className="flex gap-2">
                        <button
                          onClick={() => handleResolveDispute(project.id, 'RELEASE')}
                          className="flex-1 py-2 bg-emerald-600 hover:bg-emerald-500 rounded-xl text-xs font-semibold cursor-pointer"
                        >
                          Admin: Release to Freelancer
                        </button>
                        <button
                          onClick={() => handleResolveDispute(project.id, 'REFUND')}
                          className="flex-1 py-2 bg-rose-600 hover:bg-rose-500 rounded-xl text-xs font-semibold cursor-pointer"
                        >
                          Admin: Refund to Client
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}