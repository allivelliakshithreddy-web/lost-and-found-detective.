import { FormEvent, useEffect, useState } from 'react';
import { Shield, Save } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { apiRequest } from '../services/api';
import { FoundItem, LostItem } from '../types';
import { StatusBadge } from '../components/StatusBadge';

export function ProfilePage() {
  const { user, refreshUser } = useAuth();
  const [fullName, setFullName] = useState(user?.full_name || '');
  const [department, setDepartment] = useState(user?.department || '');
  const [phone, setPhone] = useState(user?.phone_number || '');
  const [savedMsg, setSavedMsg] = useState('');
  const [myLost, setMyLost] = useState<LostItem[]>([]);
  const [myFound, setMyFound] = useState<FoundItem[]>([]);

  useEffect(() => {
    if (user) {
      setFullName(user.full_name);
      setDepartment(user.department);
      setPhone(user.phone_number);
    }
    apiRequest<{ items: LostItem[] }>('/items/lost?mine=true').then((d) => setMyLost(d.items)).catch(() => {});
    apiRequest<{ items: FoundItem[] }>('/items/found?mine=true').then((d) => setMyFound(d.items)).catch(() => {});
  }, [user]);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setSavedMsg('');
    await apiRequest('/auth/me', {
      method: 'PATCH',
      body: JSON.stringify({ full_name: fullName, department, phone_number: phone }),
    });
    await refreshUser();
    setSavedMsg('Profile updated securely.');
  };

  if (!user) return null;

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8 space-y-8">
      <div className="glass-card rounded-2xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 to-violet-600 text-lg font-bold text-white">
              {user.full_name.charAt(0)}
            </div>
            <div>
              <h1 className="text-xl font-bold text-white">{user.full_name}</h1>
              <p className="text-xs text-slate-400">
                {user.email} · Role: <span className="uppercase text-blue-300">{user.role}</span>
              </p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs text-emerald-300">
            <Shield className="h-3.5 w-3.5" /> Private ID: {user.student_id}
          </span>
        </div>

        <form onSubmit={handleSave} className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label className="block text-xs text-slate-400">Full Name</label>
            <input
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="mt-1 w-full rounded-xl border border-white/10 bg-slate-900/80 px-3 py-2 text-sm text-white"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-400">Department</label>
            <input
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              className="mt-1 w-full rounded-xl border border-white/10 bg-slate-900/80 px-3 py-2 text-sm text-white"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-400">Phone Number (Private)</label>
            <input
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="mt-1 w-full rounded-xl border border-white/10 bg-slate-900/80 px-3 py-2 text-sm text-white"
            />
          </div>
          <div className="sm:col-span-3 flex items-center justify-between">
            {savedMsg ? <span className="text-xs text-emerald-400">{savedMsg}</span> : <span />}
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-500"
            >
              <Save className="h-3.5 w-3.5" /> Save Changes
            </button>
          </div>
        </form>
      </div>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <div className="glass-card rounded-2xl p-6">
          <h2 className="text-base font-semibold text-white">My Lost Item Reports ({myLost.length})</h2>
          <div className="mt-4 space-y-3">
            {myLost.length === 0 ? (
              <p className="text-xs text-slate-400">No lost item reports submitted yet.</p>
            ) : (
              myLost.map((item) => (
                <div key={item.id} className="rounded-xl border border-white/10 bg-slate-900/60 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-medium text-white">{item.item_name}</span>
                    <StatusBadge status={item.status} />
                  </div>
                  <p className="mt-1 text-xs text-slate-400">
                    {item.category} · {item.last_known_location}
                  </p>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="glass-card rounded-2xl p-6">
          <h2 className="text-base font-semibold text-white">My Found Item Reports ({myFound.length})</h2>
          <div className="mt-4 space-y-3">
            {myFound.length === 0 ? (
              <p className="text-xs text-slate-400">No found item reports submitted yet.</p>
            ) : (
              myFound.map((item) => (
                <div key={item.id} className="rounded-xl border border-white/10 bg-slate-900/60 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-medium text-white">{item.item_name}</span>
                    <StatusBadge status={item.status} />
                  </div>
                  <p className="mt-1 text-xs text-slate-400">
                    {item.category} · {item.found_location}
                  </p>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
